import { useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2, ArrowUp, ArrowDown, Pencil, Check, X, ListOrdered, ChevronRight } from "lucide-react";
import { Users, ChevronDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { AnimatedBreadcrumb } from "@/components/AnimatedBreadcrumb";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import {
  TIPOS,
  tipoInfo,
  tipoSugeridoSubprocesso,
  type TipoProcesso,
} from "@/lib/processosTipos";

const db = supabase as any;
type Processo = { id: string; nome: string; tipo: TipoProcesso; created_at: string };
type Etapa = { id: string; processo_id: string; ordem: number; titulo: string; tipo: TipoProcesso };
type Cargo = { key: string; label: string };

const glass = "bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl";

export default function ProcessosPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const selId = params.get("p");
  const busca = params.get("q") ?? "";
  const [novoNome, setNovoNome] = useState("");
  const [novoTipo, setNovoTipo] = useState<TipoProcesso>("primario");
  const [novaEtapa, setNovaEtapa] = useState("");
  const [novaEtapaTipo, setNovaEtapaTipo] = useState<TipoProcesso | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTxt, setEditTxt] = useState("");
  const [renomear, setRenomear] = useState<string | null>(null);
  const etapaRef = useRef<HTMLInputElement>(null);
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});

  const setParam = (k: string, v: string | null) =>
    setParams((prev) => { const n = new URLSearchParams(prev); v ? n.set(k, v) : n.delete(k); return n; });

  const processosQ = useQuery({
    queryKey: ["processos"],
    queryFn: async () => {
      const { data, error } = await db.from("processos").select("id,nome,tipo,created_at").order("nome");
      if (error) throw error;
      return data as Processo[];
    },
  });
  const contagemQ = useQuery({
    queryKey: ["processo_etapas_count"],
    queryFn: async () => {
      const { data, error } = await db.from("processo_etapas").select("processo_id");
      if (error) throw error;
      const m: Record<string, number> = {};
      (data as { processo_id: string }[]).forEach((r) => (m[r.processo_id] = (m[r.processo_id] ?? 0) + 1));
      return m;
    },
  });
  const etapasQ = useQuery({
    queryKey: ["processo_etapas", selId],
    enabled: !!selId,
    queryFn: async () => {
      const { data, error } = await db.from("processo_etapas").select("*").eq("processo_id", selId).order("ordem");
      if (error) throw error;
      return data as Etapa[];
    },
  });
  const subCountQ = useQuery({
    queryKey: ["processo_subetapas_count", selId, (etapasQ.data ?? []).map((e) => e.id).join(",")],
    enabled: !!etapasQ.data,
    queryFn: async () => {
      const ids = (etapasQ.data ?? []).map((e) => e.id);
      if (!ids.length) return {} as Record<string, number>;
      const { data, error } = await db.from("processo_subetapas").select("subprocesso_id").in("subprocesso_id", ids);
      if (error) throw error;
      const m: Record<string, number> = {};
      (data as { subprocesso_id: string }[]).forEach((r) => (m[r.subprocesso_id] = (m[r.subprocesso_id] ?? 0) + 1));
      return m;
    },
  });
  const cargosQ = useQuery({
    queryKey: ["system_roles_ativos"],
    queryFn: async () => {
      const { data, error } = await db.from("system_roles").select("key,label").eq("ativo", true).order("label");
      if (error) throw error;
      return data as Cargo[];
    },
  });
  const vinculosQ = useQuery({
    queryKey: ["processo_cargos", selId],
    enabled: !!selId,
    queryFn: async () => {
      const { data, error } = await db.from("processo_cargos").select("role_key").eq("processo_id", selId);
      if (error) throw error;
      return (data as { role_key: string }[]).map((r) => r.role_key);
    },
  });

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: ["processos"] });
    qc.invalidateQueries({ queryKey: ["processo_etapas"] });
    qc.invalidateQueries({ queryKey: ["processo_etapas_count"] });
    qc.invalidateQueries({ queryKey: ["processo_cargos"] });
  };
  const onErr = (e: any) => toast.error(e?.message ?? "Erro ao salvar");

  // Tipo sugerido para um novo subprocesso: o escolhido manualmente, senão o do processo.
  const tipoPadraoSub = (): TipoProcesso =>
    tipoSugeridoSubprocesso(novaEtapaTipo, (processosQ.data ?? []).find((p) => p.id === selId)?.tipo);

  const criarProcesso = useMutation({
    mutationFn: async (nome: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await db.from("processos").insert({ nome, tipo: novoTipo, created_by: u.user?.id }).select().single();
      if (error) throw error;
      return data as Processo;
    },
    onSuccess: (p) => { setNovoNome(""); invalidar(); setParam("p", p.id); setTimeout(() => etapaRef.current?.focus(), 150); },
    onError: onErr,
  });
  const renomearProcesso = useMutation({
    mutationFn: async ({ id, nome }: { id: string; nome: string }) => {
      const { error } = await db.from("processos").update({ nome }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { setRenomear(null); invalidar(); },
    onError: onErr,
  });
  const mudarTipo = useMutation({
    mutationFn: async ({ id, tipo }: { id: string; tipo: TipoProcesso }) => {
      const { error } = await db.from("processos").update({ tipo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidar,
    onError: onErr,
  });
  const excluirProcesso = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("processos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { setParam("p", null); invalidar(); toast.success("Processo excluído"); },
    onError: onErr,
  });
  const etapas = etapasQ.data ?? [];
  const addEtapa = useMutation({
    mutationFn: async (titulo: string) => {
      const ordem = etapas.reduce((m, e) => Math.max(m, e.ordem), 0) + 1;
      const { error } = await db.from("processo_etapas").insert({ processo_id: selId, titulo, ordem, tipo: tipoPadraoSub() });
      if (error) throw error;
    },
    onSuccess: () => { setNovaEtapa(""); invalidar(); etapaRef.current?.focus(); },
    onError: onErr,
  });
  const editarEtapa = useMutation({
    mutationFn: async ({ id, titulo }: { id: string; titulo: string }) => {
      const { error } = await db.from("processo_etapas").update({ titulo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { setEditId(null); invalidar(); },
    onError: onErr,
  });
  const excluirEtapa = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("processo_etapas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidar,
    onError: onErr,
  });
  const mover = useMutation({
    mutationFn: async ({ idx, dir }: { idx: number; dir: -1 | 1 }) => {
      const lista = [...etapas];
      const j = idx + dir;
      if (j < 0 || j >= lista.length) return;
      [lista[idx], lista[j]] = [lista[j], lista[idx]];
      await Promise.all(lista.map((e, i) => db.from("processo_etapas").update({ ordem: i + 1 }).eq("id", e.id)));
    },
    onSuccess: invalidar,
    onError: onErr,
  });
  const mudarTipoEtapa = useMutation({
    mutationFn: async ({ id, tipo }: { id: string; tipo: TipoProcesso }) => {
      const { error } = await db.from("processo_etapas").update({ tipo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidar,
    onError: onErr,
  });
  const toggleCargo = useMutation({
    mutationFn: async (key: string) => {
      const vinc = vinculosQ.data ?? [];
      const { error } = vinc.includes(key)
        ? await db.from("processo_cargos").delete().eq("processo_id", selId).eq("role_key", key)
        : await db.from("processo_cargos").insert({ processo_id: selId, role_key: key });
      if (error) throw error;
    },
    onSuccess: invalidar,
    onError: onErr,
  });

  const filtrados = useMemo(
    () => (processosQ.data ?? []).filter((p) => p.nome.toLowerCase().includes(busca.toLowerCase()) && (!params.get("tipo") || p.tipo === params.get("tipo"))),
    [processosQ.data, busca, params]
  );
  const sel = (processosQ.data ?? []).find((p) => p.id === selId);
  const vinculos = vinculosQ.data ?? [];

  return (
    <div className="min-h-screen bg-black text-white p-4 md:p-8">
      <AnimatedBreadcrumb items={[{ label: "Home", path: "/home" }, { label: "Administrativo", path: "/administrativo" }, { label: "Processos" }]} mounted />
      <h1 className="text-2xl font-semibold mt-4 mb-6 flex items-center gap-2"><ListOrdered className="h-6 w-6 text-blue-400" />Processos</h1>

      <div className="grid gap-6 md:grid-cols-[320px_1fr]">
        <aside className={`${glass} p-4 space-y-3 h-fit`}>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const n = novoNome.trim(); if (n) criarProcesso.mutate(n); }}>
            <Input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Nome do novo processo" className="bg-white/5 border-white/10" />
            <Button type="submit" size="icon" disabled={!novoNome.trim() || criarProcesso.isPending} aria-label="Novo processo"><Plus className="h-4 w-4" /></Button>
          </form>
          <div className="flex gap-1">
            {TIPOS.map((t) => (
              <button key={t.value} type="button" onClick={() => setNovoTipo(t.value)}
                className={`flex-1 text-xs px-2 py-1 rounded-md border transition ${novoTipo === t.value ? t.cls : "border-white/10 text-white/50 hover:bg-white/5"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {[{ value: "", label: "Todos" }, ...TIPOS].map((t) => (
              <button key={t.value || "todos"} type="button" onClick={() => setParam("tipo", t.value || null)}
                className={`text-xs px-2 py-0.5 rounded-full border ${(params.get("tipo") ?? "") === t.value ? "bg-white/15 border-white/30" : "border-white/10 text-white/50"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <Input value={busca} onChange={(e) => setParam("q", e.target.value || null)} placeholder="Buscar processo..." className="bg-white/5 border-white/10" />
          {processosQ.isLoading && <p className="text-sm text-white/50">Carregando...</p>}
          {processosQ.isError && <p className="text-sm text-red-400">Erro ao carregar processos.</p>}
          <div className="space-y-1">
            {filtrados.map((p) => (
              <button key={p.id} onClick={() => setParam("p", p.id)}
                className={`w-full text-left px-3 py-2 rounded-lg flex justify-between items-center transition ${p.id === selId ? "bg-blue-500/20 border border-blue-400/30" : "hover:bg-white/5 border border-transparent"}`}>
                <span className="truncate flex items-center gap-2"><span className={`text-[10px] px-1.5 py-0.5 rounded border ${tipoInfo(p.tipo).cls}`}>{tipoInfo(p.tipo).label}</span>{p.nome}</span>
                {(contagemQ.data?.[p.id] ?? 0) > 0 && (
                  <span className="text-[11px] text-white/40 tabular-nums shrink-0">{contagemQ.data?.[p.id]}</span>
                )}
              </button>
            ))}
            {!processosQ.isLoading && filtrados.length === 0 && <p className="text-sm text-white/40 px-1">Nenhum processo.</p>}
          </div>
        </aside>

        <section className={`${glass} p-5`}>
          {!sel ? (
            <p className="text-white/50">Selecione ou cadastre um processo para adicionar os subprocessos.</p>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                {renomear !== null ? (
                  <form className="flex gap-2 flex-1" onSubmit={(e) => { e.preventDefault(); const n = renomear.trim(); if (n) renomearProcesso.mutate({ id: sel.id, nome: n }); }}>
                    <Input autoFocus value={renomear} onChange={(e) => setRenomear(e.target.value)} className="bg-white/5 border-white/10" />
                    <Button type="submit" size="icon" aria-label="Salvar nome"><Check className="h-4 w-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" onClick={() => setRenomear(null)} aria-label="Cancelar"><X className="h-4 w-4" /></Button>
                  </form>
                ) : (
                  <>
                    <h2 className="text-xl font-semibold flex-1">{sel.nome}</h2>
                    <div className="flex gap-1">
                      {TIPOS.map((t) => (
                        <button key={t.value} onClick={() => mudarTipo.mutate({ id: sel.id, tipo: t.value })}
                          className={`text-xs px-2 py-1 rounded-md border ${sel.tipo === t.value ? t.cls : "border-white/10 text-white/50 hover:bg-white/5"}`}>
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => setRenomear(sel.nome)} aria-label="Renomear processo"><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" className="text-red-400" aria-label="Excluir processo"
                      onClick={() => { if (confirm(`Excluir o processo "${sel.nome}" e todos os seus subprocessos e etapas?`)) excluirProcesso.mutate(sel.id); }}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>

              {renomear !== null && (<div className="rounded-lg border border-white/10 bg-white/5 p-3">
                <h3 className="text-sm uppercase tracking-wide text-white/50 mb-2">Cargos vinculados</h3>
                <div className="flex flex-wrap gap-2">
                  {(cargosQ.data ?? []).map((c) => {
                    const on = vinculos.includes(c.key);
                    return (
                      <Badge key={c.key} onClick={() => toggleCargo.mutate(c.key)} variant="outline"
                        className={`cursor-pointer ${on ? "bg-blue-500/30 border-blue-400/50 text-white" : "border-white/15 text-white/60 hover:bg-white/5"}`}>
                        {on && <Check className="h-3 w-3 mr-1" />}{c.label}
                      </Badge>
                    );
                  })}
                  {cargosQ.isError && <p className="text-sm text-red-400">Erro ao carregar cargos.</p>}
                </div>
              </div>)}

              <div>
                <h3 className="text-sm uppercase tracking-wide text-white/50 mb-2">Subprocessos</h3>
                {etapasQ.isLoading && <p className="text-sm text-white/50">Carregando...</p>}
                {etapasQ.isError && <p className="text-sm text-red-400">Erro ao carregar subprocessos.</p>}
                <ol className="space-y-1">
                  {etapas.map((e, i) => (
                    <li key={e.id} className="rounded-lg bg-white/5 border border-white/10">
                     <div className="flex items-center gap-2 px-3 py-2">
                      <button type="button" onClick={() => setAbertos((a) => ({ ...a, [e.id]: !a[e.id] }))} aria-label={abertos[e.id] ? "Recolher etapas" : "Expandir etapas"} className="text-white/60 hover:text-white"><ChevronRight className={`h-4 w-4 transition ${abertos[e.id] ? "rotate-90" : ""}`} /></button>
                      <span className="w-7 h-7 shrink-0 rounded-full bg-blue-500/20 text-blue-300 text-sm flex items-center justify-center">{i + 1}</span>
                      {editId === e.id ? (
                        <Input autoFocus value={editTxt} onChange={(ev) => setEditTxt(ev.target.value)}
                          onKeyDown={(ev) => {
                            if (ev.key === "Enter" && editTxt.trim()) editarEtapa.mutate({ id: e.id, titulo: editTxt.trim() });
                            if (ev.key === "Escape") setEditId(null);
                          }}
                          onBlur={() => setEditId(null)} className="h-8 bg-white/5 border-white/10" />
                      ) : (
                        <span className="flex-1 cursor-text" onClick={() => { setEditId(e.id); setEditTxt(e.titulo); }}>{e.titulo}{(subCountQ.data?.[e.id] ?? 0) > 0 && <span className="ml-2 text-[11px] text-white/40 tabular-nums">{subCountQ.data?.[e.id]}</span>}</span>
                      )}
                      <SubprocessoColaboradores subId={e.id} />
                      <TipoBadge tipo={e.tipo} onChange={(t) => mudarTipoEtapa.mutate({ id: e.id, tipo: t })} />
                      <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => mover.mutate({ idx: i, dir: -1 })} aria-label="Subir"><ArrowUp className="h-3.5 w-3.5" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === etapas.length - 1} onClick={() => mover.mutate({ idx: i, dir: 1 })} aria-label="Descer"><ArrowDown className="h-3.5 w-3.5" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-red-400" onClick={() => { if (confirm(`Excluir o subprocesso "${e.titulo}" e suas etapas?`)) excluirEtapa.mutate(e.id); }} aria-label="Excluir subprocesso"><Trash2 className="h-3.5 w-3.5" /></Button>
                     </div>
                     {abertos[e.id] && <SubprocessoEtapas subId={e.id} />}
                    </li>
                  ))}
                </ol>
                <div className="flex items-center gap-2 mt-2 px-3">
                  <span className="w-7 h-7 shrink-0 rounded-full border border-dashed border-white/20 text-white/40 text-sm flex items-center justify-center">{etapas.length + 1}</span>
                  <Input ref={etapaRef} value={novaEtapa} onChange={(e) => setNovaEtapa(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const t = novaEtapa.trim(); if (t && !addEtapa.isPending) addEtapa.mutate(t); } }}
                    placeholder="Digite o subprocesso e pressione Enter" className="bg-white/5 border-white/10" />
                </div>
                <div className="flex items-center gap-1 mt-1 pl-12">
                  <span className="text-[10px] uppercase tracking-wide text-white/40 mr-1">Tipo</span>
                  {TIPOS.map((t) => (
                    <button key={t.value} type="button" onClick={() => setNovaEtapaTipo(t.value)}
                      className={`text-[10px] px-1.5 py-0.5 rounded border transition ${tipoPadraoSub() === t.value ? t.cls : "border-white/10 text-white/50 hover:bg-white/5"}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

type SubEtapa = { id: string; subprocesso_id: string; ordem: number; titulo: string };

function SubprocessoEtapas({ subId }: { subId: string }) {
  const qc = useQueryClient();
  const [nova, setNova] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editTxt, setEditTxt] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const q = useQuery({
    queryKey: ["processo_subetapas", subId],
    queryFn: async () => {
      const { data, error } = await db.from("processo_subetapas").select("*").eq("subprocesso_id", subId).order("ordem");
      if (error) throw error;
      return data as SubEtapa[];
    },
  });
  const lista = q.data ?? [];
  const inv = () => { qc.invalidateQueries({ queryKey: ["processo_subetapas", subId] }); qc.invalidateQueries({ queryKey: ["processo_subetapas_count"] }); };
  const onErr = (e: any) => toast.error(e?.message ?? "Erro ao salvar");
  const add = useMutation({
    mutationFn: async (titulo: string) => {
      const ordem = lista.reduce((m, e) => Math.max(m, e.ordem), 0) + 1;
      const { error } = await db.from("processo_subetapas").insert({ subprocesso_id: subId, titulo, ordem });
      if (error) throw error;
    },
    onSuccess: () => { setNova(""); inv(); ref.current?.focus(); },
    onError: onErr,
  });
  const editar = useMutation({
    mutationFn: async ({ id, titulo }: { id: string; titulo: string }) => {
      const { error } = await db.from("processo_subetapas").update({ titulo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { setEditId(null); inv(); },
    onError: onErr,
  });
  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("processo_subetapas").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: inv,
    onError: onErr,
  });
  const mover = useMutation({
    mutationFn: async ({ idx, dir }: { idx: number; dir: -1 | 1 }) => {
      const l = [...lista];
      const j = idx + dir;
      if (j < 0 || j >= l.length) return;
      [l[idx], l[j]] = [l[j], l[idx]];
      await Promise.all(l.map((e, i) => db.from("processo_subetapas").update({ ordem: i + 1 }).eq("id", e.id)));
    },
    onSuccess: inv,
    onError: onErr,
  });
  return (
    <div className="pl-12 pr-3 pb-3 space-y-1 border-t border-white/5 pt-2">
      {q.isLoading && <p className="text-xs text-white/50">Carregando...</p>}
      {q.isError && <p className="text-xs text-red-400">Erro ao carregar etapas.</p>}
      {lista.map((e, i) => (
        <div key={e.id} className="flex items-center gap-2 px-2 py-1 rounded-md bg-white/5">
          <span className="w-6 h-6 shrink-0 rounded-full bg-emerald-500/20 text-emerald-300 text-xs flex items-center justify-center">{i + 1}</span>
          {editId === e.id ? (
            <Input autoFocus value={editTxt} onChange={(ev) => setEditTxt(ev.target.value)}
              onKeyDown={(ev) => { if (ev.key === "Enter" && editTxt.trim()) editar.mutate({ id: e.id, titulo: editTxt.trim() }); if (ev.key === "Escape") setEditId(null); }}
              onBlur={() => setEditId(null)} className="h-7 bg-white/5 border-white/10 text-sm" />
          ) : (
            <span className="flex-1 text-sm cursor-text" onClick={() => { setEditId(e.id); setEditTxt(e.titulo); }}>{e.titulo}</span>
          )}
          <Button size="icon" variant="ghost" className="h-6 w-6" disabled={i === 0} onClick={() => mover.mutate({ idx: i, dir: -1 })} aria-label="Subir etapa"><ArrowUp className="h-3 w-3" /></Button>
          <Button size="icon" variant="ghost" className="h-6 w-6" disabled={i === lista.length - 1} onClick={() => mover.mutate({ idx: i, dir: 1 })} aria-label="Descer etapa"><ArrowDown className="h-3 w-3" /></Button>
          <Button size="icon" variant="ghost" className="h-6 w-6 text-red-400" onClick={() => excluir.mutate(e.id)} aria-label="Excluir etapa"><Trash2 className="h-3 w-3" /></Button>
        </div>
      ))}
      <div className="flex items-center gap-2 px-2">
        <span className="w-6 h-6 shrink-0 rounded-full border border-dashed border-white/20 text-white/40 text-xs flex items-center justify-center">{lista.length + 1}</span>
        <Input ref={ref} value={nova} onChange={(e) => setNova(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const t = nova.trim(); if (t && !add.isPending) add.mutate(t); } }}
          placeholder="Digite a etapa e pressione Enter" className="h-8 bg-white/5 border-white/10 text-sm" />
      </div>
    </div>
  );
}

function TipoBadge({ tipo, onChange }: { tipo: TipoProcesso; onChange: (t: TipoProcesso) => void }) {
  const info = tipoInfo(tipo);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" title="Clique para alterar o tipo"
          className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded border transition hover:brightness-125 ${info.cls}`}>
          <span className="inline-flex items-center gap-0.5">{info.label}<ChevronDown className="h-3 w-3" /></span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-zinc-900 border-white/10">
        {TIPOS.map((t) => (
          <DropdownMenuItem key={t.value} disabled={t.value === tipo} onClick={() => onChange(t.value)}
            className={t.value === tipo ? "bg-white/10" : ""}>
            {t.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Colab = { user_id: string; nome: string; foto_perfil_url: string | null };

function SubprocessoColaboradores({ subId }: { subId: string }) {
  const qc = useQueryClient();
  const colabsQ = useQuery({
    queryKey: ["colaboradores_ativos"],
    queryFn: async () => {
      const { data, error } = await db.from("admin_users").select("user_id, nome, foto_perfil_url").eq("ativo", true).order("nome");
      if (error) throw error;
      return (data ?? []) as Colab[];
    },
    staleTime: 5 * 60 * 1000,
  });
  const vincQ = useQuery({
    queryKey: ["sub_colabs", subId],
    queryFn: async () => {
      const { data, error } = await db.from("processo_subprocesso_colaboradores").select("user_id").eq("subprocesso_id", subId);
      if (error) throw error;
      return new Set<string>((data ?? []).map((r: any) => r.user_id));
    },
  });
  const toggle = useMutation({
    mutationFn: async (uid: string) => {
      const ligado = vincQ.data?.has(uid);
      const { error } = ligado
        ? await db.from("processo_subprocesso_colaboradores").delete().eq("subprocesso_id", subId).eq("user_id", uid)
        : await db.from("processo_subprocesso_colaboradores").insert({ subprocesso_id: subId, user_id: uid });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sub_colabs", subId] }),
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar"),
  });
  const vinc = vincQ.data ?? new Set<string>();
  const sel = (colabsQ.data ?? []).filter((c) => vinc.has(c.user_id));
  const ini = (n: string) => n.split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" title="Colaboradores vinculados" className="flex items-center gap-1 shrink-0 rounded px-1 py-0.5 hover:bg-white/10">
          {sel.length === 0 ? (
            <Users className="h-3.5 w-3.5 text-white/40" />
          ) : (
            <div className="flex -space-x-1.5">
              {sel.slice(0, 3).map((c) => (
                <Avatar key={c.user_id} className="h-5 w-5 border border-zinc-900">
                  <AvatarImage src={c.foto_perfil_url ?? undefined} />
                  <AvatarFallback className="text-[8px]">{ini(c.nome)}</AvatarFallback>
                </Avatar>
              ))}
            </div>
          )}
          {sel.length > 3 && <span className="text-[10px] text-white/60">+{sel.length - 3}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0 bg-zinc-900 border-white/10" align="end">
        <Command>
          <CommandInput placeholder="Buscar colaborador..." />
          <CommandList>
            <CommandEmpty>Nenhum colaborador.</CommandEmpty>
            {(colabsQ.data ?? []).map((c) => (
              <CommandItem key={c.user_id} value={c.nome + " " + c.user_id} onSelect={() => toggle.mutate(c.user_id)}>
                <Avatar className="h-5 w-5 mr-2">
                  <AvatarImage src={c.foto_perfil_url ?? undefined} />
                  <AvatarFallback className="text-[8px]">{ini(c.nome)}</AvatarFallback>
                </Avatar>
                <span className="flex-1 truncate">{c.nome}</span>
                {vinc.has(c.user_id) && <Check className="h-3.5 w-3.5 text-emerald-400" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
