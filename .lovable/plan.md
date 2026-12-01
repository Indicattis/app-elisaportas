# Editar dados antes de gerar o PDF do projeto

## O que muda para o usuário
Em /fabrica/projetos, ao clicar em visualizar ou baixar um documento (Projeto e Memorial ou Minuta), abre antes uma janela "Revisar dados do documento", já preenchida com os dados do pedido. O usuário ajusta o que quiser e clica em "Visualizar" ou "Baixar".

Na janela:
- **Portas:** uma linha por porta com largura (m), altura (m), descrição e cor, todas editáveis.
- **Itens do pedido:** lista com quantidade, nome e descrição editáveis; botão para adicionar item e lixeira para remover.
- **Descrições gerais:** campo da descrição/atividade da Minuta e do texto do memorial, editáveis.
- Botão "Restaurar dados do pedido" para desfazer as alterações.

As alterações valem só para o documento gerado: o pedido, as portas e os itens cadastrados no sistema não mudam.

## Detalhes técnicos
- Novo componente `src/components/fabrica/EditarDadosProjetoDialog.tsx` que recebe o `ProjetoPedidoData` montado hoje em `ProjetosFabrica.tsx` e devolve uma cópia editada.
- `ProjetosFabrica.tsx`: os botões de olho/seta passam a montar os dados e abrir o diálogo; a geração (linha ~259) usa os dados editados com o mesmo gerador, mantendo a regra de que visualizar e baixar usam o mesmo PDF.
- `projetoPortaPDFGenerator.ts`: aceitar campos opcionais de texto (descrição da Minuta e observação do memorial); quando vazios, usar o texto atual. Área e m² recalculados das medidas editadas.
- Sem mudança no banco.

## Optional ideas
- Salvar as edições por pedido para reaproveitar na próxima geração (exigiria uma tabela nova).
