# Primeira página do Projeto e Memorial mais completa

## O que muda
A primeira página de cada porta (no PDF "Projeto e Memorial", em /fabrica/projetos) passa a ter:

1. **Desenho igual ao do modelo enviado**
   - Vista frontal maior, ocupando a largura útil: caixa do eixo no topo com o bloco do motor ao lado, guias laterais escuras, cortina com lâminas horizontais bem marcadas e soleira escura embaixo.
   - Cotas com setas de largura (embaixo) e altura (à esquerda) em mm.
   - Vista lateral com o rolo de enrolamento (círculo com eixo), guia vertical descendo até o piso, linha de piso e as legendas "Enrolamento", "Guia lateral a dimensionar", "Motor" e "Sem escala definida".
   - Mesmas cores e traços azul-marinho do modelo.

2. **Mais dados do pedido**
   - Nº do pedido, data do pedido, etapa atual, valor da venda, quantidade total de portas e m² total do pedido.
   - Desta porta: número (ex.: Porta 2 de 3), descrição, medidas, área e cor/pintura.

3. **Mais dados do cliente**
   - Nome, CPF/CNPJ, telefone, e-mail (quando houver no pedido ou na venda) e endereço completo de instalação (rua, nº, bairro, cidade/UF, CEP).

Tudo que não estiver cadastrado aparece como "A confirmar". A Minuta não muda.

## Detalhes técnicos
- `src/pages/fabrica/ProjetosFabrica.tsx`: buscar também telefone/e-mail do cliente (pedidos_producao e/ou vendas via venda_id) e passar etapa, endereço separado e totais em `ProjetoPedidoData` (campos novos opcionais).
- `src/utils/projetoPortaPDFGenerator.ts`: reescrever `drawPorta` no estilo do modelo e trocar a tabela da página 1 por dois blocos ("Pedido" e "Cliente") + "Porta". Ajustar alturas para tudo caber em uma página A4.
- Conferir renderizando o PDF de um pedido real e comparando com o modelo.
