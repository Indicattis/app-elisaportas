import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Eye, FileText, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AnimatedBreadcrumb } from "@/components/AnimatedBreadcrumb";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EditarDadosProjetoDialog } from "@/components/fabrica/EditarDadosProjetoDialog";
import { PedidoDetalhesSheet } from "@/components/pedidos/PedidoDetalhesSheet";
import { cn } from "@/lib/utils";
import { contarPortasPorTamanho } from "@/lib/portasPorTamanho";
import { cidadeClienteProjeto, cidadeProjeto, coresVendaProjeto } from "@/lib/projetosOrigemDados";
import { ETAPAS_CONFIG, type EtapaPedido } from "@/types/pedidoEtapa";
import {
  gerarMinutaPortaPDF, gerarProjetoMemorialPDF, type EmpresaPDF, type ProjetoPedidoData,
} from "@/utils/projetoPortaPDFGenerator";

interface PedidoRow {
  id: string; numero_pedido: string | null; cliente_nome: string | null; cliente_cpf: string | null;
  endereco_rua: string | null; endereco_numero: string | null; endereco_bairro: string | null;
  endereco_cidade: string | null; endereco_estado: string | null; endereco_cep: string | null;
  etapa_atual: string | null; arquivado: boolean | null; created_at: string | null;
  valor_venda: number | null; venda_id: string | null;
  cliente_telefone: string | null; cliente_email: string | null;
}

interface ColunasPedido {
  cidade: string;
  cores: { nome: string; hex: string | null }[];
  portas: { P: number; M: number; G: number };
  vendedor: { nome: string; foto: string | null } | null;
}

const PAGE = 50;
type Tipo = "projeto" | "minuta";

const TAMANHOS = [
  { sigla: "P", titulo: "Portas pequenas: até 2 m de largura" },
  { sigla: "M", titulo: "Portas médias: de 2 m até 3 m de largura" },
  { sigla: "G", titulo: "Portas grandes: 3 m ou mais de largura" },
] as const;

function iniciais(nome: string): string {
  return nome.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? "").join("");
}

async function fetchAllPedidos(): Promise<PedidoRow[]> {
  const all: PedidoRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("pedidos_producao")
      .select("id,numero_pedido,cliente_nome,cliente_cpf,endereco_rua,endereco_numero,endereco_bairro,endereco_cidade,endereco_estado,endereco_cep,etapa_atual,arquivado,created_at,valor_venda,venda_id,cliente_telefone,cliente_email")
      .order("created_at", { ascending: false }).range(from, from + 999);
    if (error) throw error;
    all.push(...(data as PedidoRow[]));
    if (!data || data.length < 1000) break;
  }
  return all;
}

async function fetchColunas(rows: PedidoRow[]): Promise<Record<string, ColunasPedido>> {
  const out: Record<string, ColunasPedido> = {};
  const vendaIds = Array.from(new Set(rows.map(r => r.venda_id).filter(Boolean) as string[]));
  const prodsPorVenda = new Map<string, any[]>();
  const atendentePorVenda = new Map<string, string | null>();
  const cidadesPorVenda = new Map<string, string>();
  const usuarios = new Map<string, { nome: string; foto: string | null }>();
  const cores = new Map<string, { nome: string; hex: string | null }>();

  const falhas: string[] = [];
  const registrar = (parte: string, e: unknown) => { falhas.push(parte); console.error(`[Projetos] falha ao carregar ${parte}`, e); };

  if (vendaIds.length) {
    const [prodsR, vendasR, coresR] = await Promise.allSettled([
      (async () => {
        const produtos: any[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await supabase.from("produtos_vendas")
            .select("id,venda_id,tipo_produto,largura,altura,quantidade,cor_id")
            .in("venda_id", vendaIds).order("id").range(from, from + 999);
          if (error) throw error;
          produtos.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        return produtos;
      })(),
      (async () => {
        const { data, error } = await supabase.from("vendas").select("id,atendente_id,cliente_id,cidade,estado").in("id", vendaIds);
        if (error) throw error;
        return data ?? [];
      })(),
      (async () => {
        const { data, error } = await supabase.from("catalogo_cores").select("id,nome,codigo_hex");
        if (error) throw error;
        return data ?? [];
      })(),
    ]);
    const prods = prodsR.status === "fulfilled" ? prodsR.value : (registrar("itens da venda", prodsR.reason), []);
    const vendas = vendasR.status === "fulfilled" ? vendasR.value : (registrar("vendas", vendasR.reason), []);
    const coresCat = coresR.status === "fulfilled" ? coresR.value : (registrar("cores", coresR.reason), []);

    const clientesPorId = new Map<string, { cidade: string | null; estado: string | null }>();
    const clienteIds = [...new Set(vendas.flatMap((v: any) => v.cliente_id ? [v.cliente_id] : []))];
    if (clienteIds.length) {
      const { data: clientes, error } = await supabase.from("clientes").select("id,cidade,estado").in("id", clienteIds);
      if (error) registrar("clientes", error);
      (clientes ?? []).forEach((c: any) => clientesPorId.set(c.id, c));
    }
    vendas.forEach((v: any) => cidadesPorVenda.set(v.id, cidadeClienteProjeto(v.cliente_id ? clientesPorId.get(v.cliente_id) : null, v)));
    coresCat.forEach((c: any) => cores.set(c.id, { nome: c.nome, hex: c.codigo_hex ?? null }));
    prods.forEach((p: any) => {
      const arr = prodsPorVenda.get(p.venda_id) ?? [];
      arr.push(p);
      prodsPorVenda.set(p.venda_id, arr);
    });
    vendas.forEach((v: any) => atendentePorVenda.set(v.id, v.atendente_id ?? null));
    const atIds = Array.from(new Set(Array.from(atendentePorVenda.values()).filter(Boolean) as string[]));
    if (atIds.length) {
      const { data: users, error } = await supabase.from("admin_users").select("user_id,nome,foto_perfil_url").in("user_id", atIds);
      if (error) registrar("vendedores", error);
      (users ?? []).forEach((u: any) => {
        if (u.user_id) usuarios.set(u.user_id, { nome: u.nome, foto: u.foto_perfil_url ?? null });
      });
    }
  }

  rows.forEach(r => {
    const prods = r.venda_id ? prodsPorVenda.get(r.venda_id) ?? [] : [];
    const portas = contarPortasPorTamanho(prods.filter(p => p.tipo_produto === "porta_enrolar"));
    const at = r.venda_id ? atendentePorVenda.get(r.venda_id) ?? null : null;
    out[r.id] = {
      cidade: cidadeProjeto(r.venda_id ? cidadesPorVenda.get(r.venda_id) : null, r),
      cores: coresVendaProjeto(prods, cores),
      portas,
      vendedor: at ? usuarios.get(at) ?? null : null,
    };
  });
  if (falhas.length) toast.warning(`Não foi possível carregar: ${[...new Set(falhas)].join(", ")}`, { id: "projetos-colunas" });
  return out;
}

async function montarDados(p: PedidoRow): Promise<ProjetoPedidoData> {
  const [{ data: prods }, { data: linhas }] = await Promise.all([
    p.venda_id
      ? supabase.from("produtos_vendas").select("largura,altura,descricao,tipo_produto,quantidade,cor_id").eq("venda_id", p.venda_id).eq("tipo_produto", "porta_enrolar")
      : Promise.resolve({ data: [] as any[] }),
    supabase.from("pedido_linhas").select("nome_produto,descricao_produto,quantidade").eq("pedido_id", p.id),
  ]);
  let tel = p.cliente_telefone, email = p.cliente_email;
  if ((!tel || !email) && p.venda_id) {
    const { data: v } = await supabase.from("vendas").select("cliente_telefone,cliente_email").eq("id", p.venda_id).maybeSingle();
    tel = tel || v?.cliente_telefone || null; email = email || v?.cliente_email || null;
  }
  const corIds = Array.from(new Set((prods ?? []).map((r: any) => r.cor_id).filter(Boolean)));
  const cores = new Map<string, string>();
  if (corIds.length) {
    const { data: cs } = await supabase.from("catalogo_cores").select("id,nome").in("id", corIds);
    (cs ?? []).forEach(c => cores.set(c.id, c.nome));
  }
  const portas = (prods ?? []).flatMap((r: any) =>
    Array.from({ length: Math.max(1, Number(r.quantidade) || 1) }, () => ({
      largura: Number(r.largura) || 0, altura: Number(r.altura) || 0, descricao: r.descricao, cor: r.cor_id ? cores.get(r.cor_id) ?? null : null,
    })));
  const itens = (linhas ?? []).map((l: any) => [l.nome_produto, l.descricao_produto].filter(Boolean).join(" — "));
  const end = [[p.endereco_rua, p.endereco_numero].filter(Boolean).join(", "), p.endereco_bairro,
    [p.endereco_cidade, p.endereco_estado].filter(Boolean).join("/"), p.endereco_cep && `CEP ${p.endereco_cep}`].filter(Boolean).join(" — ");
  return {
    numeroPedido: p.numero_pedido ?? "—", dataPedido: p.created_at, valor: p.valor_venda,
    cliente: p.cliente_nome ?? "Cliente", documento: p.cliente_cpf, local: end || "Endereço a confirmar",
    telefone: tel, email, etapa: p.etapa_atual,
    linhas: (linhas ?? []).map((l: any) => ({ nome: l.nome_produto ?? '', descricao: l.descricao_produto, quantidade: Number(l.quantidade) || 0 })),
    portas, itens,
  };
}

// Mesma forma usada na gestão de pedidos: o pedido vem com a venda aninhada,
// porque a downbar (PedidoDetalhesSheet) lê tudo a partir de pedido.vendas.
async function fetchPedidoDetalhe(id: string): Promise<any | null> {
  const { data, error } = await supabase
    .from("pedidos_producao")
    .select(`
      *,
      vendas:venda_id (
        id, cliente_nome, cliente_telefone, cliente_id, valor_venda,
        pagamento_na_entrega, valor_a_receber, valor_a_receber_texto,
        valor_a_receber_faturamento, metodo_pagamento, numero_parcelas,
        created_at, data_venda, tipo_entrega, atendente_id, cidade, estado,
        temperatura, bairro, cep,
        atendente:admin_users!fk_vendas_atendente (nome, foto_perfil_url),
        cliente:clientes!vendas_cliente_id_fkey (fidelizado, parceiro),
        produtos_vendas (
          id, tipo_produto, valor_pintura, largura, altura, tamanho, quantidade,
          cor:catalogo_cores (nome, codigo_hex)
        )
      ),
      pedidos_etapas (*)
    `)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export default function ProjetosFabrica() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState<"ativos" | "arquivados" | "todos">("todos");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [pedidoSel, setPedidoSel] = useState<any | null>(null);
  const [abrindo, setAbrindo] = useState<string | null>(null);

  const abrirDownbar = async (p: PedidoRow) => {
    setAbrindo(p.id);
    try {
      const detalhe = await fetchPedidoDetalhe(p.id);
      if (!detalhe) { toast.error("Pedido não encontrado"); return; }
      if (!detalhe.vendas) { toast.error("Este pedido não tem venda vinculada"); return; }
      setPedidoSel(detalhe);
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível abrir o pedido");
    } finally { setAbrindo(null); }
  };

  const { data: pedidos = [], isLoading } = useQuery({ queryKey: ["projetos-fabrica-pedidos"], queryFn: fetchAllPedidos });
  const { data: empresa } = useQuery({
    queryKey: ["company-settings-projetos"],
    queryFn: async () => {
      const { data } = await supabase.from("company_settings").select("nome,cnpj,endereco,cidade,cep,telefone,email,site").limit(1).maybeSingle();
      return (data ?? { nome: "Elisa Portas", cnpj: "", endereco: "", cidade: "", cep: "" }) as EmpresaPDF;
    },
  });

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return pedidos.filter(p =>
      (status === "todos" || (status === "arquivados" ? p.arquivado : !p.arquivado)) &&
      (!q || (p.numero_pedido ?? "").toLowerCase().includes(q) || (p.cliente_nome ?? "").toLowerCase().includes(q)));
  }, [pedidos, busca, status]);
  const totalPages = Math.max(1, Math.ceil(filtrados.length / PAGE));
  const visiveis = filtrados.slice(page * PAGE, page * PAGE + PAGE);
  const chaveVisiveis = useMemo(() => visiveis.map(v => v.id).join(","), [visiveis]);

  const { data: colunas = {} as Record<string, ColunasPedido>, isFetching: colunasCarregando } = useQuery({
    queryKey: ["projetos-fabrica-colunas", chaveVisiveis],
    queryFn: () => fetchColunas(visiveis),
    enabled: visiveis.length > 0,
    staleTime: 5 * 60_000,
  });

  const [edicao, setEdicao] = useState<{ p: PedidoRow; tipo: Tipo; original: ProjetoPedidoData } | null>(null);

  const abrirEdicao = async (p: PedidoRow, tipo: Tipo) => {
    setBusy(`${p.id}-${tipo}`);
    try { setEdicao({ p, tipo, original: await montarDados(p) }); }
    catch (e) { console.error(e); toast.error("Não foi possível carregar os dados do pedido"); }
    finally { setBusy(null); }
  };

  const gerar = async (tipo: Tipo, dados: ProjetoPedidoData, modo: "ver" | "baixar") => {
    if (!empresa) return;
    const win = modo === "ver" ? window.open("", "_blank") : null;
    try {
      const blob = tipo === "projeto" ? await gerarProjetoMemorialPDF(empresa, dados) : await gerarMinutaPortaPDF(empresa, dados);
      const url = URL.createObjectURL(blob);
      if (win) win.location.href = url;
      else {
        const a = document.createElement("a");
        a.href = url; a.download = `${tipo === "projeto" ? "Projeto_e_Memorial" : "Minuta_Porta_de_Enrolar"}_${dados.numeroPedido}.pdf`;
        document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      win?.close();
      console.error(e);
      toast.error("Não foi possível gerar o PDF");
    }
  };

  const Acoes = ({ p, tipo, label }: { p: PedidoRow; tipo: Tipo; label: string }) => (
    <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
      {busy === `${p.id}-${tipo}` ? <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-300" /> : <>
        <Button size="icon" variant="ghost" className="h-6 w-6 text-white/70 hover:bg-white/10 hover:text-white" title={`Visualizar ${label}`} aria-label={`Visualizar ${label}`} onClick={() => abrirEdicao(p, tipo)}><Eye className="w-3.5 h-3.5" /></Button>
        <Button size="icon" variant="ghost" className="h-6 w-6 text-white/70 hover:bg-white/10 hover:text-white" title={`Baixar ${label}`} aria-label={`Baixar ${label}`} onClick={() => abrirEdicao(p, tipo)}><Download className="w-3.5 h-3.5" /></Button>
      </>}
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white px-4 md:px-8 pt-20 pb-10">
      <AnimatedBreadcrumb items={[{ label: "Home", path: "/home" }, { label: "Fábrica", path: "/fabrica" }, { label: "Projetos" }]} mounted />
      <button onClick={() => navigate("/fabrica")} className="fixed top-4 left-4 z-50 p-1.5 rounded-xl bg-white/5 backdrop-blur-xl border border-white/10 hover:bg-white/10" aria-label="Voltar">
        <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700"><ArrowLeft className="w-5 h-5" strokeWidth={1.5} /></div>
      </button>

      <div className="max-w-7xl mx-auto space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="w-5 h-5 text-blue-400" />
          <h1 className="text-xl font-semibold">Projetos</h1>
          <span className="text-xs text-white/50">{filtrados.length} pedidos</span>
        </div>

        <div className="flex flex-col md:flex-row gap-2 p-2 rounded-xl bg-white/5 backdrop-blur-xl border border-white/10">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40" />
            <Input value={busca} onChange={e => { setBusca(e.target.value); setPage(0); }} placeholder="Buscar por número do pedido ou cliente" className="h-8 pl-8 text-xs bg-white/5 border-white/10 text-white" />
          </div>
          <div className="flex gap-1">
            {(["todos", "ativos", "arquivados"] as const).map(s => (
              <Button key={s} size="sm" variant="ghost" onClick={() => { setStatus(s); setPage(0); }}
                className={cn("h-8 px-2.5 text-xs", status === s ? "bg-blue-600 text-white hover:bg-blue-600" : "text-white/70 hover:bg-white/10")}>
                {s === "todos" ? "Todos" : s === "ativos" ? "Ativos" : "Arquivados"}
              </Button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white/5 backdrop-blur-xl border border-white/10 overflow-x-auto">
          {isLoading ? (
            <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
          ) : visiveis.length === 0 ? (
            <p className="p-10 text-center text-white/50">Nenhum pedido encontrado.</p>
          ) : (
            <table className="w-full text-xs">
              <thead className="text-white/45 text-[10px] uppercase tracking-wide">
                <tr className="border-b border-white/10">
                  <th className="text-left p-2 font-medium">Vendedor</th>
                  <th className="text-left p-2 font-medium">Cliente</th>
                  <th className="text-left p-2 font-medium hidden xl:table-cell">Cidade</th>
                  <th className="text-left p-2 font-medium">Cores</th>
                  <th className="text-left p-2 font-medium">Portas (P · M · G)</th>
                  <th className="text-left p-2 font-medium">Etapa</th>
                  <th className="text-left p-2 font-medium hidden xl:table-cell">Data</th>
                  <th className="p-2" />
                  <th className="p-2" />
                </tr>
              </thead>
              <tbody>
                {visiveis.map(p => {
                  const c = colunas[p.id];
                  const cfg = p.etapa_atual ? ETAPAS_CONFIG[p.etapa_atual as EtapaPedido] : null;
                  return (
                    <tr key={p.id} onClick={() => abrirDownbar(p)}
                      className="h-[44px] max-h-[60px] cursor-pointer border-b border-white/5 hover:bg-white/5">
                      <td className="p-2">
                        {c?.vendedor ? (
                          <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <Avatar className="h-5 w-5 border border-white/10">
                              <AvatarImage src={c.vendedor.foto ?? undefined} alt={c.vendedor.nome} />
                              <AvatarFallback className="text-[8px] bg-white/10 text-white/70">{iniciais(c.vendedor.nome)}</AvatarFallback>
                            </Avatar>
                            <span className="text-[11px] text-white/80">{c.vendedor.nome}</span>
                          </span>
                        ) : <span className="text-white/30">—</span>}
                      </td>
                      <td className="p-2 text-[11px] font-medium whitespace-nowrap">
                        <span className="flex items-center gap-1.5">
                          {p.cliente_nome}
                          {abrindo === p.id && <Loader2 className="w-3 h-3 animate-spin text-blue-300" />}
                          {p.arquivado && <span className="text-[9px] px-1 py-0 rounded bg-white/10 text-white/60">Arquivado</span>}
                        </span>
                      </td>
                      <td className="p-2 hidden xl:table-cell text-[11px] text-white/60 whitespace-nowrap">{c?.cidade ?? "—"}</td>
                      <td className="p-2">
                        {c?.cores.length ? (
                          <div className="flex items-center gap-1 whitespace-nowrap overflow-hidden">
                            {c.cores.slice(0, 3).map(cor => (
                              <span key={cor.nome} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-1 py-0 text-[9px] text-white/75 whitespace-nowrap">
                                <span className="h-1.5 w-1.5 rounded-full border border-white/20" style={{ backgroundColor: cor.hex ?? "#888" }} />
                                {cor.nome}
                              </span>
                            ))}
                            {c.cores.length > 3 && <span className="text-[9px] text-white/45">+{c.cores.length - 3}</span>}
                          </div>
                        ) : <span className="text-white/30">—</span>}
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1 whitespace-nowrap">
                          {TAMANHOS.map(t => {
                            const n = c ? c.portas[t.sigla as "P" | "M" | "G"] : 0;
                            return (
                              <span key={t.sigla} title={t.titulo}
                                className={cn("min-w-[22px] rounded border px-1 py-0 text-center text-[10px] font-semibold",
                                  n > 0 ? "border-blue-400/30 bg-blue-500/15 text-blue-200" : "border-white/10 bg-white/5 text-white/25")}>
                                {t.sigla} {n}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-2">
                        {p.etapa_atual ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-1.5 py-0 text-[10px] text-white/75 whitespace-nowrap">
                            <span className={cn("h-1 w-1 rounded-full", cfg?.color ?? "bg-white/40")} />
                            {cfg?.label ?? p.etapa_atual}
                          </span>
                        ) : <span className="text-white/30">—</span>}
                      </td>
                      <td className="p-2 hidden xl:table-cell text-[11px] text-white/60 whitespace-nowrap">{p.created_at ? new Date(p.created_at).toLocaleDateString("pt-BR") : "—"}</td>
                      <td className="p-2"><Acoes p={p} tipo="projeto" label="Projeto e Memorial" /></td>
                      <td className="p-2"><Acoes p={p} tipo="minuta" label="Minuta Porta de Enrolar" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {colunasCarregando && !isLoading && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-white/40 border-t border-white/5">
              <Loader2 className="w-3 h-3 animate-spin" /> Carregando cores, portas e vendedor…
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 text-sm">
            <Button size="sm" variant="ghost" className="text-white/80" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</Button>
            <span className="text-white/60">{page + 1} / {totalPages}</span>
            <Button size="sm" variant="ghost" className="text-white/80" disabled={page >= totalPages - 1} onClick={() => setPage(page + 1)}>Próxima</Button>
          </div>
        )}
      </div>

      {pedidoSel && (
        <PedidoDetalhesSheet
          pedido={pedidoSel}
          open={!!pedidoSel}
          onOpenChange={(open) => !open && setPedidoSel(null)}
        />
      )}

      {edicao && (
        <EditarDadosProjetoDialog
          open
          titulo={edicao.tipo === "projeto" ? "Projeto e Memorial" : "Minuta – Porta de enrolar"}
          tipo={edicao.tipo}
          original={edicao.original}
          onOpenChange={(open) => !open && setEdicao(null)}
          onGerar={(dados, modo) => gerar(edicao.tipo, dados, modo)}
        />
      )}
    </div>
  );
}
