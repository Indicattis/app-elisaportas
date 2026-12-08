CREATE OR REPLACE FUNCTION public.gerar_numero_ordem(tipo_ordem text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE prefixo text; ano text := to_char(now(), 'YYYY'); padrao text; n integer;
BEGIN
  prefixo := CASE $1 WHEN 'soldagem' THEN 'OSL' WHEN 'perfiladeira' THEN 'OPE' WHEN 'separacao' THEN 'OSE'
    WHEN 'qualidade' THEN 'OQU' WHEN 'pintura' THEN 'OPI' WHEN 'carregamento' THEN 'OCA'
    WHEN 'porta_social' THEN 'OPS' WHEN 'terceirizacao' THEN 'OTE' END;
  IF prefixo IS NULL THEN RAISE EXCEPTION 'Tipo de ordem desconhecido: %', $1; END IF;
  padrao := '^' || prefixo || '-' || ano || '-[0-9]+$';
  SELECT COALESCE(MAX(CAST(split_part(t.numero_ordem,'-',3) AS integer)),0) + 1 INTO n FROM (
    SELECT os.numero_ordem FROM ordens_soldagem os
    UNION ALL SELECT op.numero_ordem FROM ordens_perfiladeira op
    UNION ALL SELECT ose.numero_ordem FROM ordens_separacao ose
    UNION ALL SELECT oq.numero_ordem FROM ordens_qualidade oq
    UNION ALL SELECT opi.numero_ordem FROM ordens_pintura opi
    UNION ALL SELECT oc.numero_ordem FROM ordens_carregamento oc
    UNION ALL SELECT ops.numero_ordem FROM ordens_porta_social ops
    UNION ALL SELECT ot.numero_ordem FROM ordens_terceirizacao ot
  ) t WHERE t.numero_ordem ~ padrao;
  RETURN prefixo || '-' || ano || '-' || lpad(n::text, 4, '0');
END;
$function$;