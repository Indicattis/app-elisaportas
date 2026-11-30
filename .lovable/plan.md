# "Cliente não quer responder" em /pos-vendas/pedidos

## O que muda
- Novo botão **"Não quer responder"** em cada pedido da lista (ao lado das bolinhas de follow-up), disponível a qualquer momento, sem precisar das 3 tentativas.
- Ao clicar, abre a mesma janela de confirmação do arquivamento, com o texto: "O cliente informou que não quer responder a pesquisa. Arquivar o pedido #X?"
- Ao confirmar, o pedido vai para os arquivados e o histórico registra **"Arquivado: cliente não quer responder a pesquisa"**, com quem fez e quando.
- O botão "Arquivar" depois das 3 tentativas continua igual.

## Detalhes técnicos
- `src/pages/pos-vendas/PosVendasPedidos.tsx`: estado `motivoArquivar` ('followup' | 'recusou'); `handleArquivar` usa a descrição conforme o motivo; novo Button (ícone UserX, estilo glass cinza/vermelho) que chama `setPedidoArquivar(p)` com motivo 'recusou'; texto do modal conforme motivo.
- Sem mudança no banco.
