# Página "Processos" em /administrativo

## O que o usuário verá
- Novo botão **Processos** no hub `/administrativo`, abrindo `/administrativo/processos`.
- Lista de processos à esquerda (busca por nome, botão "Novo processo" pedindo só o nome).
- Ao selecionar um processo, à direita aparecem suas etapas numeradas (1, 2, 3…), com um campo no final: digita a etapa, aperta **Enter**, ela é salva e o campo fica vazio e focado para a próxima.
- Cada etapa pode ser editada (clique no texto), excluída e reordenada (arrastar ou setas ↑↓).
- Renomear e excluir processo (com confirmação; exclui as etapas junto).
- Área "Cargos vinculados" no processo, já preparada para vincular cargos cadastrados (seleção múltipla dos cargos existentes).
- Visual no padrão glass do sistema.
- Página registrada em `/admin/permissions` (grupo Administrativo), liberada para quem já tem acesso ao hub Administrativo.

## Detalhes técnicos
- Migração (com GRANTs + RLS para usuários autenticados ativos em `admin_users`):
  - `processos` (nome, descricao opcional, created_by, timestamps)
  - `processo_etapas` (processo_id FK cascade, ordem int, titulo, timestamps)
  - `processo_cargos` (processo_id FK cascade, role_key text referenciando `system_roles.key`, unique por par)
- Hook `useProcessos` (React Query) para CRUD de processos/etapas/vínculos; inserção de etapa com `ordem = max+1`, reordenação via update em lote.
- Página `src/pages/administrativo/ProcessosPage.tsx`, rota em `App.tsx` protegida, item no array de `AdministrativoHub.tsx`, linha em `app_routes`.

## Optional ideas
- Exportar processo em PDF; checklist de execução de processo por colaborador.
