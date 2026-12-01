export interface CorProjeto { nome: string; hex: string | null }

export function cidadeClienteProjeto(
  cliente: { cidade: string | null; estado: string | null } | null | undefined,
  venda: { cidade: string | null; estado: string | null } | null | undefined,
): string {
  const origem = cliente?.cidade?.trim() ? cliente : venda;
  return [origem?.cidade, origem?.estado].filter(Boolean).join("/") || "—";
}

export function coresVendaProjeto(
  produtos: { cor_id: string | null }[],
  catalogo: Map<string, CorProjeto>,
): CorProjeto[] {
  const cores = new Map<string, CorProjeto>();
  for (const produto of produtos) {
    const cor = produto.cor_id ? catalogo.get(produto.cor_id) : undefined;
    if (cor && produto.cor_id) cores.set(produto.cor_id, cor);
  }
  return [...cores.values()];
}