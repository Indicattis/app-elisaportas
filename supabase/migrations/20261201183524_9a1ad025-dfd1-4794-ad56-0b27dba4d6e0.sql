INSERT INTO public.app_routes (key, path, label, parent_key, sort_order) VALUES ('fabrica_projetos','/fabrica/projetos','Projetos','fabrica_hub',31) ON CONFLICT (key) DO NOTHING;
INSERT INTO public.user_route_access (user_id, route_key, can_access)
SELECT user_id, 'fabrica_projetos', true FROM public.user_route_access u WHERE route_key='fabrica_hub' AND can_access IS TRUE
AND NOT EXISTS (SELECT 1 FROM public.user_route_access x WHERE x.user_id=u.user_id AND x.route_key='fabrica_projetos');