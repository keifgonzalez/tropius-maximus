// Enable reviewed PokeAPI species names here after staging their catalog links.
const aliases = new Map(
  [
    { id: 26, name: "Raichu", names: ["raichu", "ライチュウ", "라이츄", "雷丘"] },
    { id: 150, name: "Mewtwo", names: ["mewtwo", "mewtu", "ミュウツー", "뮤츠", "超夢", "超梦"] },
    { id: 151, name: "Mew", names: ["mew", "ミュウ", "뮤", "夢幻", "梦幻"] },
  ].flatMap(({ id, name, names }) => {
    const species = { id, name };
    return names.map((alias) => [alias, species]);
  })
);

export function resolveExploreSpecies(query) {
  return aliases.get(String(query ?? "").normalize("NFKC").trim().toLowerCase()) ?? null;
}

export function exactExploreCardTitle(query) {
  const match = String(query ?? "").trim().match(/^"([^"]+)"$/u);
  return match?.[1].trim() || null;
}
