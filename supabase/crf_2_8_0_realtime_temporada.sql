-- CRF 2.8.0 · habilita eventos Realtime para a linha da temporada.
-- A tabela continua protegida pelas policies RLS existentes.
-- Visitantes têm somente SELECT; gravações continuam exclusivas da Administração.
alter publication supabase_realtime add table public.superliga_state;
