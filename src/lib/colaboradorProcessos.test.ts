import { beforeEach, describe, expect, it, vi } from "vitest";

const { from, eq } = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
import { buscarProcessosColaborador } from "./colaboradorProcessos";

describe("processos do colaborador logado", () => {
  beforeEach(() => vi.clearAllMocks());

  it("busca apenas os vínculos do usuário e carrega seus subprocessos e etapas", async () => {
    eq.mockResolvedValue({ data: [{ subprocesso_id: "sub-1" }], error: null });
    const filters = vi.fn().mockReturnValue({ order: () => Promise.resolve({
      data: [{ id: "sub-1", processo_id: "proc-1", titulo: "Conferência", ordem: 0, tipo: "suporte" }], error: null,
    }) });
    const steps = vi.fn().mockReturnValue({ order: () => Promise.resolve({
      data: [{ id: "etapa-1", subprocesso_id: "sub-1", titulo: "Conferir medidas", ordem: 0 }], error: null,
    }) });
    from.mockImplementation((table: string) => ({ select: () => {
      if (table === "processo_subprocesso_colaboradores") return { eq };
      if (table === "processo_etapas") return { in: filters };
      if (table === "processo_subetapas") return { in: steps };
      return { in: () => Promise.resolve({ data: [{ id: "proc-1", nome: "Produção", tipo: "primario" }], error: null }) };
    } }));
    const result = await buscarProcessosColaborador("usuario-logado");
    expect(eq).toHaveBeenCalledWith("user_id", "usuario-logado");
    expect(filters).toHaveBeenCalledWith("id", ["sub-1"]);
    expect(steps).toHaveBeenCalledWith("subprocesso_id", ["sub-1"]);
    expect(result).toHaveLength(1);
    expect(result[0].subs[0].etapas[0].titulo).toBe("Conferir medidas");
  });

  it("sem vínculos não consulta todos os processos", async () => {
    eq.mockResolvedValue({ data: [], error: null });
    from.mockReturnValue({ select: () => ({ eq }) });
    expect(await buscarProcessosColaborador("sem-vinculos")).toEqual([]);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("sem usuário não consulta dados", async () => {
    expect(await buscarProcessosColaborador("")).toEqual([]);
    expect(from).not.toHaveBeenCalled();
  });
});