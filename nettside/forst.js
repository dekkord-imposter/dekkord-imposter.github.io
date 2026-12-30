// Kjøres før forsiden tegnes. Språket velges først, og gjelder både siden og spillet.
try {
  const l = JSON.parse(localStorage.getItem('dekkord:1:lang'));
  if (l === 'en') location.replace('en/' + location.hash); else if (l !== 'nb') document.documentElement.classList.add('velg');
} catch { /* Sperret lagring: siden vises på norsk, med lenke til engelsk øverst. */ }
