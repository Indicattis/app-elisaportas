import { describe, it, expect } from "vitest";
import { contarPortasPorTamanho } from "./portasPorTamanho";

describe("contarPortasPorTamanho", () => {
  it("porta de 1,20 m é pequena", () =>
    expect(contarPortasPorTamanho([{ largura: 1.2 }])).toEqual({ P: 1, M: 0, G: 0 }));

  it("porta de exatamente 2 m é média", () =>
    expect(contarPortasPorTamanho([{ largura: 2 }])).toEqual({ P: 0, M: 1, G: 0 }));

  it("porta de 2,99 m é média", () =>
    expect(contarPortasPorTamanho([{ largura: 2.99 }])).toEqual({ P: 0, M: 1, G: 0 }));

  it("porta de exatamente 3 m é grande", () =>
    expect(contarPortasPorTamanho([{ largura: 3 }])).toEqual({ P: 0, M: 0, G: 1 }));

  it("quantidade soma portas no mesmo item", () =>
    expect(contarPortasPorTamanho([{ largura: 1.2, quantidade: 3 }])).toEqual({ P: 3, M: 0, G: 0 }));

  it("mistura de portas soma cada tamanho", () =>
    expect(contarPortasPorTamanho([
      { largura: 1.2, quantidade: 1 },
      { largura: 2.5, quantidade: 2 },
      { largura: 3.6, quantidade: 1 },
    ])).toEqual({ P: 1, M: 2, G: 1 }));

  it("porta sem largura não entra na conta", () =>
    expect(contarPortasPorTamanho([{ largura: null }, { largura: 0 }])).toEqual({ P: 0, M: 0, G: 0 }));

  it("lista vazia dá zero em todos os tamanhos", () =>
    expect(contarPortasPorTamanho([])).toEqual({ P: 0, M: 0, G: 0 }));
});
