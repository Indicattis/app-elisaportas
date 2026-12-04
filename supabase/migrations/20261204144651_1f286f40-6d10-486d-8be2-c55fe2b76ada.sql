INSERT INTO public.app_routes (key,path,label,icon,interface,parent_key,"group",sort_order,active) VALUES
('direcao_vendas_todas','/direcao/vendas/todas','Todas as Vendas','ShoppingCart','padrao','direcao_vendas','Direção',1,true),
('direcao_vendas_relatorio_itens_avulsos','/direcao/vendas/relatorio-itens-avulsos','Relatório de Itens Avulsos','FileText','padrao','direcao_vendas','Direção',2,true),
('direcao_vendas_parceiros','/direcao/vendas/parceiros','Parceiros','Handshake','padrao','direcao_vendas','Direção',5,true),
('direcao_vendas_requisicoes_representantes','/direcao/vendas/requisicoes-representantes','Requisições Representantes','FileText','padrao','direcao_vendas','Direção',6,true),
('direcao_vendas_contratos','/direcao/vendas/contratos','Contratos','FileSignature','padrao','direcao_vendas','Direção',7,true),
('direcao_vendas_contratos_historico','/direcao/vendas/contratos/historico','Histórico de Contratos','History','padrao','direcao_vendas_contratos','Direção',1,true),
('direcao_vendas_regras','/direcao/vendas/regras','Regras de Vendas','BookOpen','padrao','direcao_vendas','Direção',8,true),
('direcao_vendas_detalhes','/direcao/vendas/:id','Detalhes da Venda','FileText','padrao','direcao_vendas_todas','Direção',1,true),
('direcao_vendas_editar','/direcao/vendas/:id/editar','Editar Venda','Pencil','padrao','direcao_vendas_todas','Direção',2,true)
ON CONFLICT (key) DO UPDATE SET path=EXCLUDED.path,label=EXCLUDED.label,icon=EXCLUDED.icon,interface=EXCLUDED.interface,parent_key=EXCLUDED.parent_key,"group"=EXCLUDED."group",sort_order=EXCLUDED.sort_order,active=true;
UPDATE public.app_routes SET parent_key='direcao_vendas',interface='padrao',"group"='Direção',sort_order=3,active=true WHERE key='direcao_tabela_precos';
UPDATE public.app_routes SET parent_key='direcao_vendas',interface='padrao',"group"='Direção',sort_order=4,active=true WHERE key='direcao_clientes';
UPDATE public.app_routes SET path='/direcao/estrategia/precos/regras-vendas',parent_key='direcao_estrategia',interface='padrao' WHERE key='direcao_regras_vendas';
INSERT INTO public.user_route_access (user_id,route_key,can_access)
SELECT DISTINCT ura.user_id, r.key, true
FROM public.user_route_access ura
JOIN public.app_routes r ON r.key IN ('direcao_vendas_todas','direcao_vendas_relatorio_itens_avulsos','direcao_vendas_parceiros','direcao_vendas_requisicoes_representantes','direcao_vendas_contratos','direcao_vendas_contratos_historico','direcao_vendas_regras','direcao_vendas_detalhes','direcao_vendas_editar','direcao_clientes')
WHERE ura.can_access=true AND (ura.route_key='direcao_vendas' OR (ura.route_key='direcao_hub' AND r.key IN ('direcao_vendas_todas','direcao_vendas_relatorio_itens_avulsos','direcao_vendas_detalhes','direcao_vendas_editar')))
ON CONFLICT (user_id,route_key) DO NOTHING;