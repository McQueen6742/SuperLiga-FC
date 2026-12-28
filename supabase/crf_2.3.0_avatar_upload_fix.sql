-- CRF 2.3.0 — correção definitiva do upload de avatares.
-- Evita que um UPSERT/UPDATE gere uma avatar_key diferente da pasta já vinculada.
-- Pode ser aplicado mais de uma vez sem alterar perfis ou fotos existentes.

create or replace function public.crf_profiles_keep_avatar_key()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.avatar_key is not null then
    new.avatar_key := old.avatar_key;
  end if;
  return new;
end;
$$;

revoke all on function public.crf_profiles_keep_avatar_key() from public, anon, authenticated;

drop trigger if exists crf_profiles_keep_avatar_key_trigger on public.crf_profiles;
create trigger crf_profiles_keep_avatar_key_trigger
before update on public.crf_profiles
for each row execute function public.crf_profiles_keep_avatar_key();
