// despierta.js — Que la pantalla no se apague. El bloqueo del navegador solo existe en una web segura (https); en casa, por http, lo suple un vídeo mudo que ocupa la página por detrás.
let video = null, pedido = false;
export async function despierta() {
  pedido = true; try { await navigator.wakeLock.request('screen'); return 'bloqueo'; } catch { /* sin permiso o sin web segura */ }
  try {
    if (!video) {
      const l = document.createElement('canvas'), x = l.getContext('2d'); l.width = l.height = 32; let n = 0; video = document.createElement('video'); Object.assign(video, { muted: true, playsInline: true, className: 'despierta', srcObject: l.captureStream(2) });
      video.setAttribute('aria-hidden', 'true'); document.body.append(video); setInterval(() => { x.fillStyle = n++ % 2 ? '#100b16' : '#110c17'; x.fillRect(0, 0, 32, 32); }, 500);
    }
    await video.play(); return 'video';
  } catch { return ''; }
}
document.addEventListener('visibilitychange', () => { if (pedido && !document.hidden) despierta(); }); // al salir de la página, el navegador lo suelta
