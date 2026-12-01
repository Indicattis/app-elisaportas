import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Eye, FileText, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AnimatedBreadcrumb } from "@/components/AnimatedBreadcrumb";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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

const PAGE = 50;
type Tipo = "projeto" | "minuta";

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

export default function ProjetosFabrica() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState<"ativos" | "arquivados" | "todos">("todos");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);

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

  const gerar = async (p: PedidoRow, tipo: Tipo, modo: "ver" | "baixar") => {
    if (!empresa) return;
    const win = modo === "ver" ? window.open("", "_blank") : null;
    setBusy(`${p.id}-${tipo}`);
    try {
      const dados = await montarDados(p);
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
    } finally { setBusy(null); }
  };

  const Acoes = ({ p, tipo, label }: { p: PedidoRow; tipo: Tipo; label: string }) => (
    <div className="flex items-center gap-1">
      <span className="text-xs text-white/60 mr-1 hidden lg:inline">{label}</span>
      {busy === `${p.id}-${tipo}` ? <Loader2 className="w-4 h-4 animate-spin text-blue-300" /> : <>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-white/80 hover:bg-white/10" title={`Visualizar ${label}`} aria-label={`Visualizar ${label}`} onClick={() => gerar(p, tipo, "ver")}><Eye className="w-4 h-4" /></Button>
        <Button size="icon" variant="ghost" className="h-8 w-8 text-white/80 hover:bg-white/10" title={`Baixar ${label}`} aria-label={`Baixar ${label}`} onClick={() => gerar(p, tipo, "baixar")}><Download className="w-4 h-4" /></Button>
      </>}
    </div>
  );

  return (
    <div className="min-h-screen bg-black text-white px-4 md:px-8 pt-20 pb-10">
      <AnimatedBreadcrumb items={[{ label: "Home", path: "/home" }, { label: "Fábrica", path: "/fabrica" }, { label: "Projetos" }]} mounted />
      <button onClick={() => navigate("/fabrica")} className="fixed top-4 left-4 z-50 p-1.5 rounded-xl bg-white/5 backdrop-blur-xl border border-white/10 hover:bg-white/10" aria-label="Voltar">
        <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-blue-700"><ArrowLeft className="w-5 h-5" strokeWidth={1.5} /></div>
      </button>

      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-blue-400" />
          <h1 className="text-2xl font-semibold">Projetos</h1>
          <span className="text-sm text-white/50">{filtrados.length} pedidos</span>
        </div>

        <div className="flex flex-col md:flex-row gap-3 p-3 rounded-xl bg-white/5 backdrop-blur-xl border border-white/10">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <Input value={busca} onChange={e => { setBusca(e.target.value); setPage(0); }} placeholder="Buscar por número do pedido ou cliente" className="pl-9 bg-white/5 border-white/10 text-white" />
          </div>
          <div className="flex gap-1">
            {(["todos", "ativos", "arquivados"] as const).map(s => (
              <Button key={s} size="sm" variant="ghost" onClick={() => { setStatus(s); setPage(0); }}
                className={status === s ? "bg-blue-600 text-white hover:bg-blue-600" : "text-white/70 hover:bg-white/10"}>
                {s === "todos" ? "Todos" : s === "ativos" ? "Ativos" : "Arquivados"}
              </Button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white/5 backdrop-blur-xl border border-white/10 overflow-hidden">
          {isLoading ? (
            <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
          ) : visiveis.length === 0 ? (
            <p className="p-10 text-center text-white/50">Nenhum pedido encontrado.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-white/50 text-xs uppercase">
                <tr className="border-b border-white/10">
                  <th className="text-left p-3">Pedido</th><th className="text-left p-3">Cliente</th>
                  <th className="text-left p-3 hidden md:table-cell">Cidade</th><th className="text-left p-3 hidden md:table-cell">Data</th>
                  <th className="text-left p-3">Projeto e Memorial</th><th className="text-left p-3">Minuta</th>
                </tr>
              </thead>
              <tbody>
                {visiveis.map(p => (
                  <tr key={p.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="p-3 font-medium">#{p.numero_pedido}{p.arquivado && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/60">Arquivado</span>}</td>
                    <td className="p-3">{p.cliente_nome}</td>
                    <td className="p-3 hidden md:table-cell text-white/70">{[p.endereco_cidade, p.endereco_estado].filter(Boolean).join("/")}</td>
                    <td className="p-3 hidden md:table-cell text-white/70">{p.created_at ? new Date(p.created_at).toLocaleDateString("pt-BR") : "—"}</td>
                    <td className="p-3"><Acoes p={p} tipo="projeto" label="Projeto e Memorial" /></td>
                    <td className="p-3"><Acoes p={p} tipo="minuta" label="Minuta Porta de Enrolar" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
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
    </div>
  );
}
