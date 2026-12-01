import { describe, expect, it } from "vitest";
import { cidadeClienteProjeto, cidadeProjeto, coresVendaProjeto } from "./projetosOrigemDados";

describe("origem dos dados de projetos", () => {
  it("usa a cidade do cliente em vez da cidade da venda", () => {
    expect(cidadeClienteProjeto(
      { cidade: "Caxias do Sul", estado: "RS" },
      { cidade: "Curitiba", estado: "PR" },
    )).toBe("Caxias do Sul/RS");
  });
  it("usa os dados de cliente da venda quando não há cadastro vinculado", () => {
    expect(cidadeClienteProjeto(null, { cidade: "Curitiba", estado: "PR" })).toBe("Curitiba/PR");
  });
  it("inclui e deduplica as cores de todos os itens da venda, inclusive pintura", () => {
    const produtos = [
      { tipo_produto: "porta_enrolar", cor_id: null },
      { tipo_produto: "pintura_epoxi", cor_id: "azul" },
      { tipo_produto: "porta_social", cor_id: "branco" },
      { tipo_produto: "pintura_epoxi", cor_id: "azul" },
    ];
    expect(coresVendaProjeto(produtos, new Map([
      ["azul", { nome: "Azul", hex: "#0000FF" }],
      ["branco", { nome: "Branco", hex: "#FFFFFF" }],
    ]))).toEqual([{ nome: "Azul", hex: "#0000FF" }, { nome: "Branco", hex: "#FFFFFF" }]);
  });
});
describe("cidadeProjeto", () => {
  it("usa o endereço do pedido só quando cliente e venda não têm cidade", () => {
    expect(cidadeProjeto("Caxias do Sul/RS", { endereco_cidade: "Farroupilha", endereco_estado: "RS" })).toBe("Caxias do Sul/RS");
    expect(cidadeProjeto("—", { endereco_cidade: "Farroupilha", endereco_estado: "RS" })).toBe("Farroupilha/RS");
    expect(cidadeProjeto(null, { endereco_cidade: null, endereco_estado: null })).toBe("—");
  });
});
