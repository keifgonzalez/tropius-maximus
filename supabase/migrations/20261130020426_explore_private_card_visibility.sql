begin;

create table public.explore_hidden_cards (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  card_id text not null references public.cards(id) on update cascade on delete cascade,
  primary key (user_id, card_id)
);

-- Support card FK maintenance without scanning every account's preferences.
create index explore_hidden_cards_card_id_idx on public.explore_hidden_cards (card_id);

alter table public.explore_hidden_cards enable row level security;
revoke all on public.explore_hidden_cards from public, anon, authenticated;
grant select, delete on public.explore_hidden_cards to authenticated;
grant insert (card_id) on public.explore_hidden_cards to authenticated;

create policy "members manage their own Explore visibility"
on public.explore_hidden_cards for all to authenticated
using (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true')
with check (
  user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and exists (select 1 from public.cards as card where card.id = explore_hidden_cards.card_id)
);

-- Contextual counts use an inner join with the caller's indexed preferences.
-- Expose the same card/filter fields as the corresponding Explore queries.
create view public.explore_hidden_catalog_cards with (security_invoker = true) as
  select card.*, public.card_has_image_override(card) as card_has_image_override,
         public.card_language_codes(card) as card_language_codes
  from public.explore_hidden_cards as hidden
  join public.cards as card on card.id = hidden.card_id;

create view public.explore_hidden_species_cards with (security_invoker = true) as
  select card.*
  from public.explore_hidden_cards as hidden
  join public.explore_species_cards as card on card.id = hidden.card_id;

revoke all on public.explore_hidden_catalog_cards, public.explore_hidden_species_cards
from public, anon, authenticated;
grant select on public.explore_hidden_catalog_cards, public.explore_hidden_species_cards
to authenticated;

-- Keep bulk changes atomic. Return only IDs changed by this request so Undo
-- cannot unhide a card the account had already hidden before the operation.
create function public.set_explore_cards_hidden(p_card_ids text[], p_hidden boolean)
returns text[]
language plpgsql
strict
security invoker
set search_path = ''
as $$
declare
  changed_ids text[];
begin
  if p_hidden then
    with changed as (
      insert into public.explore_hidden_cards (card_id)
      select distinct id from unnest(p_card_ids) as input(id) order by id
      on conflict do nothing
      returning card_id
    )
    select array_agg(card_id) into changed_ids from changed;
  else
    with changed as (
      delete from public.explore_hidden_cards
      where user_id = (select auth.uid()) and card_id = any(p_card_ids)
      returning card_id
    )
    select array_agg(card_id) into changed_ids from changed;
  end if;
  return coalesce(changed_ids, array[]::text[]);
end;
$$;

revoke execute on function public.set_explore_cards_hidden(text[], boolean)
from public, anon, authenticated;
grant execute on function public.set_explore_cards_hidden(text[], boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
