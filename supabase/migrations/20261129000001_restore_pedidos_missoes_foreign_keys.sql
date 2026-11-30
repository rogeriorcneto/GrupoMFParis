-- Restaura FKs essenciais perdidas na reconstrução do banco de 27/11/2026.
-- Constraints NOT VALID não revalidam linhas históricas órfãs, mas passam a valer
-- para INSERT/UPDATE novos e permitem que o PostgREST reconheça os relacionamentos.

-- pedidos → cadastros base
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pedidos_cliente_id_fkey') THEN
    ALTER TABLE public.pedidos
      ADD CONSTRAINT pedidos_cliente_id_fkey
      FOREIGN KEY (cliente_id) REFERENCES public.clientes(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pedidos_vendedor_id_fkey') THEN
    ALTER TABLE public.pedidos
      ADD CONSTRAINT pedidos_vendedor_id_fkey
      FOREIGN KEY (vendedor_id) REFERENCES public.vendedores(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pedidos_aprovado_por_fkey') THEN
    ALTER TABLE public.pedidos
      ADD CONSTRAINT pedidos_aprovado_por_fkey
      FOREIGN KEY (aprovado_por) REFERENCES public.vendedores(id);
  END IF;
END $$;

-- itens_pedido → pedido/produto. produto_id possui 1 órfão histórico; por isso NOT VALID.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'itens_pedido_pedido_id_fkey') THEN
    ALTER TABLE public.itens_pedido
      ADD CONSTRAINT itens_pedido_pedido_id_fkey
      FOREIGN KEY (pedido_id) REFERENCES public.pedidos(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'itens_pedido_produto_id_fkey') THEN
    ALTER TABLE public.itens_pedido
      ADD CONSTRAINT itens_pedido_produto_id_fkey
      FOREIGN KEY (produto_id) REFERENCES public.produtos(id) NOT VALID;
  END IF;
END $$;

-- propostas → cliente
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'propostas_cliente_id_fkey') THEN
    ALTER TABLE public.propostas
      ADD CONSTRAINT propostas_cliente_id_fkey
      FOREIGN KEY (cliente_id) REFERENCES public.clientes(id);
  END IF;
END $$;

-- tarefas/missões. tarefas.missao_id possui 3 órfãos históricos; por isso NOT VALID.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarefas_cliente_id_fkey') THEN
    ALTER TABLE public.tarefas
      ADD CONSTRAINT tarefas_cliente_id_fkey
      FOREIGN KEY (cliente_id) REFERENCES public.clientes(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarefas_vendedor_id_fkey') THEN
    ALTER TABLE public.tarefas
      ADD CONSTRAINT tarefas_vendedor_id_fkey
      FOREIGN KEY (vendedor_id) REFERENCES public.vendedores(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarefas_missao_id_fkey') THEN
    ALTER TABLE public.tarefas
      ADD CONSTRAINT tarefas_missao_id_fkey
      FOREIGN KEY (missao_id) REFERENCES public.missoes(id) NOT VALID;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'missoes_vendedor_id_fkey') THEN
    ALTER TABLE public.missoes
      ADD CONSTRAINT missoes_vendedor_id_fkey
      FOREIGN KEY (vendedor_id) REFERENCES public.vendedores(id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_itens_pedido_pedido_id ON public.itens_pedido (pedido_id);
CREATE INDEX IF NOT EXISTS idx_itens_pedido_produto_id ON public.itens_pedido (produto_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente_id ON public.pedidos (cliente_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_vendedor_id ON public.pedidos (vendedor_id);
CREATE INDEX IF NOT EXISTS idx_tarefas_missao_id ON public.tarefas (missao_id);

-- Recarrega o schema cache do PostgREST em projetos Supabase.
SELECT pg_notify('pgrst', 'reload schema');
