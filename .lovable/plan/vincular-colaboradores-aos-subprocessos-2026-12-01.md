# Vincular colaboradores aos subprocessos

Processos já podem ser vinculados a cargos (área "Cargos vinculados", que continua igual). Falta vincular colaboradores diretamente a cada subprocesso.

## O que muda na tela
- Cada subprocesso ganha um botão de pessoas com o número de colaboradores vinculados.
- Ao clicar, abre uma lista pesquisável dos colaboradores ativos do sistema (foto e nome); clicar marca ou desmarca o vínculo, salvando na hora.
- Na linha do subprocesso aparecem as fotos dos vinculados (até 3, depois "+N").

## Detalhes técnicos
- Nova tabela `processo_subprocesso_colaboradores` (subprocesso_id → processo_etapas.id com exclusão em cascata, user_id uuid, created_at, único por par), com GRANTs para authenticated/service_role, RLS via `public.is_staff()`.
- Colaboradores lidos de `admin_users` ativos (user_id, nome, foto_perfil_url).
- Componente de seleção em Popover + Command dentro de `ProcessosPage.tsx`.
