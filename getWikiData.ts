
async function readWDforArticle(url: string) {
  let group: Record<string, number> = {};
  const data = await fetch(url);
  const json = await data.json();
  if (!json.entities) {
    console.error(json);
    throw "NO JSON!";
  }
  for (const [QID, entity] of Object.entries(json.entities) as [string, any]) {
    if (entity.claims.P36) {
      group[QID] = entity.claims.P36[0].mainsnak?.datavalue?.value['numeric-id'];
    }
  }
  return group;
}
async function readWDforName(id: number) {
  const data = await fetch(`https://www.wikidata.org/w/rest.php/wikibase/v1/entities/items/Q${id}/labels/en`);
  const text = await data.text();

  return JSON.parse(`{"name": ${text}}`).name;
}

export async function readAllWDs(articles: string[]) {
  // return []
  let loadingQIDs: string[] = [];
  const promises = [];
  for (const article of articles) {
    if (loadingQIDs.length >= 50) {
      const URL = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&ids=${loadingQIDs.join('|')}&redirects=yes&props=claims&languages=en&languagefallback=1&sitefilter=enwiki&formatversion=2`;
      loadingQIDs = [];
      promises.push(readWDforArticle(URL))
    }
    if (!article || !/^Q\d+$/.test(article.replaceAll(/\0/g, ""))) {
      console.warn(`Invalid Wikidata ID`, article);
      continue;
    } else {

      loadingQIDs.push(article.replaceAll(/\0/g, ""));
    }
  }
  const URL = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&ids=${loadingQIDs.join('|')}&redirects=yes&props=claims&languages=en&languagefallback=1&sitefilter=enwiki&formatversion=2`;
  promises.push(readWDforArticle(URL));
  const groups = await Promise.all(promises);
  const reduced = groups.reduce((a, b) => {
    return { ...a, ...b };
  }, {});
  const titles: Record<string, string> = {};
  for (const article of Object.entries(reduced)) {
    if (!article[1]) continue;
    titles[article[0]] = await readWDforName(article[1] as any);
    console.log(`Loaded subarticle for entry ${article[0]} (${article[1]}); Found ${titles[article[0]]}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return titles;

}