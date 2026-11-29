-- Classify the printing from catalog provenance and archive language tags.
-- The data can contain a bilingual promo or a translation of a printed title.
create function public.card_language_codes(public.cards)
returns text[]
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  card alias for $1;
begin
  if card.origin in ('tcgdex', 'ptcgdb') and card.origin_detail = 'japanese' then
    return array['ja'];
  elsif card.origin in ('pokemontcg.io', 'tcgplayer') and card.format = 'printed'
      and (card.origin_detail is null or card.origin_detail = 'english') then
    return array['en'];
  elsif card.origin = 'manual' and card.origin_detail = 'pokumon' then
    return coalesce((
        select array_agg(distinct supported.code order by supported.code)
        from jsonb_array_elements_text(
          case jsonb_typeof(card.raw_data->'language')
            when 'array' then card.raw_data->'language'
            when 'string' then jsonb_build_array(card.raw_data->'language')
            else '[]'::jsonb
          end
        ) as tag(label)
        join (values
          ('chinese','zh'), ('simplified chinese','zh-hans'), ('dutch','nl'),
          ('english','en'), ('french','fr'), ('german','de'), ('indonesian','id'),
          ('italian','it'), ('japanese','ja'), ('korean','ko'), ('portuguese','pt'),
          ('spanish','es'), ('thai','th')
        ) as supported(label,code) on supported.label = lower(btrim(tag.label))
      ), array['und']);
  end if;
  return array['und'];
end;
$$;

revoke execute on function public.card_language_codes(public.cards) from public, anon;
grant execute on function public.card_language_codes(public.cards) to authenticated, service_role;

create or replace view public.explore_species_cards with (security_invoker = true) as
  select card.*, link.species_id, public.card_has_image_override(card) as card_has_image_override,
         public.card_language_codes(card) as card_language_codes
  from public.catalog_card_species as link
  join public.cards as card on card.id = link.card_id;

notify pgrst, 'reload schema';
