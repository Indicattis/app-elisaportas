# Architecture rules

- Keep quote preview and download on the same PDF generator; shared layout prevents divergent documents.
- Generate technical door drawings from quote dimensions and keep each drawing on its own page to preserve readability.

- Items added to an order after its factory orders exist are synced into the matching sector order by a DB trigger on pedido_linhas; avoids missing lines in soldagem/perfiladeira/separacao.

- RLS for internal data uses `public.is_staff()` (active row in admin_users), never bare `auth.uid() IS NOT NULL`/`true`; sign-up is open, so "signed in" is not "staff".
- Factory project PDFs (Projeto e Memorial, Minuta Porta de Enrolar) live in src/utils/projetoPortaPDFGenerator.ts and never mention CREA/ART; the user explicitly dropped that part.
- Project listing source resolution uses a tested helper for customer location and sale-item colors; keeping resolution separate prevents order installation addresses and door-only filters from leaking into these columns.

- Processos: hierarchy processo → subprocesso (table processo_etapas) → etapa (processo_subetapas); legacy table kept to preserve existing rows.
- Home's personal process panel and Responsibilities share the collaborator-scoped loader and query key; this keeps assigned subprocesses and steps consistent across both views.
- Direction sales pages use individual app_routes keys matching route guards and hub buttons; migrate legacy grants once instead of parent fallbacks so each page can be revoked independently. The sales hub retains its legacy Direction hub alternative.
- Leaving em_producao is blocked when pedido_linhas has production lines but linhas_ordens is empty; empty orders previously let orders skip production when order creation failed.
