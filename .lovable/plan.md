# Processos → Subprocessos → Etapas

## O que muda para o usuário
- Dentro de cada processo, o que hoje são "etapas" passa a ser **Subprocessos**.
- Cada subprocesso tem suas **próprias etapas**, numeradas.
- Cadastro rápido continua: digita o nome do subprocesso e **Enter** cria o próximo; dentro de um subprocesso aberto, digita a etapa e **Enter** cria a próxima.
- Subprocessos e etapas: editar clicando no texto, reordenar pelas setas, excluir pela lixeira. Excluir um subprocesso apaga as etapas dele.
- Subprocessos aparecem como blocos que abrem/fecham (acordeão), mostrando a quantidade de etapas.
- As etapas já cadastradas viram subprocessos (sem etapas ainda), para nada se perder.
- Tipo do processo e cargos vinculados continuam como estão.

## Detalhes técnicos
- Migração:
  - Reaproveitar `processo_etapas` como tabela de subprocessos (renomear para `processo_subprocessos`, mantendo id, processo_id, titulo, ordem), preservando dados.
  - Nova tabela `processo_subprocesso_etapas` (id, subprocesso_id FK cascade, titulo, ordem, created_at, updated_at) com GRANTs para authenticated/service_role, RLS com `public.is_staff()`.
- `src/pages/administrativo/ProcessosPage.tsx`: trocar queries/mutations para subprocessos; componente de subprocesso expansível com lista de etapas e input com Enter; contador na lista lateral passa a mostrar subprocessos.
- Regra no AGENTS.md: hierarquia processo → subprocesso → etapa.
