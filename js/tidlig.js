// Kjøres før resten av spillet. Kommer det en ny versjon før spillet har startet, hentes alt på nytt, så gamle og nye filer aldri blandes. Resten står i omstart.js.
try {
  const sw = navigator.serviceWorker;
  if (sw?.controller) sw.addEventListener('controllerchange', () => { globalThis.DEKKORD_NY = true; if (!document.querySelector('.screen')) location.reload(); });
} catch { /* Siden ligger i en lukket ramme. */ }
