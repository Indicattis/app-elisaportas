import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { ArrowLeft, Workflow } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AnimatedBreadcrumb } from "@/components/AnimatedBreadcrumb";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { tipoInfo } from "@/lib/processosTipos";

const db = supabase as any;

type Sub = { id: string; processo_id: string; titulo: string; ordem: number; tipo: string };
type Proc = { id: string; nome: string; tipo: string };
type Etapa = { id: string; subprocesso_id: string; titulo: string; ordem: number };

function Tag({ tipo }: { tipo: string }) {
  const i = tipoInfo(tipo);
  return <span className={`text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${i.cls}`}>{i.label}</span>;
}

export default function ResponsabilidadesPage() {
  const navigate = useNavigate();
  const [mounted, setMounted] = useState(false);
  const [selectedColaborador, setSelectedColaborador] = useState<string>("");

  useEffect(() => {
    setMounted(true);
  }, []);

  const { data: colaboradores = [] } = useQuery({
    queryKey: ["colaboradores-responsabilidades"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("admin_users")
        .select("id, nome, user_id")
        .eq("ativo", true)
        .eq("eh_colaborador", true)
        .order("nome");
      if (error) throw error;
      return data || [];
    },
  });

  const userId = colaboradores.find((c) => c.id === selectedColaborador)?.user_id ?? null;

  const { data: grupos = [], isLoading } = useQuery({
    queryKey: ["responsabilidades-subprocessos", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data: links, error } = await db
        .from("processo_subprocesso_colaboradores")
        .select("subprocesso_id")
        .eq("user_id", userId);
      if (error) throw error;
      const subIds: string[] = (links ?? []).map((l: any) => l.subprocesso_id);
      if (!subIds.length) return [];
      const { data: subs, error: e2 } = await db
        .from("processo_etapas")
        .select("id, processo_id, titulo, ordem, tipo")
        .in("id", subIds)
        .order("ordem");
      if (e2) throw e2;
      const procIds = [...new Set((subs as Sub[]).map((s) => s.processo_id))];
      const [{ data: procs, error: e3 }, { data: etapas, error: e4 }] = await Promise.all([
        db.from("processos").select("id, nome, tipo").in("id", procIds),
        db.from("processo_subetapas").select("id, subprocesso_id, titulo, ordem").in("subprocesso_id", subIds).order("ordem"),
      ]);
      if (e3) throw e3;
      if (e4) throw e4;
      return ((procs ?? []) as Proc[])
        .sort((a, b) => a.nome.localeCompare(b.nome))
        .map((p) => ({
          ...p,
          subs: (subs as Sub[])
            .filter((s) => s.processo_id === p.id)
            .map((s) => ({ ...s, etapas: ((etapas ?? []) as Etapa[]).filter((e) => e.subprocesso_id === s.id) })),
        }));
    },
  });

  return (
    <div className="min-h-screen bg-black flex flex-col items-center overflow-hidden relative">
      <AnimatedBreadcrumb
        items={[
          { label: "Home", path: "/home" },
          { label: "Administrativo", path: "/administrativo" },
          { label: "RH/DP", path: "/administrativo/rh-dp" },
          { label: "Responsabilidades" },
        ]}
        mounted={mounted}
      />
      <button
        onClick={() => navigate("/administrativo/rh-dp")}
        className="fixed top-4 left-4 z-50 p-1.5 rounded-xl bg-white/5 backdrop-blur-xl border border-white/10 hover:bg-white/10 transition-all duration-300"
        style={{
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateX(0)" : "translateX(-20px)",
          transition: "all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 100ms",
        }}
      >
        <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-lg shadow-blue-500/20">
          <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
        </div>
      </button>

      <div
        className="relative z-10 w-full max-w-3xl px-4 pt-20 pb-10"
        style={{
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(20px)",
          transition: "all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 200ms",
        }}
      >
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-lg font-semibold text-white">Responsabilidades</h1>
        </div>

        <div className="mb-6">
          <Select value={selectedColaborador} onValueChange={setSelectedColaborador}>
            <SelectTrigger className="w-full bg-white/5 border-white/10 text-white">
              <SelectValue placeholder="Selecione um colaborador" />
            </SelectTrigger>
            <SelectContent>
              {colaboradores.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedColaborador && (
          !userId ? (
            <div className="text-white/40 text-center py-10 text-sm">Este colaborador não tem acesso ao sistema para ser vinculado.</div>
          ) : isLoading ? (
            <div className="text-white/50 text-center py-10 text-sm">Carregando...</div>
          ) : grupos.length === 0 ? (
            <div className="text-center py-10 space-y-3">
              <p className="text-white/40 text-sm">Este colaborador não está vinculado a nenhum subprocesso.</p>
              <Button size="sm" onClick={() => navigate("/administrativo/processos")} className="bg-blue-600 hover:bg-blue-500 text-white">
                Ir para Processos
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {grupos.map((p) => (
                <div key={p.id}>
                  <div className="flex items-center gap-2 mb-3">
                    <Workflow className="h-4 w-4 text-blue-400" />
                    <h2 className="text-sm font-medium text-white/80">{p.nome}</h2>
                    <Tag tipo={p.tipo} />
                  </div>
                  <div className="space-y-2">
                    {p.subs.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-xl">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-white flex-1 min-w-0 truncate">{s.titulo}</p>
                          <Tag tipo={s.tipo} />
                        </div>
                        {s.etapas.length > 0 && (
                          <ol className="mt-2 space-y-1">
                            {s.etapas.map((e, i) => (
                              <li key={e.id} className="text-xs text-white/60 flex gap-2">
                                <span className="text-white/30 w-4 text-right">{i + 1}.</span>
                                <span>{e.titulo}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}
