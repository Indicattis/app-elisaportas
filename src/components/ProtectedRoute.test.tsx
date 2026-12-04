import { readFileSync } from 'node:fs';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';

const { grants } = vi.hoisted(() => ({ grants: new Set<string>() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'staff' }, loading: false, isAdmin: false, hasBypassPermissions: false }) }));
vi.mock('@/hooks/useRouteAccess', () => ({ useRouteAccess: (key: string) => ({ data: grants.has(key), isLoading: false }) }));
vi.mock('@/hooks/useAnyRouteAccess', () => ({ useAnyRouteAccess: (keys: string[]) => ({ data: keys.some(key => grants.has(key)), isLoading: false }) }));
vi.mock('@/hooks/useRouteAccessByPrefix', () => ({ useRouteAccessByPrefix: () => ({ data: false, isLoading: false }) }));

const appSource = readFileSync('src/App.tsx', 'utf8');
const pages = [
  ['/direcao/vendas/todas', 'direcao_vendas_todas'],
  ['/direcao/vendas/relatorio-itens-avulsos', 'direcao_vendas_relatorio_itens_avulsos'],
  ['/direcao/vendas/parceiros', 'direcao_vendas_parceiros'],
  ['/direcao/vendas/requisicoes-representantes', 'direcao_vendas_requisicoes_representantes'],
  ['/direcao/vendas/contratos', 'direcao_vendas_contratos'],
  ['/direcao/vendas/contratos/historico', 'direcao_vendas_contratos_historico'],
  ['/direcao/vendas/clientes', 'direcao_clientes'],
  ['/direcao/vendas/tabela-precos', 'direcao_tabela_precos'],
  ['/direcao/vendas/regras', 'direcao_vendas_regras'],
  ['/direcao/vendas/:id', 'direcao_vendas_detalhes'],
  ['/direcao/vendas/:id/editar', 'direcao_vendas_editar'],
];

afterEach(() => { cleanup(); grants.clear(); });

function openProtectedPage(path: string, expectedKey: string) {
  const routeLine = appSource.split('\n').find(line => line.includes(`path="${path}"`));
  if (!routeLine) throw new Error(`Missing route: ${path}`);
  const routeKey = routeLine.match(/routeKey="([^"]+)"/)?.[1];
  const alternatives = routeLine.match(/alternativeRouteKeys=\{\[([^\]]*)\]\}/)?.[1].match(/'([^']+)'/g)?.map(key => key.slice(1, -1)) ?? [];
  expect(routeKey).toBe(expectedKey);
  render(<MemoryRouter initialEntries={['/sales']}><Routes>
    <Route path="/sales" element={<ProtectedRoute routeKey={routeKey} alternativeRouteKeys={alternatives}><div data-testid="sales-content" /></ProtectedRoute>} />
    <Route path="/forbidden" element={<div data-testid="denied" />} />
  </Routes></MemoryRouter>);
}

describe.each(pages)('Direction sales access: %s', (path, key) => {
  it('allows staff granted the individual page', () => {
    grants.add(key);
    openProtectedPage(path, key);
    expect(screen.queryByTestId('sales-content')).not.toBeNull();
    expect(screen.queryByTestId('denied')).toBeNull();
  });
  it('does not let parent grants bypass a revoked page', () => {
    grants.add('direcao_vendas');
    grants.add('direcao_hub');
    openProtectedPage(path, key);
    expect(screen.queryByTestId('denied')).not.toBeNull();
  });
  it('denies staff with neither permission', () => {
    openProtectedPage(path, key);
    expect(screen.queryByTestId('denied')).not.toBeNull();
    expect(screen.queryByTestId('sales-content')).toBeNull();
  });
});

it('preserves the legacy Direction grant for the sales hub only', () => {
  grants.add('direcao_hub');
  openProtectedPage('/direcao/vendas', 'direcao_vendas');
  expect(screen.queryByTestId('sales-content')).not.toBeNull();
});