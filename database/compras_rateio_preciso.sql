-- Preserva casas decimais no rateio das novas compras.
-- Valores antigos já arredondados permanecem como foram registrados.
begin;
alter table public.compras_itens alter column valor_rateio type numeric;
commit;
