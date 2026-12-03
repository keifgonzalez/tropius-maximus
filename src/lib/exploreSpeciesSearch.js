// Enable reviewed PokeAPI species names here after staging their catalog links.
const aliases = new Map(
  [
    { id: 1, name: "Bulbasaur", names: ["bulbasaur", "fushigidane", "フシギダネ", "이상해씨", "妙蛙種子", "妙蛙种子", "bulbizarre", "bisasam"] },
    { id: 4, name: "Charmander", names: ["charmander", "hitokage", "ヒトカゲ", "파이리", "小火龍", "小火龙", "salamèche", "glumanda"] },
    { id: 7, name: "Squirtle", names: ["squirtle", "zenigame", "ゼニガメ", "꼬부기", "傑尼龜", "杰尼龟", "carapuce", "schiggy"] },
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
