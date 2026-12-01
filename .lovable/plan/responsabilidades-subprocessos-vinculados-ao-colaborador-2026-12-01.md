# Responsabilidades = subprocessos vinculados ao colaborador

## O que muda na tela
- Ao escolher um colaborador em Responsabilidades, a lista mostra os subprocessos aos quais ele está vinculado em Processos.
- Agrupamento por processo: título do processo (com etiqueta Primário/Suporte/Gerencial) e, abaixo, cada subprocesso com sua etiqueta de tipo e as etapas dele numeradas.
- Sem vínculo: mensagem "Este colaborador não está vinculado a nenhum subprocesso" e botão que leva a Processos.
- Saem da página o botão "Adicionar", o cadastro manual (função/obrigação/responsabilidade), editar e excluir. Para mudar responsabilidades, vincula-se ou desvincula-se o colaborador no subprocesso, em Processos.
- Os registros manuais antigos ficam guardados no banco, só deixam de aparecer.

## Detalhes técnicos
- `src/pages/administrativo/ResponsabilidadesPage.tsx`: lista de colaboradores passa a buscar também `user_id` de `admin_users` (o vínculo em `processo_subprocesso_colaboradores` usa `user_id`, enquanto o seletor usa `admin_users.id`).
- Consulta: `processo_subprocesso_colaboradores` filtrado por `user_id` → `processo_etapas` (subprocessos, com `tipo`, `ordem`, `processo_id`) → `processos` (nome, tipo) e `processo_subetapas` (etapas por `subprocesso_id`, ordenadas).
- Reaproveitar `TIPOS`/`tipoInfo` de `src/lib/processosTipos.ts` para as etiquetas.
- Remover diálogo, mutations e alerta de exclusão de `colaborador_responsabilidades` desta página; sem migração.
