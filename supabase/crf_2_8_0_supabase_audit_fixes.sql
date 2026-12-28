-- CRF 2.8.0 · Ajustes seguros encontrados na auditoria Supabase
-- Migração aplicada no projeto Supabase conectado em 28/12/2026.

create or replace function public.superliga_touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = clock_timestamp();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop policy if exists "CRF feedback: usuário envia próprio" on public.crf_feedback;
create policy "CRF feedback: usuário envia próprio"
on public.crf_feedback for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "CRF feedback: somente admin consulta" on public.crf_feedback;
create policy "CRF feedback: somente admin consulta"
on public.crf_feedback for select to authenticated
using ((select public.is_superliga_admin()));

drop policy if exists "CRF identidade: conta cria própria solicitação" on public.crf_player_claims;
create policy "CRF identidade: conta cria própria solicitação"
on public.crf_player_claims for insert to authenticated
with check (user_id = (select auth.uid()) and status = 'pending');

drop policy if exists "CRF identidade: dono vê próprio ou admin vê todos" on public.crf_player_claims;
create policy "CRF identidade: dono vê próprio ou admin vê todos"
on public.crf_player_claims for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_superliga_admin()));

drop policy if exists "CRF identidade: somente admin analisa" on public.crf_player_claims;
create policy "CRF identidade: somente admin analisa"
on public.crf_player_claims for update to authenticated
using ((select public.is_superliga_admin()))
with check ((select public.is_superliga_admin()));

drop policy if exists "CRF perfil: dono atualiza o próprio" on public.crf_profiles;
create policy "CRF perfil: dono atualiza o próprio"
on public.crf_profiles for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "CRF perfil: dono cria o próprio" on public.crf_profiles;
create policy "CRF perfil: dono cria o próprio"
on public.crf_profiles for insert to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists "CRF perfil: dono ou admin pode consultar" on public.crf_profiles;
create policy "CRF perfil: dono ou admin pode consultar"
on public.crf_profiles for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_superliga_admin()));

create index if not exists crf_feedback_user_id_idx on public.crf_feedback (user_id);
create index if not exists crf_player_chat_user_id_idx on public.crf_player_chat (user_id);
create index if not exists crf_player_claims_reviewed_by_idx on public.crf_player_claims (reviewed_by);
create index if not exists crf_player_claims_user_status_idx on public.crf_player_claims (user_id, status);
create index if not exists superliga_state_updated_by_idx on public.superliga_state (updated_by);
