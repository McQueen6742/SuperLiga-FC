-- SUPERLIGA FC / CSL 1.3.0 — acesso público com escrita exclusiva do administrador
-- Execute este arquivo UMA VEZ no SQL Editor do Supabase do projeto CSL.
-- Ele também pode ser usado para atualizar a instalação existente sem apagar a temporada.

create table if not exists public.superliga_state (
  id text primary key check (id = 'temporada-2026'),
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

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

-- Remove todas as políticas anteriores para impedir que uma política antiga permissiva
-- seja combinada por OR com as novas regras.
do $$
declare
  old_policy record;
begin
  for old_policy in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'superliga_state'
  loop
    execute format('drop policy if exists %I on public.superliga_state', old_policy.policyname);
  end loop;
end;
$$;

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

-- Verificação: deve aparecer somente a conta autorizada como administrador.
-- select a.user_id, u.email, a.created_at
-- from public.superliga_admins a join auth.users u on u.id = a.user_id;
