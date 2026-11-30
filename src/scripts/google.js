export function googleSearch(query){
 const url=new URL('https://www.google.com/search');
 url.searchParams.set('q',query);
 url.searchParams.set('hl','es-419');
 return url.href;
}
export function officialSearch(area=''){
 return googleSearch('site:icfes.gov.co Saber 11 guía orientación cuadernillos ejemplos '+area);
}
