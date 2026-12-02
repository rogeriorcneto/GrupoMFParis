-- Travas aprovadas: card único também em Leads e amostra pendente não sai da coluna.
CREATE OR REPLACE FUNCTION public.proteger_ciclos_funil()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  origem public.clientes;
  principal public.clientes;
  gerente BOOLEAN;
  conflito INTEGER;
  mudanca_arquivo BOOLEAN;
  etapas_conflito TEXT[];
  desfecho_amostra BOOLEAN;
  amostra_pendente BOOLEAN;
BEGIN
  -- Serializa criação de ciclo/regularização: impede duplo-clique e duas
  -- sessões concorrentes de gerar cards ou números de ciclo repetidos.
  PERFORM pg_advisory_xact_lock(20261101, 1);
  gerente := COALESCE(auth.role() = 'service_role', FALSE) OR public.is_gerente();
  mudanca_arquivo := TG_OP = 'UPDATE' AND NEW.arquivado_duplicata IS DISTINCT FROM OLD.arquivado_duplicata;

  IF TG_OP = 'INSERT' THEN
    IF NEW.arquivado_duplicata OR NEW.card_principal_id IS NOT NULL OR NEW.regularizacao_historico <> '[]'::jsonb THEN
      RAISE EXCEPTION 'Arquivamento só é permitido sobre um card existente';
    END IF;
    IF NEW.novo_ciclo AND NEW.origem_ciclo_id IS NULL THEN
      RAISE EXCEPTION 'Novo ciclo exige referência ao card de origem';
    END IF;
    IF NEW.origem_ciclo_id IS NOT NULL THEN
      SELECT * INTO origem FROM public.clientes WHERE id = NEW.origem_ciclo_id;
      -- Correção 4: amostra é trilha paralela e pode nascer de um card comercial
      -- ativo. Novo ciclo comercial a partir de Proposta/Negociação continua proibido.
      IF NOT FOUND OR origem.arquivado_duplicata OR (origem.etapa IN ('proposta', 'negociacao') AND NEW.etapa <> 'amostra') THEN
        RAISE EXCEPTION 'Origem inválida ou ainda possui ciclo comercial ativo';
      END IF;
      NEW.empresa_funil_id := COALESCE(origem.empresa_funil_id, origem.id);
      NEW.vendedor_id := origem.vendedor_id;
      NEW.novo_ciclo := TRUE;
      SELECT COALESCE(MAX(COALESCE(c.ciclo_numero, 1)), 1) + 1 INTO NEW.ciclo_numero
        FROM public.clientes c WHERE public.funil_mesma_empresa(c, origem);
    ELSE
      NEW.empresa_funil_id := NEW.id;
      NEW.ciclo_numero := COALESCE(NEW.ciclo_numero, 1);
    END IF;
  ELSE
    IF NEW.origem_ciclo_id IS DISTINCT FROM OLD.origem_ciclo_id THEN
      RAISE EXCEPTION 'A origem do ciclo não pode ser alterada';
    END IF;
    IF NEW.empresa_funil_id IS DISTINCT FROM OLD.empresa_funil_id THEN
      RAISE EXCEPTION 'A identidade do ciclo não pode ser alterada';
    END IF;
    IF NEW.regularizacao_historico IS DISTINCT FROM OLD.regularizacao_historico THEN
      RAISE EXCEPTION 'O histórico de regularização é controlado pelo banco';
    END IF;
    IF NEW.motivo_arquivamento IS DISTINCT FROM OLD.motivo_arquivamento AND NOT mudanca_arquivo THEN
      RAISE EXCEPTION 'O motivo de arquivamento só muda durante a regularização';
    END IF;
    IF NEW.card_principal_id IS DISTINCT FROM OLD.card_principal_id AND NOT mudanca_arquivo THEN
      RAISE EXCEPTION 'A referência principal só muda durante a regularização';
    END IF;
    IF OLD.arquivado_duplicata AND NOT mudanca_arquivo AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'Restaure o card arquivado antes de alterá-lo';
    END IF;
    IF OLD.etapa = 'negociacao' AND NEW.etapa = 'proposta' THEN
      RAISE EXCEPTION 'Negociação não pode voltar para Proposta';
    END IF;
    IF NEW.etapa = 'amostra' AND OLD.etapa <> 'amostra' THEN
      IF OLD.etapa NOT IN ('prospecção', 'proposta', 'amostra_perdida') THEN
        RAISE EXCEPTION 'Amostra só pode partir de Prospecção ou Proposta';
      END IF;
      IF OLD.etapa = 'amostra_perdida' THEN
        IF COALESCE(OLD.tentativa_amostra, 0) >= 2 THEN RAISE EXCEPTION 'Limite de tentativas de amostra atingido'; END IF;
        NEW.tentativa_amostra := GREATEST(COALESCE(NEW.tentativa_amostra, 0), COALESCE(OLD.tentativa_amostra, 0) + 1);
      END IF;
    END IF;
  END IF;

  IF mudanca_arquivo THEN
    IF NOT gerente THEN RAISE EXCEPTION 'Somente gerente pode arquivar ou restaurar duplicatas'; END IF;
    IF NEW.etapa IS DISTINCT FROM OLD.etapa OR NEW.ciclo_numero IS DISTINCT FROM OLD.ciclo_numero OR NEW.vendedor_id IS DISTINCT FROM OLD.vendedor_id THEN
      RAISE EXCEPTION 'Regularização não altera etapa, ciclo ou vendedor';
    END IF;
    IF NEW.arquivado_duplicata THEN
      IF length(trim(COALESCE(NEW.motivo_arquivamento, ''))) < 10 THEN RAISE EXCEPTION 'Informe o motivo da regularização'; END IF;
      SELECT * INTO principal FROM public.clientes WHERE id = NEW.card_principal_id;
      IF NOT FOUND OR principal.id = NEW.id OR principal.arquivado_duplicata OR NOT COALESCE(public.funil_mesma_empresa(OLD, principal), FALSE) THEN
        RAISE EXCEPTION 'Card principal inválido ou identidade divergente';
      END IF;
      IF EXISTS (SELECT 1 FROM public.pedidos WHERE cliente_id = NEW.id AND status IS DISTINCT FROM 'cancelado') THEN
        RAISE EXCEPTION 'Card com pedido não cancelado exige revisão individual e não pode ser arquivado';
      END IF;
    ELSE
      NEW.card_principal_id := OLD.card_principal_id;
    END IF;
    NEW.regularizacao_historico := OLD.regularizacao_historico || jsonb_build_array(jsonb_build_object(
      'acao', CASE WHEN NEW.arquivado_duplicata THEN 'arquivar' ELSE 'restaurar' END,
      'data', clock_timestamp(), 'usuario', auth.uid(), 'principal_id', NEW.card_principal_id, 'motivo', NEW.motivo_arquivamento
    ));
  END IF;

  -- Trava de amostra pendente: card em Amostra com pedido operacional de
  -- bonificação (ou trilha de envio ativa) e sem resultado não sai da coluna.
  -- Desfechos legítimos continuam permitidos: resultado gravado, amostra
  -- perdida/não recebida/cancelada com motivo, ou cancelamento de envio já
  -- pendente aprovado pelo gerente.
  IF TG_OP = 'UPDATE' AND OLD.etapa = 'amostra' AND NEW.etapa IS DISTINCT FROM OLD.etapa THEN
    desfecho_amostra := NEW.resultado_amostra IS NOT NULL
      OR (NEW.etapa = 'amostra_perdida' AND length(trim(COALESCE(NEW.motivo_reprovacao, ''))) > 0)
      OR (OLD.status_amostra = 'cancelamento_pendente' AND NEW.etapa IN ('prospecção', 'amostra_perdida', 'perdido'));
    amostra_pendente := OLD.resultado_amostra IS NULL AND (
      OLD.status_amostra IS NOT NULL OR OLD.data_envio_amostra IS NOT NULL OR EXISTS (
        SELECT 1 FROM public.pedidos p
        WHERE p.cliente_id = OLD.id AND p.tipo = 'bonificacao'
          AND COALESCE(p.numero, '') NOT ILIKE 'BON-%'
          AND p.status IS DISTINCT FROM 'cancelado'
      )
    );
    IF amostra_pendente AND NOT desfecho_amostra THEN
      RAISE EXCEPTION 'Amostra pendente de resultado — registre o resultado antes de mover' USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Matriz final de card único/coexistência:
  -- lead x lead é proibido; prospecção conflita com prospecção/amostra/
  -- proposta/negociação; amostra conflita com prospecção/amostra mas coexistem
  -- amostra+proposta/negociação; proposta/negociação conflitam com prospecção/
  -- proposta/negociação e coexistem com amostra e follow-up.
  etapas_conflito := ARRAY[]::TEXT[];
  IF NEW.etapa = 'lead' THEN
    etapas_conflito := ARRAY['lead'];
  ELSIF NEW.etapa = 'prospecção' THEN
    etapas_conflito := ARRAY['prospecção', 'amostra', 'proposta', 'negociacao'];
  ELSIF NEW.etapa = 'amostra' THEN
    etapas_conflito := ARRAY['prospecção', 'amostra'];
  ELSIF NEW.etapa IN ('proposta', 'negociacao') THEN
    etapas_conflito := ARRAY['prospecção', 'proposta', 'negociacao'];
  END IF;

  IF cardinality(etapas_conflito) > 0 AND NOT COALESCE(NEW.arquivado_duplicata, FALSE) AND
     (TG_OP = 'INSERT' OR mudanca_arquivo OR OLD.etapa IS DISTINCT FROM NEW.etapa) THEN
    SELECT c.id INTO conflito FROM public.clientes c
      WHERE c.id <> NEW.id AND NOT c.arquivado_duplicata AND c.etapa = ANY(etapas_conflito)
        AND COALESCE(public.funil_mesma_empresa(c, NEW), FALSE)
      ORDER BY c.id LIMIT 1;
    IF conflito IS NOT NULL THEN
      RAISE EXCEPTION 'Já existe um card aberto para este cliente (card %)', conflito USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
