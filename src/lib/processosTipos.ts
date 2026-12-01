export type TipoProcesso = "primario" | "suporte" | "gerencial";

export const TIPOS: { value: TipoProcesso; label: string; cls: string }[] = [
  { value: "primario", label: "Primário", cls: "bg-blue-500/20 text-blue-300 border-blue-400/30" },
  { value: "suporte", label: "Suporte", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30" },
  { value: "gerencial", label: "Gerencial", cls: "bg-amber-500/20 text-amber-300 border-amber-400/30" },
];

export const TIPOS_VALIDOS: string[] = TIPOS.map((t) => t.value);

export const tipoInfo = (t: string | null | undefined) =>
  TIPOS.find((x) => x.value === t) ?? TIPOS[0];

/**
 * Tipo de um novo subprocesso: o escolhido manualmente, senão o do processo pai,
 * senão Primário.
 */
export const tipoSugeridoSubprocesso = (
  escolhido: TipoProcesso | null | undefined,
  tipoPai: TipoProcesso | null | undefined
): TipoProcesso => escolhido ?? tipoPai ?? "primario";
