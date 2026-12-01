# Projetos na Fábrica — exportar Projeto/Memorial e Minuta em PDF

## O que o usuário verá
- Novo botão **Projetos** em `/fabrica`, abrindo `/fabrica/projetos`.
- Lista de todos os pedidos (inclusive finalizados e arquivados), com busca por número ou cliente, filtro por status e paginação. Cada linha mostra nº do pedido, cliente, cidade/UF, quantidade de portas e data.
- Em cada pedido, dois botões de PDF:
  - **Projeto e Memorial** (3 páginas, igual ao modelo anexado).
  - **Minuta Porta de Enrolar** (1 página, baseada na Minuta ART, sem nenhuma menção ao CREA, ART, profissional registrado ou registro/taxa).
- Pré-visualizar (abre em nova aba) e baixar usam o mesmo gerador.
- Página aparece em `/admin/permissions` no grupo Fábrica.

## Conteúdo dos PDFs
Cabeçalho com a logo da Elisa e dados da empresa (nome, CNPJ, endereço, telefone, e-mail, site) vindos do cadastro da empresa no sistema. Rodapé com revisão, data e paginação, como no modelo.

Projeto e Memorial (uma prancha por porta quando o pedido tiver mais de uma):
1. Prancha de conjunto: dados do contratante (cliente, CPF/CNPJ, endereço completo do pedido), dimensões L × A em mm e área; vista frontal e lateral desenhadas proporcionalmente às medidas reais da porta.
2. Memorial descritivo: cortina, eixo, motor, testeiras, guias, soleira, comando — preenchidos com os itens reais do pedido quando disponíveis (cor/pintura, motor, etc.); campos sem dado aparecem como "a confirmar".
3. Verificações e limites do documento (texto do modelo).

Minuta Porta de Enrolar: Empresa executora (Elisa + CNPJ real), Contratante, Local, Contrato (nº do pedido/venda, valor e data), Quantidade (portas e m² somados) e "Descrição do objeto" gerada a partir das portas. A linha "Profissional", o subtítulo sobre CREA e a seção "Orientações para registro" são removidos.

## Detalhes técnicos
- `src/pages/fabrica/FabricaHub.tsx`: item `{ label: 'Projetos', icon: FileText, path: '/fabrica/projetos' }` + chave `fabrica_projetos` no `routeKeyMap`.
- Nova página `src/pages/fabrica/ProjetosFabrica.tsx`, rota em `App.tsx` protegida por `fabrica_projetos`; inserir registro em `app_routes` e liberar para os usuários que hoje acessam `/fabrica` (via inserção de dados, sem mudar esquema).
- Dados: `pedidos_producao` + `vendas` (cliente, endereço, valor) + `produtos_vendas` (portas: largura, altura, cor, tipo) + `pedido_linhas` para motor/acessórios; `company_settings` para empresa. Paginação para passar de 1.000 registros.
- Novo gerador `src/utils/projetoPortaPDFGenerator.ts` (jsPDF), reaproveitando a lógica de desenho proporcional de `meuOrcamentoPDFGenerator.ts` (extraída para um helper compartilhado), mantendo cada desenho em página própria.
- Nenhuma alteração de esquema no banco.
