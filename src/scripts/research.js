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

const commonSearchWords = new Set('acuerdo afirma afirmacion aplica aplica correctamente cual cuales cuanto cuantos datos debe deben correcta correcto deberia explicar explica funciona indica informacion misma mismo mejor opcion opciones para puede pueden pregunta preguntas permite porque realmente respecto responde respuesta respuestas seria sobre siguiente tiene tienen todas todos utiliza valor valores'.split(' '));

function concepts(text) {
 const words = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[a-z]{4,}/g) ?? [];
 return [...new Set(words.filter(word => !commonSearchWords.has(word)))];
}

export async function relatedExplanation(item, correct) {
 const terms = concepts(Object.keys(item.terms ?? {}).join(' '));
 const reasoning = concepts(item.why ?? '');
 const context = new Set(concepts(item.q));
 const answer = new Set(concepts(correct));
 const searchTerms = [...new Set([
  ...terms,
  ...reasoning.filter(word => context.has(word) || answer.has(word)),
  ...answer,
  ...reasoning,
 ])].slice(0, 6);
 if (searchTerms.length < 2) return null;
 const results = await studyResults(searchTerms.join(' '));
 return results.find(result => {
  const description = new Set(concepts(result.title + ' ' + result.extract));
  return searchTerms.filter(word => description.has(word)).length >= 2;
 }) ?? null;
}
