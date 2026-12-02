import { supabase } from "@/integrations/supabase/client";

type Subprocesso = { id: string; processo_id: string; titulo: string; ordem: number; tipo: string };
type Processo = { id: string; nome: string; tipo: string };
type Etapa = { id: string; subprocesso_id: string; titulo: string; ordem: number };
export type ProcessoColaborador = Processo & { subs: (Subprocesso & { etapas: Etapa[] })[] };

// These legacy table names represent subprocesses and their steps.
const db = supabase as any;

export async function buscarProcessosColaborador(userId: string): Promise<ProcessoColaborador[]> {
  if (!userId) return [];
  const { data: links, error } = await db.from("processo_subprocesso_colaboradores")
    .select("subprocesso_id").eq("user_id", userId);
  if (error) throw error;
  const subIds: string[] = (links ?? []).map((link: { subprocesso_id: string }) => link.subprocesso_id);
  if (!subIds.length) return [];
  const { data: subs, error: subError } = await db.from("processo_etapas")
    .select("id, processo_id, titulo, ordem, tipo").in("id", subIds).order("ordem");
  if (subError) throw subError;
  const subprocessos = (subs ?? []) as Subprocesso[];
  const procIds = [...new Set(subprocessos.map((sub) => sub.processo_id))];
  if (!procIds.length) return [];
  const [processos, etapas] = await Promise.all([
    db.from("processos").select("id, nome, tipo").in("id", procIds),
    db.from("processo_subetapas").select("id, subprocesso_id, titulo, ordem")
      .in("subprocesso_id", subIds).order("ordem"),
  ]);
  if (processos.error) throw processos.error;
  if (etapas.error) throw etapas.error;
  return ((processos.data ?? []) as Processo[])
    .sort((a, b) => a.nome.localeCompare(b.nome))
    .map((processo) => ({
      ...processo,
      subs: subprocessos.filter((sub) => sub.processo_id === processo.id).map((sub) => ({
        ...sub,
        etapas: ((etapas.data ?? []) as Etapa[]).filter((etapa) => etapa.subprocesso_id === sub.id),
      })),
    }));
}