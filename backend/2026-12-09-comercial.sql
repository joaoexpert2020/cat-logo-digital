begin;

-- Extensão apenas do catálogo. Nenhuma tabela do ERP/MariaDB é acessada aqui.
alter table public.produtos add column if not exists origem text not null default 'erp';
alter table public.produtos add column if not exists sku text;
create unique index if not exists produtos_sku_manual_unico on public.produtos (empresa_id, lower(sku)) where origem = 'manual' and sku is not null;
update public.produtos set origem = 'erp' where origem is null;
alter table public.produtos drop constraint if exists produtos_origem_check;
alter table public.produtos add constraint produtos_origem_check check (origem in ('erp', 'manual'));

create table if not exists public.cupons (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  codigo text not null,
  tipo text not null check (tipo in ('fixo', 'percentual')),
  valor_centavos integer not null default 0 check (valor_centavos >= 0),
  percentual numeric(5,2) not null default 0 check (percentual >= 0 and percentual <= 100),
  validade_inicio timestamptz not null default now(),
  validade_fim timestamptz,
  minimo_centavos integer not null default 0 check (minimo_centavos >= 0),
  limite_usos integer check (limite_usos is null or limite_usos > 0),
  acumular_promocoes boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (empresa_id, codigo),
  check ((tipo = 'fixo' and valor_centavos > 0 and percentual = 0) or (tipo = 'percentual' and percentual > 0 and valor_centavos = 0)),
  check (validade_fim is null or validade_fim > validade_inicio)
);
grant select, insert, update, delete on public.cupons to authenticated;
grant all on public.cupons to service_role;
alter table public.cupons enable row level security;

create table if not exists public.configuracoes_entrega (
  empresa_id uuid primary key references public.empresas(id) on delete cascade,
  modalidade text not null default 'fixa' check (modalidade in ('fixa', 'bairro')),
  taxa_fixa_centavos integer not null default 0 check (taxa_fixa_centavos >= 0),
  retirada_ativa boolean not null default true,
  frete_gratis_ativo boolean not null default false,
  frete_gratis_minimo_centavos integer check (frete_gratis_minimo_centavos is null or frete_gratis_minimo_centavos >= 0),
  atualizado_em timestamptz not null default now(),
  check (not frete_gratis_ativo or frete_gratis_minimo_centavos is not null)
);
grant select, insert, update, delete on public.configuracoes_entrega to authenticated;
grant all on public.configuracoes_entrega to service_role;
alter table public.configuracoes_entrega enable row level security;

create table if not exists public.taxas_bairro (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  bairro text not null check (char_length(btrim(bairro)) between 2 and 100),
  taxa_centavos integer not null check (taxa_centavos >= 0),
  ativo boolean not null default true,
  unique (empresa_id, bairro)
);
create unique index if not exists taxas_bairro_nome_unico on public.taxas_bairro (empresa_id, lower(btrim(bairro)));
grant select, insert, update, delete on public.taxas_bairro to authenticated;
grant all on public.taxas_bairro to service_role;
alter table public.taxas_bairro enable row level security;

create table if not exists public.promocoes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 2 and 120),
  escopo text not null check (escopo in ('produto', 'categoria')),
  produto_id uuid references public.produtos(id) on delete cascade,
  categoria text,
  tipo text not null check (tipo in ('fixo', 'percentual')),
  valor_centavos integer not null default 0 check (valor_centavos >= 0),
  percentual numeric(5,2) not null default 0 check (percentual >= 0 and percentual <= 100),
  vigencia_inicio timestamptz not null default now(),
  vigencia_fim timestamptz,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  check ((escopo = 'produto' and produto_id is not null and categoria is null) or (escopo = 'categoria' and produto_id is null and char_length(btrim(categoria)) > 0)),
  check ((tipo = 'fixo' and valor_centavos > 0 and percentual = 0) or (tipo = 'percentual' and percentual > 0 and valor_centavos = 0)),
  check (vigencia_fim is null or vigencia_fim > vigencia_inicio)
);
create index if not exists promocoes_produto_idx on public.promocoes (empresa_id, produto_id);
grant select, insert, update, delete on public.promocoes to authenticated;
grant all on public.promocoes to service_role;
alter table public.promocoes enable row level security;

alter table public.pedidos add column if not exists cupom_id uuid references public.cupons(id) on delete set null;
alter table public.pedidos add column if not exists cupom_codigo text;
alter table public.pedidos add column if not exists modalidade text not null default 'entrega';
alter table public.pedidos add column if not exists bairro text;
alter table public.pedidos add column if not exists subtotal_centavos integer;
alter table public.pedidos add column if not exists desconto_promocoes_centavos integer not null default 0;
alter table public.pedidos add column if not exists desconto_cupom_centavos integer not null default 0;
alter table public.pedidos add column if not exists taxa_entrega_centavos integer not null default 0;
alter table public.pedido_itens add column if not exists preco_original_centavos integer;
alter table public.pedido_itens add column if not exists promocao_id uuid references public.promocoes(id) on delete set null;

create or replace function public.eh_admin_empresa(p_empresa uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.membros
    where empresa_id = p_empresa and usuario_id = auth.uid() and papel = 'admin'
  )
$$;
revoke all on function public.eh_admin_empresa(uuid) from public, anon;
grant execute on function public.eh_admin_empresa(uuid) to authenticated, service_role;

-- Políticas idempotentes e isoladas por empresa.
do $$ declare r record; begin
  for r in select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('cupons', 'configuracoes_entrega', 'taxas_bairro', 'promocoes') loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

create policy cupons_admin_all on public.cupons for all to authenticated
  using (public.eh_admin_empresa(empresa_id)) with check (public.eh_admin_empresa(empresa_id));
create policy entrega_admin_all on public.configuracoes_entrega for all to authenticated
  using (public.eh_admin_empresa(empresa_id)) with check (public.eh_admin_empresa(empresa_id));
create policy bairros_admin_all on public.taxas_bairro for all to authenticated
  using (public.eh_admin_empresa(empresa_id)) with check (public.eh_admin_empresa(empresa_id));
create policy promocoes_admin_all on public.promocoes for all to authenticated
  using (public.eh_admin_empresa(empresa_id)) with check (public.eh_admin_empresa(empresa_id));

-- Uma promoção de outra empresa nunca pode apontar para um produto desta empresa.
create or replace function public.validar_promocao_empresa()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.produto_id is not null and not exists (
    select 1 from public.produtos p where p.id = new.produto_id and p.empresa_id = new.empresa_id
  ) then raise exception 'Produto não pertence à empresa'; end if;
  new.nome := btrim(new.nome);
  if new.categoria is not null then new.categoria := btrim(new.categoria); end if;
  return new;
end $$;
drop trigger if exists promocoes_validar_empresa on public.promocoes;
create trigger promocoes_validar_empresa before insert or update on public.promocoes
for each row execute function public.validar_promocao_empresa();

create or replace function public.normalizar_cupom()
returns trigger language plpgsql set search_path = public as $$
begin
  new.codigo := upper(btrim(new.codigo));
  if new.codigo !~ '^[A-Z0-9_-]{3,32}$' then raise exception 'Código de cupom inválido'; end if;
  return new;
end $$;
drop trigger if exists cupons_normalizar on public.cupons;
create trigger cupons_normalizar before insert or update on public.cupons
for each row execute function public.normalizar_cupom();

-- Bloqueia CRUD manual sobre dados sincronizados. O integrador service_role e SQL administrativo não usam auth.uid().
create or replace function public.proteger_produto_erp()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and old.origem = 'erp' then
    if tg_op = 'DELETE' then raise exception 'Produtos ERP não podem ser excluídos pelo painel'; end if;
    if new.origem is distinct from old.origem or new.codigo_erp is distinct from old.codigo_erp
      or new.descricao is distinct from old.descricao or new.categoria is distinct from old.categoria
      or new.preco_centavos is distinct from old.preco_centavos or new.estoque is distinct from old.estoque
      or new.ativo_erp is distinct from old.ativo_erp then
      raise exception 'Campos sincronizados pelo ERP não podem ser editados pelo painel';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists produtos_proteger_erp on public.produtos;
create trigger produtos_proteger_erp before update or delete on public.produtos
for each row execute function public.proteger_produto_erp();

drop policy if exists produtos_manual_insert on public.produtos;
create policy produtos_manual_insert on public.produtos for insert to authenticated
  with check (origem = 'manual' and public.eh_admin_empresa(empresa_id));
drop policy if exists produtos_manual_update on public.produtos;
create policy produtos_manual_update on public.produtos for update to authenticated
  using (origem = 'manual' and public.eh_admin_empresa(empresa_id))
  with check (origem = 'manual' and public.eh_admin_empresa(empresa_id));
drop policy if exists produtos_manual_delete on public.produtos;
create policy produtos_manual_delete on public.produtos for delete to authenticated
  using (origem = 'manual' and public.eh_admin_empresa(empresa_id));

-- Melhor preço vigente por produto, sem expor promoções futuras ou inativas.
create or replace function public.precos_catalogo(p_empresa uuid)
returns table (produto_id uuid, promocao_id uuid, preco_promocional_centavos integer)
language sql stable security definer set search_path = public as $$
  select p.id, oferta.id, p.preco_centavos - coalesce(oferta.desconto, 0)
  from public.produtos p
  join public.empresas e on e.id = p.empresa_id and e.ativo = true
  left join lateral (
    select pr.id,
      least(p.preco_centavos, case when pr.tipo = 'fixo' then pr.valor_centavos
        else round(p.preco_centavos * pr.percentual / 100)::integer end) as desconto
    from public.promocoes pr
    where pr.empresa_id = p.empresa_id and pr.ativo = true
      and pr.vigencia_inicio <= now() and (pr.vigencia_fim is null or pr.vigencia_fim > now())
      and ((pr.escopo = 'produto' and pr.produto_id = p.id)
        or (pr.escopo = 'categoria' and lower(pr.categoria) = lower(coalesce(p.categoria_comercial, p.categoria, 'Outros'))))
    order by desconto desc, pr.id limit 1
  ) oferta on true
  where p.empresa_id = p_empresa and p.ativo = true and p.ativo_erp = true;
$$;
revoke all on function public.precos_catalogo(uuid) from public;
grant execute on function public.precos_catalogo(uuid) to anon, authenticated, service_role;

create or replace function public.opcoes_entrega(p_empresa uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_config public.configuracoes_entrega%rowtype; v_bairros jsonb;
begin
  if not exists (select 1 from public.empresas where id = p_empresa and ativo = true) then raise exception 'Loja indisponível'; end if;
  select * into v_config from public.configuracoes_entrega where empresa_id = p_empresa;
  select coalesce(jsonb_agg(jsonb_build_object('bairro', bairro, 'taxa_centavos', taxa_centavos) order by bairro), '[]'::jsonb)
    into v_bairros from public.taxas_bairro where empresa_id = p_empresa and ativo = true;
  return jsonb_build_object(
    'modalidade', coalesce(v_config.modalidade, 'fixa'), 'taxa_fixa_centavos', coalesce(v_config.taxa_fixa_centavos, 0),
    'retirada_ativa', coalesce(v_config.retirada_ativa, true),
    'frete_gratis_ativo', coalesce(v_config.frete_gratis_ativo, false),
    'frete_gratis_minimo_centavos', v_config.frete_gratis_minimo_centavos, 'bairros', v_bairros
  );
end $$;
revoke all on function public.opcoes_entrega(uuid) from public;
grant execute on function public.opcoes_entrega(uuid) to anon, authenticated, service_role;

-- Única fonte de cálculo para orçamento e pedido. Nunca confia em preço ou desconto do navegador.
create or replace function public.calcular_checkout_interno(
  p_empresa uuid, p_itens jsonb, p_cupom text, p_modalidade text, p_bairro text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_item jsonb;
  v_itens jsonb;
  v_subtotal integer;
  v_promo integer;
  v_cupom public.cupons%rowtype;
  v_cupom_id uuid;
  v_cupom_codigo text;
  v_desconto_cupom integer := 0;
  v_desconto_promo_aplicado integer := 0;
  v_desconto_cupom_aplicado integer := 0;
  v_desconto_total integer := 0;
  v_total_mercadorias integer;
  v_config public.configuracoes_entrega%rowtype;
  v_taxa integer := 0;
  v_usos integer;
begin
  if not exists (select 1 from public.empresas where id = p_empresa and ativo = true) then
    raise exception 'Loja indisponível';
  end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 or jsonb_array_length(p_itens) > 100 then
    raise exception 'Informe entre 1 e 100 itens';
  end if;
  if p_modalidade not in ('entrega', 'retirada') then raise exception 'Modalidade inválida'; end if;

  for v_item in select value from jsonb_array_elements(p_itens) loop
    if jsonb_typeof(v_item) <> 'object' or v_item->>'produto_id' is null or v_item->>'quantidade' is null then
      raise exception 'Item inválido';
    end if;
    if (v_item->>'quantidade') !~ '^[0-9]+$' or (v_item->>'quantidade')::integer < 1 or (v_item->>'quantidade')::integer > 1000 then
      raise exception 'Quantidade inválida';
    end if;
    begin perform (v_item->>'produto_id')::uuid; exception when others then raise exception 'Produto inválido'; end;
  end loop;

  with entrada as (
    select (value->>'produto_id')::uuid as produto_id, sum((value->>'quantidade')::integer)::integer as quantidade
    from jsonb_array_elements(p_itens) group by 1
  ), validados as (
    select e.quantidade, p.id, p.descricao, p.preco_centavos, p.estoque,
      coalesce(p.categoria_comercial, p.categoria, 'Outros') as categoria
    from entrada e join public.produtos p on p.id = e.produto_id
    where p.empresa_id = p_empresa and p.ativo = true and p.ativo_erp = true
  ), ofertas as (
    select v.*, o.id as promocao_id, coalesce(o.desconto, 0)::integer as desconto_unitario
    from validados v left join lateral (
      select pr.id, least(v.preco_centavos, case when pr.tipo = 'fixo' then pr.valor_centavos
        else round(v.preco_centavos * pr.percentual / 100)::integer end) as desconto
      from public.promocoes pr
      where pr.empresa_id = p_empresa and pr.ativo = true
        and pr.vigencia_inicio <= now() and (pr.vigencia_fim is null or pr.vigencia_fim > now())
        and ((pr.escopo = 'produto' and pr.produto_id = v.id)
          or (pr.escopo = 'categoria' and lower(pr.categoria) = lower(v.categoria)))
      order by desconto desc, pr.id limit 1
    ) o on true
  ), finais as (
    select id, descricao, quantidade, preco_centavos, promocao_id,
      (preco_centavos - desconto_unitario) as preco_final,
      (desconto_unitario * quantidade)::integer as desconto_total
    from ofertas
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'produto_id', id, 'descricao', descricao, 'quantidade', quantidade,
      'preco_original_centavos', preco_centavos, 'preco_centavos', preco_final,
      'promocao_id', promocao_id, 'desconto_centavos', desconto_total
    ) order by descricao), '[]'::jsonb),
    coalesce(sum(preco_centavos * quantidade), 0)::integer,
    coalesce(sum(desconto_total), 0)::integer
  into v_itens, v_subtotal, v_promo from finais;

  if (select count(*) from jsonb_array_elements(v_itens)) <> (select count(distinct (value->>'produto_id')::uuid) from jsonb_array_elements(p_itens)) then
    raise exception 'Um ou mais produtos estão indisponíveis';
  end if;
  perform 1 from (
    with entrada as (
      select (value->>'produto_id')::uuid as produto_id, sum((value->>'quantidade')::integer) as quantidade
      from jsonb_array_elements(p_itens) group by 1
    ) select 1 as encontrado from entrada e join public.produtos p on p.id = e.produto_id
      where p.empresa_id = p_empresa and (p.estoque is null or p.estoque < e.quantidade) limit 1
  ) estoque_insuficiente;
  if found then raise exception 'Estoque insuficiente para um ou mais produtos'; end if;

  if nullif(btrim(coalesce(p_cupom, '')), '') is not null then
    select * into v_cupom from public.cupons
      where empresa_id = p_empresa and codigo = upper(btrim(p_cupom)) for update;
    if not found or not v_cupom.ativo then raise exception 'Cupom inválido ou inativo'; end if;
    if v_cupom.validade_inicio > now() or (v_cupom.validade_fim is not null and v_cupom.validade_fim <= now()) then
      raise exception 'Cupom fora da validade';
    end if;
    if v_subtotal < v_cupom.minimo_centavos then raise exception 'O pedido não atinge o valor mínimo do cupom'; end if;
    if v_cupom.limite_usos is not null then
      select count(*) into v_usos from public.pedidos where cupom_id = v_cupom.id and status <> 'cancelado';
      if v_usos >= v_cupom.limite_usos then raise exception 'Limite de uso do cupom atingido'; end if;
    end if;
    v_desconto_cupom := least(v_subtotal, case when v_cupom.tipo = 'fixo' then v_cupom.valor_centavos
      else round(v_subtotal * v_cupom.percentual / 100)::integer end);
    v_cupom_id := v_cupom.id;
    v_cupom_codigo := v_cupom.codigo;
  end if;

  if v_cupom_id is not null and v_cupom.acumular_promocoes then
    v_desconto_promo_aplicado := v_promo;
    v_desconto_cupom_aplicado := least(v_desconto_cupom, v_subtotal - v_promo);
  elsif v_desconto_cupom > v_promo then
    v_desconto_cupom_aplicado := v_desconto_cupom;
  else
    v_desconto_promo_aplicado := v_promo;
    v_cupom_id := null;
    v_cupom_codigo := null;
  end if;
  v_desconto_total := v_desconto_promo_aplicado + v_desconto_cupom_aplicado;
  v_total_mercadorias := v_subtotal - v_desconto_total;

  select * into v_config from public.configuracoes_entrega where empresa_id = p_empresa;
  if p_modalidade = 'retirada' then
    if found and not v_config.retirada_ativa then raise exception 'Retirada não disponível'; end if;
    v_taxa := 0;
  elsif v_config.modalidade = 'bairro' then
    select taxa_centavos into v_taxa from public.taxas_bairro
      where empresa_id = p_empresa and ativo = true and lower(btrim(bairro)) = lower(btrim(coalesce(p_bairro, '')));
    if not found then raise exception 'Bairro sem taxa de entrega configurada'; end if;
  else
    v_taxa := coalesce(v_config.taxa_fixa_centavos, 0);
  end if;
  if p_modalidade = 'entrega' and v_config.frete_gratis_ativo
    and v_config.frete_gratis_minimo_centavos is not null and v_total_mercadorias >= v_config.frete_gratis_minimo_centavos then
    v_taxa := 0;
  end if;

  return jsonb_build_object(
    'itens', v_itens, 'subtotal_centavos', v_subtotal,
    'desconto_promocoes_centavos', v_desconto_promo_aplicado,
    'desconto_cupom_centavos', v_desconto_cupom_aplicado,
    'desconto_total_centavos', v_desconto_total,
    'total_mercadorias_centavos', v_total_mercadorias,
    'taxa_entrega_centavos', v_taxa, 'total_centavos', v_total_mercadorias + v_taxa,
    'cupom_id', v_cupom_id, 'cupom_codigo', v_cupom_codigo,
    'modalidade', p_modalidade, 'bairro', nullif(btrim(coalesce(p_bairro, '')), '')
  );
end $$;
revoke all on function public.calcular_checkout_interno(uuid, jsonb, text, text, text) from public, anon, authenticated;
grant execute on function public.calcular_checkout_interno(uuid, jsonb, text, text, text) to service_role;

create or replace function public.calcular_checkout(
  p_empresa uuid, p_itens jsonb, p_cupom text default '', p_modalidade text default 'entrega', p_bairro text default ''
) returns jsonb language sql security definer set search_path = public as $$
  select public.calcular_checkout_interno(p_empresa, p_itens, p_cupom, p_modalidade, p_bairro)
$$;
revoke all on function public.calcular_checkout(uuid, jsonb, text, text, text) from public;
grant execute on function public.calcular_checkout(uuid, jsonb, text, text, text) to anon, authenticated, service_role;

create or replace function public.pedido_publico_v2(
  p_empresa uuid, p_chave text, p_telefone text, p_nome text, p_endereco text,
  p_pagamento text, p_itens jsonb, p_cupom text default '', p_modalidade text default 'entrega', p_bairro text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_result jsonb; v_pedido uuid; v_existente public.pedidos%rowtype;
begin
  if char_length(coalesce(p_chave, '')) < 16 or char_length(p_chave) > 100 then raise exception 'Chave do pedido inválida'; end if;
  if char_length(btrim(coalesce(p_nome, ''))) < 2 or char_length(p_nome) > 120 then raise exception 'Nome inválido'; end if;
  if char_length(btrim(coalesce(p_telefone, ''))) < 8 or char_length(p_telefone) > 25 then raise exception 'Telefone inválido'; end if;
  if p_pagamento not in ('pix', 'dinheiro', 'cartao') then raise exception 'Pagamento inválido'; end if;
  if p_modalidade = 'entrega' and (char_length(btrim(coalesce(p_endereco, ''))) < 5 or char_length(p_endereco) > 300) then
    raise exception 'Endereço inválido';
  end if;

  select * into v_existente from public.pedidos where empresa_id = p_empresa and chave_idempotencia = p_chave;
  if found then return jsonb_build_object('id', v_existente.id, 'total_centavos', v_existente.total_centavos, 'idempotente', true); end if;

  v_result := public.calcular_checkout_interno(p_empresa, p_itens, p_cupom, p_modalidade, p_bairro);
  insert into public.pedidos (
    empresa_id, chave_idempotencia, nome_cliente, telefone, endereco, pagamento, status,
    total_centavos, cupom_id, cupom_codigo, modalidade, bairro, subtotal_centavos,
    desconto_promocoes_centavos, desconto_cupom_centavos, taxa_entrega_centavos
  ) values (
    p_empresa, p_chave, btrim(p_nome), btrim(p_telefone),
    case when p_modalidade = 'retirada' then 'Retirada no balcão' else btrim(p_endereco) end,
    p_pagamento, 'novo', (v_result->>'total_centavos')::integer,
    nullif(v_result->>'cupom_id', '')::uuid, v_result->>'cupom_codigo', p_modalidade,
    nullif(btrim(coalesce(p_bairro, '')), ''), (v_result->>'subtotal_centavos')::integer,
    (v_result->>'desconto_promocoes_centavos')::integer,
    (v_result->>'desconto_cupom_centavos')::integer, (v_result->>'taxa_entrega_centavos')::integer
  ) returning id into v_pedido;

  insert into public.pedido_itens (pedido_id, produto_id, descricao, quantidade, preco_centavos, preco_original_centavos, promocao_id)
  select v_pedido, (item->>'produto_id')::uuid, item->>'descricao', (item->>'quantidade')::integer,
    (item->>'preco_centavos')::integer, (item->>'preco_original_centavos')::integer,
    nullif(item->>'promocao_id', '')::uuid
  from jsonb_array_elements(v_result->'itens') item;
  return v_result || jsonb_build_object('id', v_pedido, 'idempotente', false);
end $$;
revoke all on function public.pedido_publico_v2(uuid, text, text, text, text, text, jsonb, text, text, text) from public;
grant execute on function public.pedido_publico_v2(uuid, text, text, text, text, text, jsonb, text, text, text) to anon, authenticated, service_role;

-- Mantém clientes antigos funcionando, agora sem permitir contorno de taxas e promoções.
create or replace function public.pedido_publico(
  p_empresa uuid, p_chave text, p_telefone text, p_nome text, p_endereco text, p_pagamento text, p_itens jsonb
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_result jsonb;
begin
  v_result := public.pedido_publico_v2(p_empresa, p_chave, p_telefone, p_nome, p_endereco, p_pagamento, p_itens, '', 'entrega', '');
  return (v_result->>'id')::uuid;
end $$;
revoke all on function public.pedido_publico(uuid, text, text, text, text, text, jsonb) from public;
grant execute on function public.pedido_publico(uuid, text, text, text, text, text, jsonb) to anon, authenticated, service_role;

commit;
