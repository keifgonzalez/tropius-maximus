begin;

-- Let PostgreSQL exclude private preferences directly. A PostgREST to-many
-- embed followed by an is-null filter made broad language queries scan too
-- many rows before they could apply the page limit.
create view public.explore_visible_catalog_cards with (security_invoker = true) as
  select card.*,
         public.card_has_image_override(card) as card_has_image_override,
         public.card_language_codes(card) as card_language_codes,
         public.explore_grid_annotation(card) as explore_grid_annotation
  from public.cards as card
  where not exists (
    select 1 from public.explore_hidden_cards as hidden
    where hidden.user_id = (select auth.uid()) and hidden.card_id = card.id
  );

create view public.explore_visible_species_cards with (security_invoker = true) as
  select card.*
  from public.explore_species_cards as card
  where not exists (
    select 1 from public.explore_hidden_cards as hidden
    where hidden.user_id = (select auth.uid()) and hidden.card_id = card.id
  );

revoke all on public.explore_visible_catalog_cards, public.explore_visible_species_cards
from public, anon, authenticated;
grant select on public.explore_visible_catalog_cards, public.explore_visible_species_cards
to authenticated;

notify pgrst, 'reload schema';
commit;
