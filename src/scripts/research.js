export async function studyResults(query) {
 const url = new URL('https://es.wikipedia.org/w/api.php');
 url.search = new URLSearchParams({
  action:'query', format:'json', origin:'*', generator:'search',
  gsrsearch:query, gsrlimit:'4', prop:'extracts|info', inprop:'url',
  exintro:'1', explaintext:'1', exlimit:'max', exchars:'1100'
 });
 const response = await fetch(url, {signal:AbortSignal.timeout(10000)});
 if (!response.ok) throw new Error('La búsqueda no está disponible.');
 const data = await response.json();
 if (data.error) throw new Error('La búsqueda no está disponible.');
 return Object.values(data.query?.pages ?? {}).sort((a,b)=>a.index-b.index)
  .filter(page=>page.extract?.trim() && page.fullurl?.startsWith('https://es.wikipedia.org/'))
  .map(({title,extract,fullurl})=>({title,extract:extract.trim(),url:fullurl}));
}

export function brief(text) {
 const first = text.match(/^.{35,320}?[.!?](?=\s|$)/s)?.[0];
 return first || (text.length > 280 ? text.slice(0,280).replace(/\s+\S*$/,'')+'…' : text);
}
