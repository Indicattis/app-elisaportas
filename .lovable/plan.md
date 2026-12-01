# Corrigir Cidade e Cores sempre "—" em Projetos

## O que já foi confirmado
- O banco tem os dados: os pedidos recentes têm cidade no cliente/venda (ex.: Caxias do Sul/RS, Chapecó/SC) e itens da venda com cor.
- As permissões de leitura de vendas, clientes, itens da venda e cores estão liberadas para colaboradores.
- O código monta Cidade e Cores numa única busca: se qualquer parte dela falha, todas as colunas extras (Cidade, Cores, Portas, Vendedor) ficam "—" sem nenhum aviso.

## Passos
1. Reproduzir na tela logada e ler o erro da busca (qual consulta falha), para confirmar a causa antes de corrigir.
2. Separar a busca em partes independentes: falha em uma (ex.: clientes) não apaga as outras; Cidade cai para a cidade da venda e depois para o endereço do pedido.
3. Mostrar um aviso discreto quando alguma coluna não puder ser carregada, e registrar o erro no console.
4. Corrigir a causa encontrada no passo 1 (consulta ou campo incorreto).
5. Conferir na tela com pedidos reais que Cidade e Cores aparecem.

## Detalhes técnicos
- `fetchColunas` em `src/pages/fabrica/ProjetosFabrica.tsx`: hoje usa `throw` em cada erro dentro de um `Promise.all`; trocar por resultados individuais (`Promise.allSettled`/checagem de `error`) e manter os helpers testados de `src/lib/projetosOrigemDados.ts`.
- Fallback extra de cidade: `pedidos_producao.endereco_cidade/estado` só quando cliente e venda não têm cidade (o helper ganha esse terceiro nível, com teste).
