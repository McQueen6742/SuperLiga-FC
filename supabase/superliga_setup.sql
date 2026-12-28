-- SUPERLIGA FC / CSL 1.3.0 — acesso público com escrita exclusiva do administrador
-- Execute este arquivo UMA VEZ no SQL Editor do Supabase do projeto CSL.
-- Ele também pode ser usado para atualizar a instalação existente sem apagar a temporada.

create table if not exists public.superliga_state (
  id text primary key check (id = 'temporada-2026'),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  revision bigint not null default 1
);

alter table public.superliga_state add column if not exists revision bigint not null default 1;

create table if not exists public.superliga_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.superliga_state enable row level security;
alter table public.superliga_admins enable row level security;
revoke all on table public.superliga_admins from PUBLIC, anon, authenticated;

create or replace function public.is_superliga_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.superliga_admins a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_superliga_admin() from PUBLIC, anon;
grant execute on function public.is_superliga_admin() to authenticated;

grant usage on schema public to anon, authenticated;
revoke all on table public.superliga_state from PUBLIC, anon, authenticated;
grant select on table public.superliga_state to anon, authenticated;
grant insert, update on table public.superliga_state to authenticated;

-- Remove somente as políticas oficiais conhecidas desta aplicação.
-- Políticas personalizadas desconhecidas provocam interrupção para revisão manual;
-- não são apagadas silenciosamente.
do $$
declare
  unknown_count integer;
begin
  select count(*) into unknown_count
  from pg_policies
  where schemaname = 'public' and tablename = 'superliga_state'
    and policyname not in (
      'CSL leitura pública da temporada',
      'CSL somente admin pode criar temporada',
      'CSL somente admin pode atualizar temporada'
    );
  if unknown_count > 0 then
    raise exception 'Existem políticas personalizadas em public.superliga_state. Revise-as manualmente antes de executar esta migração; nenhuma política desconhecida foi removida.';
  end if;
end;
$$;

drop policy if exists "CSL leitura pública da temporada" on public.superliga_state;
drop policy if exists "CSL somente admin pode criar temporada" on public.superliga_state;
drop policy if exists "CSL somente admin pode atualizar temporada" on public.superliga_state;

create policy "CSL leitura pública da temporada"
on public.superliga_state for select to anon, authenticated
using (id = 'temporada-2026');

create policy "CSL somente admin pode criar temporada"
on public.superliga_state for insert to authenticated
with check (public.is_superliga_admin() and id = 'temporada-2026');

create policy "CSL somente admin pode atualizar temporada"
on public.superliga_state for update to authenticated
using (public.is_superliga_admin() and id = 'temporada-2026')
with check (public.is_superliga_admin() and id = 'temporada-2026');

-- Mantém updated_at e registra a conta autenticada que publicou cada alteração.
create or replace function public.superliga_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = clock_timestamp();
  new.updated_by = auth.uid();
  if tg_op = 'UPDATE' then
    new.revision = old.revision + 1;
  else
    new.revision = 1;
  end if;
  return new;
end;
$$;

drop trigger if exists superliga_state_touch_updated_at on public.superliga_state;
create trigger superliga_state_touch_updated_at
before insert or update on public.superliga_state
for each row execute function public.superliga_touch_updated_at();

-- ATIVAÇÃO DO ADMINISTRADOR (execute depois de criar/confirmar sua conta):
-- 1) No Supabase > Authentication > Users, localize a conta que pertence a emanoel9024.
-- 2) Copie o UUID dela e substitua o marcador abaixo pelo UUID real.
-- 3) Execute este INSERT isoladamente. Nunca use o nome de usuário como senha ou prova de identidade.
-- insert into public.superliga_admins (user_id)
-- values ('COLE_AQUI_O_UUID_DA_CONTA_DO_PROPRIETARIO')
-- on conflict (user_id) do nothing;

-- Habilita notificações de mudanças da tabela pela publicação Realtime, sem recriá-la.
-- Se a publicação não existir no projeto, o app continua usando a verificação periódica;
-- nesse caso, habilite public.superliga_state em Database > Publications no painel Supabase.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'superliga_state'
    ) then
      execute 'alter publication supabase_realtime add table public.superliga_state';
    end if;
  else
    raise notice 'Publicação supabase_realtime não encontrada. Ative public.superliga_state em Database > Publications para habilitar o tempo real.';
  end if;
end;
$$;

-- Verificação: deve aparecer somente a conta autorizada como administrador.
-- select a.user_id, u.email, a.created_at
-- from public.superliga_admins a join auth.users u on u.id = a.user_id;


-- Histórico de versões da CSL: cada UPDATE preserva o estado anterior.
-- Os snapshots são somente leitura para clientes; a gravação ocorre por trigger privilegiado.
create table if not exists public.superliga_snapshots (
  id bigint generated by default as identity primary key,
  state_id text not null,
  revision bigint not null,
  payload jsonb not null,
  source_updated_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  reason text not null default 'Cópia automática antes da atualização',
  constraint superliga_snapshots_state_revision_unique unique (state_id, revision)
);

create index if not exists superliga_snapshots_state_created_idx
  on public.superliga_snapshots (state_id, created_at desc);

alter table public.superliga_snapshots enable row level security;
revoke all on table public.superliga_snapshots from PUBLIC, anon, authenticated;
grant select on table public.superliga_snapshots to authenticated;

do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'superliga_snapshots'
      and policyname <> 'CSL somente admin pode consultar versões'
  ) then
    raise exception 'Existem políticas personalizadas em public.superliga_snapshots. Revise-as manualmente; nenhuma política desconhecida foi removida.';
  end if;
end;
$$;

drop policy if exists "CSL somente admin pode consultar versões" on public.superliga_snapshots;
create policy "CSL somente admin pode consultar versões"
on public.superliga_snapshots for select to authenticated
using (public.is_superliga_admin());

create or replace function public.superliga_snapshot_before_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.superliga_snapshots (
    state_id, revision, payload, source_updated_at, created_by, reason
  ) values (
    old.id, old.revision, old.payload, old.updated_at, old.updated_by,
    'Cópia automática antes da atualização'
  )
  on conflict (state_id, revision) do nothing;
  return new;
end;
$$;
revoke all on function public.superliga_snapshot_before_update() from PUBLIC, anon, authenticated;

drop trigger if exists superliga_state_snapshot_before_update on public.superliga_state;
create trigger superliga_state_snapshot_before_update
before update on public.superliga_state
for each row execute function public.superliga_snapshot_before_update();

NOTIFY pgrst, 'reload schema';
