// version.js — ¿Hay una versión publicada más nueva? publicar.py sella index.html y escribe version.json ({v, archivos}).
// Sin publicar el sello va vacío y no se pregunta nada. Sin conexión, silencio.
const CADA = 12 * 60e3; // cada cuánto se vuelve a preguntar con el juego abierto
export function crearVersion(libre, avisa) { // libre(): se puede preguntar (ni en carrera, ni en sala, ni en la tele); avisa(): repintar el menú
  const mia = document.querySelector('meta[name=umbral-version]')?.content || '';
  let nueva = null, callada = false, ult = 0, poniendo = false;
  try { callada = !!sessionStorage.getItem('umbral.luego'); } catch { /* sin almacenamiento */ }
  async function mira() {
    if (!mia || nueva || callada || !libre()) return; ult = Date.now();
    try { const j = await (await fetch('version.json', { cache: 'no-store' })).json(); if (j.v && j.v !== mia) { nueva = j; avisa(); } } catch { /* sin conexión o sin archivo */ }
  }
  if (mia) { setTimeout(mira); // al abrir, con el menú ya montado
    document.addEventListener('visibilitychange', () => { if (!document.hidden) mira(); }); setInterval(() => { if (Date.now() - ult >= CADA) mira(); }, 30e3); }
  return {
    mira,
    get nueva() { return !!nueva && !callada; },
    get poniendo() { return poniendo; },
    luego() { callada = true; try { sessionStorage.setItem('umbral.luego', '1'); } catch { /* sin almacenamiento */ } avisa(); },
    // Antes de recargar se vuelve a pedir cada archivo al servidor: si no, el navegador mezclaría lo guardado con lo nuevo. La partida vive aparte y no se toca.
    async pon() {
      if (poniendo) return; poniendo = true; avisa();
      try {
        for (let i = 0; i < nueva.archivos.length; i += 8) await Promise.all(nueva.archivos.slice(i, i + 8).concat(i ? [] : [location.pathname]).map((u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); })));
        await (await navigator.serviceWorker?.getRegistration())?.update().catch(() => {});
        location.reload();
      } catch { poniendo = false; avisa(); } // se ha cortado: el aviso se queda para otro momento
    },
  };
}
