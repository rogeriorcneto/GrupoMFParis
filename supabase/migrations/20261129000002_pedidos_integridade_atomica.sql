-- Integridade transacional de pedidos e itens.
-- Objetivo: impedir criar/enviar/aprovar pedido sem itens e garantir que
-- total_valor seja sempre a soma de preco × quantidade dos itens.

CREATE OR REPLACE FUNCTION public.insert_pedido_atomico_v2(
  p_numero TEXT,
  p_cliente_id BIGINT,
  p_vendedor_id BIGINT,
  p_observacoes TEXT,
  p_status TEXT,
  p_total_valor NUMERIC,
  p_data_criacao TIMESTAMPTZ,
  p_data_envio TIMESTAMPTZ,
  p_itens JSONB,
  p_tipo TEXT DEFAULT 'venda',
  p_forma_pagamento TEXT DEFAULT 'À vista',
  p_tipo_frete TEXT DEFAULT NULL,
  p_endereco_diferente BOOLEAN DEFAULT FALSE,
  p_endereco_entrega_rua TEXT DEFAULT NULL,
  p_endereco_entrega_numero TEXT DEFAULT NULL,
  p_endereco_entrega_bairro TEXT DEFAULT NULL,
  p_endereco_entrega_cidade TEXT DEFAULT NULL,
  p_endereco_entrega_estado TEXT DEFAULT NULL,
  p_endereco_entrega_cep TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pedido pedidos%ROWTYPE;
  v_item JSONB;
  v_soma NUMERIC := 0;
  v_qtd NUMERIC;
  v_preco NUMERIC;
BEGIN
  IF p_itens IS NULL OR jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
    RAISE EXCEPTION 'Pedido não pode ser criado sem itens';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
  LOOP
    IF NULLIF(v_item->>'produto_id', '') IS NULL THEN
      RAISE EXCEPTION 'Item do pedido sem produto';
    END IF;
    v_qtd := NULLIF(v_item->>'quantidade', '')::NUMERIC;
    v_preco := NULLIF(v_item->>'preco', '')::NUMERIC;
    IF v_qtd IS NULL OR v_qtd <= 0 THEN
      RAISE EXCEPTION 'Item % tem quantidade inválida', COALESCE(v_item->>'nome_produto', '');
    END IF;
    IF v_preco IS NULL OR v_preco < 0 THEN
      RAISE EXCEPTION 'Item % tem preço inválido', COALESCE(v_item->>'nome_produto', '');
    END IF;
    v_soma := v_soma + (v_preco * v_qtd);
  END LOOP;

  IF ROUND(v_soma, 2) <> ROUND(COALESCE(p_total_valor, 0), 2) THEN
    RAISE EXCEPTION 'Total do pedido (%) difere da soma dos itens (%)', ROUND(COALESCE(p_total_valor, 0), 2), ROUND(v_soma, 2);
  END IF;

  INSERT INTO pedidos (
    numero, cliente_id, vendedor_id, observacoes, status, total_valor,
    data_criacao, data_envio, tipo, forma_pagamento, tipo_frete,
    endereco_diferente, endereco_entrega_rua, endereco_entrega_numero,
    endereco_entrega_bairro, endereco_entrega_cidade, endereco_entrega_estado,
    endereco_entrega_cep
  ) VALUES (
    p_numero, p_cliente_id, p_vendedor_id, p_observacoes, p_status, ROUND(v_soma, 2),
    COALESCE(p_data_criacao, NOW()), p_data_envio, COALESCE(p_tipo, 'venda'),
    COALESCE(p_forma_pagamento, 'À vista'), p_tipo_frete,
    COALESCE(p_endereco_diferente, FALSE), p_endereco_entrega_rua, p_endereco_entrega_numero,
    p_endereco_entrega_bairro, p_endereco_entrega_cidade, p_endereco_entrega_estado,
    p_endereco_entrega_cep
  ) RETURNING * INTO v_pedido;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
  LOOP
    INSERT INTO itens_pedido (pedido_id, produto_id, nome_produto, sku, unidade, preco, quantidade)
    VALUES (
      v_pedido.id,
      (v_item->>'produto_id')::BIGINT,
      v_item->>'nome_produto',
      COALESCE(v_item->>'sku', ''),
      COALESCE(v_item->>'unidade', 'kg'),
      (v_item->>'preco')::NUMERIC,
      (v_item->>'quantidade')::NUMERIC
    );
  END LOOP;

  RETURN to_jsonb(v_pedido);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_pedido_itens_atomico_v2(
  p_pedido_id BIGINT,
  p_campos JSONB,
  p_itens JSONB,
  p_reenviar BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pedido pedidos%ROWTYPE;
  v_item JSONB;
  v_soma NUMERIC := 0;
  v_qtd NUMERIC;
  v_preco NUMERIC;
  v_count INTEGER := 0;
  v_itens_json JSONB;
  v_result JSONB;
BEGIN
  SELECT * INTO v_pedido FROM pedidos WHERE id = p_pedido_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido não encontrado';
  END IF;
  IF v_pedido.omie_codigo IS NOT NULL THEN
    RAISE EXCEPTION 'Pedido já integrado ao Omie não pode ter itens substituídos';
  END IF;

  IF p_itens IS NOT NULL THEN
    IF jsonb_typeof(p_itens) <> 'array' OR jsonb_array_length(p_itens) = 0 THEN
      RAISE EXCEPTION 'Pedido não pode ser salvo sem itens';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
    LOOP
      IF NULLIF(v_item->>'produto_id', '') IS NULL THEN
        RAISE EXCEPTION 'Item do pedido sem produto';
      END IF;
      v_qtd := NULLIF(v_item->>'quantidade', '')::NUMERIC;
      v_preco := NULLIF(v_item->>'preco', '')::NUMERIC;
      IF v_qtd IS NULL OR v_qtd <= 0 THEN
        RAISE EXCEPTION 'Item % tem quantidade inválida', COALESCE(v_item->>'nome_produto', '');
      END IF;
      IF v_preco IS NULL OR v_preco < 0 THEN
        RAISE EXCEPTION 'Item % tem preço inválido', COALESCE(v_item->>'nome_produto', '');
      END IF;
      v_soma := v_soma + (v_preco * v_qtd);
    END LOOP;

    DELETE FROM itens_pedido WHERE pedido_id = p_pedido_id;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_itens)
    LOOP
      INSERT INTO itens_pedido (pedido_id, produto_id, nome_produto, sku, unidade, preco, quantidade)
      VALUES (
        p_pedido_id,
        (v_item->>'produto_id')::BIGINT,
        v_item->>'nome_produto',
        COALESCE(v_item->>'sku', ''),
        COALESCE(v_item->>'unidade', 'kg'),
        (v_item->>'preco')::NUMERIC,
        (v_item->>'quantidade')::NUMERIC
      );
    END LOOP;
  ELSE
    SELECT COUNT(*), COALESCE(SUM(preco * quantidade), 0)
      INTO v_count, v_soma
      FROM itens_pedido
     WHERE pedido_id = p_pedido_id;
    IF v_count = 0 THEN
      RAISE EXCEPTION 'Pedido sem itens não pode ser editado/reenviado sem informar os itens';
    END IF;
  END IF;

  UPDATE pedidos
     SET observacoes = CASE WHEN p_campos ? 'observacoes' THEN p_campos->>'observacoes' ELSE observacoes END,
         forma_pagamento = CASE WHEN p_campos ? 'forma_pagamento' THEN p_campos->>'forma_pagamento' ELSE forma_pagamento END,
         tipo_frete = CASE WHEN p_campos ? 'tipo_frete' THEN p_campos->>'tipo_frete' ELSE tipo_frete END,
         total_valor = ROUND(v_soma, 2),
         status = CASE WHEN COALESCE(p_reenviar, FALSE) THEN 'enviado' ELSE status END,
         motivo_recusa = CASE WHEN COALESCE(p_reenviar, FALSE) THEN NULL ELSE motivo_recusa END,
         data_envio = CASE WHEN COALESCE(p_reenviar, FALSE) THEN NOW() ELSE data_envio END
   WHERE id = p_pedido_id
   RETURNING * INTO v_pedido;

  SELECT COALESCE(jsonb_agg(to_jsonb(i)), '[]'::jsonb)
    INTO v_itens_json
    FROM (SELECT * FROM itens_pedido WHERE pedido_id = p_pedido_id ORDER BY id) i;

  v_result := jsonb_build_object('pedido', to_jsonb(v_pedido), 'itens', v_itens_json);
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.pedido_integridade_erro(p_pedido_id BIGINT, p_total_valor NUMERIC)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_soma NUMERIC;
BEGIN
  SELECT COUNT(*), COALESCE(SUM(preco * quantidade), 0)
    INTO v_count, v_soma
    FROM itens_pedido
   WHERE pedido_id = p_pedido_id;

  IF v_count = 0 THEN
    RETURN 'pedido sem itens';
  END IF;
  IF ROUND(v_soma, 2) <> ROUND(COALESCE(p_total_valor, 0), 2) THEN
    RETURN format('total do pedido (%s) difere da soma dos itens (%s)', ROUND(COALESCE(p_total_valor, 0), 2), ROUND(v_soma, 2));
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.validar_pedido_integridade_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_pedido_id BIGINT;
  v_status TEXT;
  v_total NUMERIC;
  v_erro TEXT;
BEGIN
  IF TG_TABLE_NAME = 'pedidos' THEN
    IF NEW.status NOT IN ('enviado', 'confirmado') THEN
      RETURN NEW;
    END IF;
    v_erro := public.pedido_integridade_erro(NEW.id, NEW.total_valor);
    IF v_erro IS NOT NULL THEN
      RAISE EXCEPTION 'Integridade do pedido % violada: %', NEW.numero, v_erro;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_pedido_id := OLD.pedido_id;
  ELSE
    v_pedido_id := NEW.pedido_id;
  END IF
;

  SELECT status, total_valor INTO v_status, v_total FROM pedidos WHERE id = v_pedido_id;
  IF v_status IN ('enviado', 'confirmado') THEN
    v_erro := public.pedido_integridade_erro(v_pedido_id, v_total);
    IF v_erro IS NOT NULL THEN
      RAISE EXCEPTION 'Integridade do pedido % violada: %', v_pedido_id, v_erro;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_pedidos_integridade ON public.pedidos;
CREATE CONSTRAINT TRIGGER trg_pedidos_integridade
AFTER INSERT OR UPDATE ON public.pedidos
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.validar_pedido_integridade_trigger();

DROP TRIGGER IF EXISTS trg_itens_pedido_integridade ON public.itens_pedido;
CREATE CONSTRAINT TRIGGER trg_itens_pedido_integridade
AFTER INSERT OR UPDATE OR DELETE ON public.itens_pedido
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.validar_pedido_integridade_trigger();

GRANT EXECUTE ON FUNCTION public.insert_pedido_atomico_v2(TEXT, BIGINT, BIGINT, TEXT, TEXT, NUMERIC, TIMESTAMPTZ, TIMESTAMPTZ, JSONB, TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_pedido_itens_atomico_v2(BIGINT, JSONB, JSONB, BOOLEAN) TO anon, authenticated, service_role;

SELECT pg_notify('pgrst', 'reload schema');
