import { describe, expect, it } from "vitest";
import {
  TIPOS,
  TIPOS_VALIDOS,
  tipoInfo,
  tipoSugeridoSubprocesso,
} from "./processosTipos";

describe("tipos de processo e subprocesso", () => {
  it("só aceita Primário, Suporte e Gerencial", () => {
    expect(TIPOS_VALIDOS).toEqual(["primario", "suporte", "gerencial"]);
    expect(TIPOS.length).toBe(3);
  });

  it("subprocesso herda o tipo do processo pai quando nada foi escolhido", () => {
    expect(tipoSugeridoSubprocesso(null, "suporte")).toBe("suporte");
    expect(tipoSugeridoSubprocesso(null, "gerencial")).toBe("gerencial");
  });

  it("escolha manual vence o tipo do processo pai", () => {
    expect(tipoSugeridoSubprocesso("gerencial", "suporte")).toBe("gerencial");
    expect(tipoSugeridoSubprocesso("primario", "gerencial")).toBe("primario");
  });

  it("sem escolha e sem processo pai entra como Primário", () => {
    expect(tipoSugeridoSubprocesso(null, null)).toBe("primario");
    expect(tipoSugeridoSubprocesso(undefined, undefined)).toBe("primario");
  });

  it("tipo desconhecido cai em Primário", () => {
    expect(tipoInfo("nada").value).toBe("primario");
    expect(tipoInfo(null).value).toBe("primario");
    expect(tipoInfo("gerencial").label).toBe("Gerencial");
  });
});
