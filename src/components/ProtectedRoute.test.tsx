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
const paths = ['/direcao/vendas', '/direcao/vendas/todas', '/direcao/vendas/relatorio-itens-avulsos', '/direcao/vendas/:id', '/direcao/vendas/:id/editar'];

afterEach(() => { cleanup(); grants.clear(); });

function openProtectedPage(path: string) {
  const routeLine = appSource.split('\n').find(line => line.includes(`path="${path}"`));
  if (!routeLine) throw new Error(`Missing route: ${path}`);
  const routeKey = routeLine.match(/routeKey="([^"]+)"/)?.[1];
  const alternatives = routeLine.match(/alternativeRouteKeys=\{\[([^\]]*)\]\}/)?.[1].match(/'([^']+)'/g)?.map(key => key.slice(1, -1)) ?? [];
  expect(routeKey).toBe('direcao_vendas');
  render(<MemoryRouter initialEntries={['/sales']}><Routes>
    <Route path="/sales" element={<ProtectedRoute routeKey={routeKey} alternativeRouteKeys={alternatives}><div data-testid="sales-content" /></ProtectedRoute>} />
    <Route path="/forbidden" element={<div data-testid="denied" />} />
  </Routes></MemoryRouter>);
}

describe.each(paths)('Direction sales access: %s', path => {
  it('allows staff granted only direcao_vendas', () => {
    grants.add('direcao_vendas');
    openProtectedPage(path);
    expect(screen.queryByTestId('sales-content')).not.toBeNull();
    expect(screen.queryByTestId('denied')).toBeNull();
  });
  it('preserves existing direcao_hub access', () => {
    grants.add('direcao_hub');
    openProtectedPage(path);
    expect(screen.queryByTestId('sales-content')).not.toBeNull();
  });
  it('denies staff with neither permission', () => {
    openProtectedPage(path);
    expect(screen.queryByTestId('denied')).not.toBeNull();
    expect(screen.queryByTestId('sales-content')).toBeNull();
  });
});