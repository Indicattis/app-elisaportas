import { useEffect, useState } from "react";
import { Eye, Download, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjetoPedidoData } from "@/utils/projetoPortaPDFGenerator";

interface Props {
  open: boolean;
  titulo: string;
  tipo: "projeto" | "minuta";
  original: ProjetoPedidoData;
  onOpenChange: (open: boolean) => void;
  onGerar: (dados: ProjetoPedidoData, modo: "ver" | "baixar") => Promise<void>;
}

const clone = (d: ProjetoPedidoData): ProjetoPedidoData => ({
  ...d,
  portas: d.portas.map(p => ({ ...p })),
  linhas: (d.linhas ?? []).map(l => ({ ...l })),
});
const num = (v: string) => Number(v.replace(",", ".")) || 0;
const inp = "h-8 text-xs bg-white/5 border-white/10 text-white";

export function EditarDadosProjetoDialog({ open, titulo, tipo, original, onOpenChange, onGerar }: Props) {
  const [d, setD] = useState(() => clone(original));
  const [busy, setBusy] = useState(false);
  const [rev, setRev] = useState(0);
  useEffect(() => { setD(clone(original)); }, [original]);

  const setPorta = (i: number, k: string, v: any) =>
    setD(s => ({ ...s, portas: s.portas.map((p, j) => (j === i ? { ...p, [k]: v } : p)) }));
  const setLinha = (i: number, k: string, v: any) =>
    setD(s => ({ ...s, linhas: (s.linhas ?? []).map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));

  const gerar = async (modo: "ver" | "baixar") => {
    setBusy(true);
    try { await onGerar(d, modo); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-zinc-950/95 backdrop-blur-xl border-white/10 text-white">
        <DialogHeader>
          <DialogTitle className="text-base">Revisar dados do documento — {titulo} #{d.numeroPedido}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-white/50 -mt-2">As alterações valem só para este documento; o pedido não muda.</p>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-blue-300">Portas</h3>
            <Button size="sm" variant="ghost" className="h-7 text-xs text-white/80" onClick={() => setD(s => ({ ...s, portas: [...s.portas, { largura: 0, altura: 0, descricao: "Porta de enrolar", cor: "" }] }))}>
              <Plus className="w-3.5 h-3.5 mr-1" />Adicionar porta de enrolar
            </Button>
          </div>
          {d.portas.length === 0 && <p className="text-xs text-white/50">Nenhuma porta no pedido. Use "Adicionar porta de enrolar" para incluir.</p>}
          {d.portas.map((p, i) => (
            <div key={i} className="grid grid-cols-[2rem_5rem_5rem_1fr_8rem_2rem] gap-2 items-center">
              <span className="text-xs text-white/60">#{i + 1}</span>
              <Input aria-label={`Largura porta ${i + 1}`} className={inp} defaultValue={String(p.largura).replace(".", ",")} onChange={e => setPorta(i, "largura", num(e.target.value))} placeholder="Larg. m" key={`l${i}-${rev}`} />
              <Input aria-label={`Altura porta ${i + 1}`} className={inp} defaultValue={String(p.altura).replace(".", ",")} onChange={e => setPorta(i, "altura", num(e.target.value))} placeholder="Alt. m" key={`a${i}-${rev}`} />
              <Input aria-label={`Descrição porta ${i + 1}`} className={inp} value={p.descricao ?? ""} onChange={e => setPorta(i, "descricao", e.target.value)} placeholder="Descrição" />
              <Input aria-label={`Cor porta ${i + 1}`} className={inp} value={p.cor ?? ""} onChange={e => setPorta(i, "cor", e.target.value)} placeholder="Cor" />
              <Button size="icon" variant="ghost" className="h-7 w-7 text-red-300 hover:bg-red-500/10" aria-label={`Remover porta ${i + 1}`} onClick={() => { setD(s => ({ ...s, portas: s.portas.filter((_, j) => j !== i) })); setRev(r => r + 1); }}>
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
          {d.portas.length > 0 && <p className="text-[11px] text-white/40">Largura e altura em metros (ex.: 3,50).</p>}
        </section>

        {tipo === "projeto" && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-blue-300">Itens do pedido</h3>
              <Button size="sm" variant="ghost" className="h-7 text-xs text-white/80" onClick={() => setD(s => ({ ...s, linhas: [...(s.linhas ?? []), { nome: "", descricao: "", quantidade: 1 }] }))}>
                <Plus className="w-3.5 h-3.5 mr-1" />Adicionar item
              </Button>
            </div>
            {(d.linhas ?? []).map((l, i) => (
              <div key={i} className="grid grid-cols-[4rem_1fr_1fr_2rem] gap-2 items-center">
                <Input aria-label={`Quantidade item ${i + 1}`} className={inp} type="number" step="any" value={l.quantidade} onChange={e => setLinha(i, "quantidade", Number(e.target.value) || 0)} />
                <Input aria-label={`Nome item ${i + 1}`} className={inp} value={l.nome} onChange={e => setLinha(i, "nome", e.target.value)} placeholder="Item" />
                <Input aria-label={`Descrição item ${i + 1}`} className={inp} value={l.descricao ?? ""} onChange={e => setLinha(i, "descricao", e.target.value)} placeholder="Descrição" />
                <Button size="icon" variant="ghost" className="h-7 w-7 text-red-300 hover:bg-red-500/10" aria-label={`Remover item ${i + 1}`} onClick={() => setD(s => ({ ...s, linhas: (s.linhas ?? []).filter((_, j) => j !== i) }))}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            ))}
          </section>
        )}

        <section className="space-y-2">
          <h3 className="text-sm font-medium text-blue-300">Descrições</h3>
          {tipo === "minuta" ? <>
            <label className="text-xs text-white/60">Atividade</label>
            <Input className={inp} value={d.atividade ?? ""} onChange={e => setD(s => ({ ...s, atividade: e.target.value }))} placeholder="Fabricação e fornecimento de porta de enrolar, conforme pedido." />
            <label className="text-xs text-white/60">Descrição do objeto</label>
            <Textarea className="text-xs bg-white/5 border-white/10 text-white" rows={4} value={d.descricaoObjeto ?? ""} onChange={e => setD(s => ({ ...s, descricaoObjeto: e.target.value }))} placeholder="Deixe vazio para gerar automaticamente com as medidas e cores das portas." />
          </> : <>
            <label className="text-xs text-white/60">Descrição funcional</label>
            <Textarea className="text-xs bg-white/5 border-white/10 text-white" rows={4} value={d.descricaoFuncional ?? ""} onChange={e => setD(s => ({ ...s, descricaoFuncional: e.target.value }))} placeholder="Deixe vazio para usar o texto padrão do memorial." />
          </>}
        </section>

        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <Button variant="ghost" size="sm" className="text-white/70" onClick={() => { setD(clone(original)); setRev(r => r + 1); }}>
            <RotateCcw className="w-3.5 h-3.5 mr-1" />Restaurar dados do pedido
          </Button>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="bg-white/5 border-white/10 text-white" disabled={busy} onClick={() => gerar("ver")}><Eye className="w-3.5 h-3.5 mr-1" />Visualizar</Button>
            <Button size="sm" className="bg-blue-600 hover:bg-blue-500" disabled={busy} onClick={() => gerar("baixar")}><Download className="w-3.5 h-3.5 mr-1" />Baixar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
