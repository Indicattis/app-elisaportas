CREATE OR REPLACE FUNCTION public.concluir_ordem_administrativa(p_ordem_id uuid, p_tipo_ordem text, p_tempo_segundos integer DEFAULT NULL::integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE v_linhas integer := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM admin_users WHERE user_id = auth.uid() AND ativo = true) THEN
    RAISE EXCEPTION 'Acesso negado: usuário não autorizado a concluir ordens.';
  END IF;
  IF p_tipo_ordem NOT IN ('soldagem','perfiladeira','separacao','qualidade','pintura','embalagem') THEN
    RAISE EXCEPTION 'Tipo de ordem inválido: %', p_tipo_ordem;
  END IF;
  UPDATE linhas_ordens SET concluida = true, concluida_em = now(), concluida_por = auth.uid(), updated_at = now()
  WHERE ordem_id = p_ordem_id AND tipo_ordem = p_tipo_ordem AND concluida = false;
  GET DIAGNOSTICS v_linhas = ROW_COUNT;
  IF p_tipo_ordem = 'soldagem' THEN
    UPDATE ordens_soldagem SET status='concluido', historico=true, data_conclusao=now(), tempo_conclusao_segundos=COALESCE(p_tempo_segundos, tempo_conclusao_segundos) WHERE id=p_ordem_id;
  ELSIF p_tipo_ordem = 'perfiladeira' THEN
    UPDATE ordens_perfiladeira SET status='concluido', historico=true, data_conclusao=now(), tempo_conclusao_segundos=COALESCE(p_tempo_segundos, tempo_conclusao_segundos) WHERE id=p_ordem_id;
  ELSIF p_tipo_ordem = 'separacao' THEN
    UPDATE ordens_separacao SET status='concluido', historico=true, data_conclusao=now(), tempo_conclusao_segundos=COALESCE(p_tempo_segundos, tempo_conclusao_segundos) WHERE id=p_ordem_id;
  ELSIF p_tipo_ordem = 'qualidade' THEN
    UPDATE ordens_qualidade SET status='concluido', historico=true, data_conclusao=now(), tempo_conclusao_segundos=COALESCE(p_tempo_segundos, tempo_conclusao_segundos) WHERE id=p_ordem_id;
  ELSIF p_tipo_ordem = 'pintura' THEN
    UPDATE ordens_pintura SET status='concluido', historico=true, data_conclusao=now(), tempo_conclusao_segundos=COALESCE(p_tempo_segundos, tempo_conclusao_segundos) WHERE id=p_ordem_id;
  ELSE
    UPDATE ordens_embalagem SET status='concluido', historico=true, data_conclusao=now(), tempo_conclusao_segundos=COALESCE(p_tempo_segundos, tempo_conclusao_segundos) WHERE id=p_ordem_id;
  END IF;
  RETURN jsonb_build_object('linhas_atualizadas', v_linhas, 'tipo_ordem', p_tipo_ordem, 'ordem_id', p_ordem_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.gerar_numero_ordem(tipo_ordem text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE prefixo text; ano text := to_char(now(), 'YYYY'); padrao text; n integer;
BEGIN
  prefixo := CASE tipo_ordem WHEN 'soldagem' THEN 'OSL' WHEN 'perfiladeira' THEN 'OPE' WHEN 'separacao' THEN 'OSE'
    WHEN 'qualidade' THEN 'OQU' WHEN 'pintura' THEN 'OPI' WHEN 'carregamento' THEN 'OCA'
    WHEN 'porta_social' THEN 'OPS' WHEN 'terceirizacao' THEN 'OTE' END;
  IF prefixo IS NULL THEN RAISE EXCEPTION 'Tipo de ordem desconhecido: %', tipo_ordem; END IF;
  padrao := '^' || prefixo || '-' || ano || '-[0-9]+$';
  SELECT COALESCE(MAX(CAST(split_part(numero_ordem,'-',3) AS integer)),0) + 1 INTO n FROM (
    SELECT numero_ordem FROM ordens_soldagem WHERE tipo_ordem='soldagem'
    UNION ALL SELECT numero_ordem FROM ordens_perfiladeira WHERE tipo_ordem='perfiladeira'
    UNION ALL SELECT numero_ordem FROM ordens_separacao WHERE tipo_ordem='separacao'
    UNION ALL SELECT numero_ordem FROM ordens_qualidade WHERE tipo_ordem='qualidade'
    UNION ALL SELECT numero_ordem FROM ordens_pintura WHERE tipo_ordem='pintura'
    UNION ALL SELECT numero_ordem FROM ordens_carregamento WHERE tipo_ordem='carregamento'
    UNION ALL SELECT numero_ordem FROM ordens_porta_social WHERE tipo_ordem='porta_social'
    UNION ALL SELECT numero_ordem FROM ordens_terceirizacao WHERE tipo_ordem='terceirizacao'
  ) t WHERE numero_ordem ~ padrao;
  RETURN prefixo || '-' || ano || '-' || lpad(n::text, 4, '0');
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.gerar_numero_ordem(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.concluir_ordem_administrativa(uuid, text, integer) FROM PUBLIC, anon;

ALTER POLICY "Upload autenticado fotos-carregamento" ON storage.objects TO authenticated WITH CHECK (bucket_id = 'fotos-carregamento' AND public.is_staff());
ALTER POLICY "Service role can update distribution control" ON public.whatsapp_distribuicao_controle TO service_role;