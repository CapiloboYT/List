const QUERY = `query ($search: String, $id: Int) { Page(perPage: 12) { media(search: $search, id: $id, type: ANIME, isAdult: false, sort: SEARCH_MATCH) { id title { romaji english native } episodes genres coverImage { large } description(asHtml: false) } } }`;
export async function searchAnime(search, id) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('https://graphql.anilist.co', { method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: id ? { id } : { search: search.trim() } }) });
    if (!response.ok) throw new Error(response.status === 429 ? 'AniList ha limitado las búsquedas. Espera un minuto.' : 'AniList no responde. Inténtalo más tarde.');
    const json = await response.json();
    if (json.errors?.length || !Array.isArray(json.data?.Page?.media)) throw new Error('No se pudieron obtener los datos de AniList.');
    return json.data.Page.media;
  } finally { clearTimeout(timer); }
}
