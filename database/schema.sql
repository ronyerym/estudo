-- Controle de Estudos 2027 — instalação completa (PostgreSQL / Supabase)
-- Execute uma única vez no SQL Editor de um projeto NOVO. É seguro reexecutar.

-- ---------- Tabelas de referência (somente leitura) ----------
create table if not exists public.areas (
  id text primary key, nome text not null, ordem int not null default 0);
create table if not exists public.bancas (
  id text primary key, nome text not null, ordem int not null default 0);
insert into public.areas values ('controle','Controle',1),('ti','Tecnologia da Informação',2),('prf','Policial — PRF',3)
  on conflict (id) do nothing;
insert into public.bancas values ('cebraspe','CESPE/CEBRASPE',1),('fcc','FCC',2),('fgv','FGV',3)
  on conflict (id) do nothing;

-- ---------- Tabelas do usuário ----------
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text, criado_em timestamptz not null default now());

create table if not exists public.disciplinas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null check (btrim(nome) <> ''),
  cor text not null default '#3b6fd4',
  observacoes text,
  ordem int not null default 0,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  unique (id, user_id));

create table if not exists public.disciplina_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  disciplina_id uuid not null,
  area_id text not null references public.areas(id),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  foreign key (disciplina_id, user_id) references public.disciplinas(id, user_id) on delete cascade);

create table if not exists public.materias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  disciplina_id uuid not null,
  nome text not null check (btrim(nome) <> ''),
  prioridade int not null default 2 check (prioridade between 1 and 3),
  ordem int not null default 0,
  concluida_em timestamptz,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  unique (id, user_id),
  foreign key (disciplina_id, user_id) references public.disciplinas(id, user_id) on delete cascade);

create table if not exists public.assuntos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  materia_id uuid not null,
  nome text not null check (btrim(nome) <> ''),
  ordem int not null default 0,
  concluido_em timestamptz,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  foreign key (materia_id, user_id) references public.materias(id, user_id) on delete cascade);

create table if not exists public.planejamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  horario text,
  tipo text not null default 'estudo' check (tipo in ('estudo','simulado','redacao','correcao','analise')),
  disciplina_id uuid, materia_id uuid, assunto_id uuid references public.assuntos(id) on delete set null,
  area_id text references public.areas(id),
  duracao_min int not null check (duracao_min > 0 and duracao_min <= 1440),
  concluido boolean not null default false, concluido_em timestamptz,
  observacoes text,
  ordem int not null default 0,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  foreign key (disciplina_id, user_id) references public.disciplinas(id, user_id),
  foreign key (materia_id, user_id) references public.materias(id, user_id),
  -- Domingo: exclusivamente simulado, redação, correção e análise
  constraint domingo_exclusivo check (
    (extract(isodow from data) = 7 and tipo <> 'estudo' and disciplina_id is null and materia_id is null and assunto_id is null)
    or (extract(isodow from data) <> 7)));

create table if not exists public.sessoes_cronometro (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  disciplina_id uuid not null, materia_id uuid,
  status text not null default 'rodando' check (status in ('rodando','pausado','concluido','cancelado')),
  iniciado_em timestamptz not null default now(),
  pausado_em timestamptz,
  pausado_ms bigint not null default 0,
  encerrado_em timestamptz,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  foreign key (disciplina_id, user_id) references public.disciplinas(id, user_id),
  foreign key (materia_id, user_id) references public.materias(id, user_id));
create unique index if not exists uma_sessao_ativa on public.sessoes_cronometro (user_id)
  where status in ('rodando','pausado');

create table if not exists public.atividades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  disciplina_id uuid not null, materia_id uuid,
  data date not null,
  duracao_seg int not null check (duracao_seg > 0 and duracao_seg <= 86400),
  modalidade text not null default 'manual' check (modalidade in ('manual','cronometro')),
  inicio timestamptz, fim timestamptz,
  sessao_id uuid unique references public.sessoes_cronometro(id) on delete set null,
  observacoes text,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  foreign key (disciplina_id, user_id) references public.disciplinas(id, user_id),
  foreign key (materia_id, user_id) references public.materias(id, user_id));

create table if not exists public.questoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  disciplina_id uuid not null, materia_id uuid not null,
  banca_id text not null references public.bancas(id),
  numero text not null check (btrim(numero) <> ''),
  assunto text, dica text,
  resultado text check (resultado in ('acerto','erro')),
  data_registro date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  foreign key (disciplina_id, user_id) references public.disciplinas(id, user_id),
  foreign key (materia_id, user_id) references public.materias(id, user_id));
create unique index if not exists questao_sem_duplicidade
  on public.questoes (user_id, materia_id, banca_id, lower(btrim(numero))) where excluido_em is null;

create table if not exists public.totais_questoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  materia_id uuid not null, banca_id text not null references public.bancas(id),
  total int not null check (total >= 0),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  unique (user_id, materia_id, banca_id),
  foreign key (materia_id, user_id) references public.materias(id, user_id));

create table if not exists public.configuracoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null, valor jsonb not null default '{}',
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  unique (user_id, chave));

-- Relatórios mensais e anuais congelados ao encerrar o período
create table if not exists public.relatorios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  periodo text not null, dados jsonb not null,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  versao int not null default 1, excluido_em timestamptz,
  unique (user_id, periodo));

create table if not exists public.historico_alteracoes (
  id bigint generated always as identity primary key,
  user_id uuid not null, tabela text not null, registro_id uuid not null,
  operacao text not null, anterior jsonb, feito_em timestamptz not null default now());

-- ---------- Índices ----------
create index if not exists ix_disc_user on public.disciplinas(user_id);
create index if not exists ix_da_disc on public.disciplina_areas(disciplina_id, user_id);
create unique index if not exists ux_da on public.disciplina_areas(disciplina_id, area_id);
create index if not exists ix_mat_disc on public.materias(disciplina_id, user_id);
create index if not exists ix_ass_mat on public.assuntos(materia_id, user_id);
create index if not exists ix_plan_data on public.planejamentos(user_id, data);
create index if not exists ix_ativ_data on public.atividades(user_id, data);
create index if not exists ix_ativ_disc on public.atividades(disciplina_id, user_id);
create index if not exists ix_q_mat on public.questoes(user_id, materia_id, banca_id);
create index if not exists ix_q_data on public.questoes(user_id, data_registro);
create index if not exists ix_hist on public.historico_alteracoes(user_id, feito_em desc);

-- ---------- Funções e gatilhos ----------
create or replace function public.tocar_registro() returns trigger language plpgsql set search_path = '' as $$
begin
  new.versao := old.versao + 1;
  new.atualizado_em := now();
  new.user_id := old.user_id;
  return new;
end $$;

create or replace function public.auditar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.historico_alteracoes(user_id, tabela, registro_id, operacao, anterior)
  values (old.user_id, tg_table_name, old.id, tg_op, to_jsonb(old));
  return coalesce(new, old);
end $$;
revoke all on function public.auditar() from public;

do $$
declare t text;
begin
  foreach t in array array['disciplinas','disciplina_areas','materias','assuntos','planejamentos','sessoes_cronometro',
                           'atividades','questoes','totais_questoes','configuracoes','relatorios'] loop
    execute format('drop trigger if exists tg_tocar on public.%I', t);
    execute format('create trigger tg_tocar before update on public.%I for each row execute function public.tocar_registro()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists dono_le on public.%I', t);
    execute format('drop policy if exists dono_insere on public.%I', t);
    execute format('drop policy if exists dono_altera on public.%I', t);
    execute format('drop policy if exists dono_apaga on public.%I', t);
    execute format('create policy dono_le on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy dono_insere on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_altera on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy dono_apaga on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['atividades','questoes','planejamentos'] loop
    execute format('drop trigger if exists tg_auditar on public.%I', t);
    execute format('create trigger tg_auditar after update or delete on public.%I for each row execute function public.auditar()', t);
  end loop;
end $$;

alter table public.areas enable row level security;
alter table public.bancas enable row level security;
alter table public.perfis enable row level security;
alter table public.historico_alteracoes enable row level security;
drop policy if exists leitura on public.areas;
drop policy if exists leitura on public.bancas;
drop policy if exists proprio on public.perfis;
drop policy if exists dono_le on public.historico_alteracoes;
create policy leitura on public.areas for select to authenticated using (true);
create policy leitura on public.bancas for select to authenticated using (true);
create policy proprio on public.perfis for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy dono_le on public.historico_alteracoes for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.areas, public.bancas, public.perfis, public.historico_alteracoes from anon;
grant select on public.areas, public.bancas, public.historico_alteracoes to authenticated;
grant select, insert, update on public.perfis to authenticated;

create or replace function public.novo_usuario() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis(id, nome) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;
revoke all on function public.novo_usuario() from public;
drop trigger if exists tg_novo_usuario on auth.users;
create trigger tg_novo_usuario after insert on auth.users for each row execute function public.novo_usuario();

-- ---------- Cronômetro (idempotente; tempo calculado no banco) ----------
-- p_em permite registrar uma ação feita sem conexão; nunca aceita horário futuro.
create or replace function public.cronometro_acao(p_sessao uuid, p_acao text, p_em timestamptz default now(),
  p_disciplina uuid default null, p_materia uuid default null)
returns public.sessoes_cronometro language plpgsql security invoker set search_path = '' as $$
declare s public.sessoes_cronometro; v_em timestamptz := least(coalesce(p_em, now()), now()); v_seg int;
begin
  if p_acao = 'iniciar' then
    insert into public.sessoes_cronometro(id, disciplina_id, materia_id, iniciado_em)
    values (p_sessao, p_disciplina, p_materia, v_em) on conflict (id) do nothing;
  end if;
  select * into s from public.sessoes_cronometro where id = p_sessao for update;
  if not found then raise exception 'Sessão de cronômetro não encontrada'; end if;
  if s.status in ('concluido','cancelado') then return s; end if;

  if p_acao = 'pausar' and s.status = 'rodando' then
    update public.sessoes_cronometro set status='pausado', pausado_em=greatest(v_em, s.iniciado_em) where id=p_sessao returning * into s;
  elsif p_acao = 'retomar' and s.status = 'pausado' then
    update public.sessoes_cronometro set status='rodando', pausado_em=null,
      pausado_ms = s.pausado_ms + greatest(0, (extract(epoch from (v_em - s.pausado_em))*1000)::bigint)
      where id=p_sessao returning * into s;
  elsif p_acao = 'cancelar' then
    update public.sessoes_cronometro set status='cancelado', encerrado_em=v_em where id=p_sessao returning * into s;
  elsif p_acao = 'concluir' then
    if s.status = 'pausado' then v_em := s.pausado_em; end if;
    v_seg := least(86400, greatest(0, floor(extract(epoch from (v_em - s.iniciado_em)) - s.pausado_ms/1000.0)))::int;
    update public.sessoes_cronometro set status='concluido', encerrado_em=v_em, pausado_em=null where id=p_sessao returning * into s;
    if v_seg > 0 then
      insert into public.atividades(id, disciplina_id, materia_id, data, duracao_seg, modalidade, inicio, fim, sessao_id)
      values (p_sessao, s.disciplina_id, s.materia_id, (s.iniciado_em at time zone 'America/Sao_Paulo')::date,
              v_seg, 'cronometro', s.iniciado_em, v_em, p_sessao)
      on conflict (id) do nothing;
    end if;
  end if;
  return s;
end $$;
revoke all on function public.cronometro_acao(uuid,text,timestamptz,uuid,uuid) from public, anon;
grant execute on function public.cronometro_acao(uuid,text,timestamptz,uuid,uuid) to authenticated;

-- ---------- Realtime ----------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['disciplinas','disciplina_areas','materias','assuntos','planejamentos','sessoes_cronometro',
                             'atividades','questoes','totais_questoes','configuracoes','relatorios'] loop
      if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
