// Kjøres før siden tegnes. Språket velges først, hver gang siden åpnes. Valget gjelder både siden og spillet, til fanen lukkes.
try {
  const root = document.documentElement, l = JSON.parse(sessionStorage.getItem('dekkord:1:lang'));
  if (l !== 'nb' && l !== 'en') root.classList.add('velg'); else if (l === 'en' && root.lang === 'nb') location.replace('en/' + location.hash);
} catch { /* Sperret lagring: siden vises med en gang, med lenke til det andre språket øverst. */ }
