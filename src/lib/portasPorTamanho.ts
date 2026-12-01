import { classificarTamanhoPorta } from "@/utils/classificarTamanhoPorta";

export interface PortasPorTamanho {
  P: number;
  M: number;
  G: number;
}

/**
 * Conta portas de enrolar por tamanho, mostrando as siglas P / M / G.
 * Usa as larguras do sistema: pequena até 2 m, média de 2 m até 3 m,
 * grande a partir de 3 m. Portas sem largura não entram na conta.
 */
export function contarPortasPorTamanho(
  portas: { largura?: number | string | null; quantidade?: number | string | null }[],
): PortasPorTamanho {
  const out: PortasPorTamanho = { P: 0, M: 0, G: 0 };
  portas.forEach(p => {
    const qtd = Math.max(1, Number(p.quantidade) || 1);
    const t = classificarTamanhoPorta(Number(p.largura) || null);
    if (t === "P") out.P += qtd;
    else if (t === "G") out.M += qtd;
    else if (t === "GG") out.G += qtd;
  });
  return out;
}
