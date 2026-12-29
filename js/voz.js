// voz.js — Hablar mientras se juega. La voz va directa de un aparato a otro por el mismo enlace que las posiciones (red.js); no pasa por el servidor ni se graba.
// El micrófono empieza cerrado y solo se abre cuando alguien toca su botón. El navegador lo exige en una web segura (https) y pide permiso.
export const HABLA = 0.015; // nivel a partir del cual se marca a quien está hablando
export function crearVoz(red, alCambiar) {
  let flujo = null, pide = false; const oidos = new Map();
  const suena = () => { for (const a of oidos.values()) a.play().catch(() => {}); }; addEventListener('pointerdown', suena); // el navegador no deja sonar nada hasta el primer toque
  const V = {
    get puede() { return !!(navigator.mediaDevices?.getUserMedia && window.RTCPeerConnection); },
    get on() { return !!flujo; },
    // Devuelve '' si ha ido bien, o qué ha pasado
    async pon(b) {
      if (!b) { flujo?.getTracks().forEach((t) => t.stop()); flujo = null; red.micro(null); alCambiar(); return ''; }
      if (!V.puede) return 'Para hablar hace falta abrir el juego desde su dirección segura (https).'; if (flujo || pide) return ''; pide = true;
      try { flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return e.name === 'NotAllowedError' ? 'No has dado permiso para usar el micrófono. Se cambia en los permisos de la página, en el navegador.' : 'No se encuentra el micrófono.'; } finally { pide = false; }
      const t = flujo.getAudioTracks()[0]; t.onended = () => V.pon(false); red.micro(t); suena(); alCambiar(); return '';
    },
    llega(id, pista) { let a = oidos.get(id); if (!a) { a = new Audio(); a.autoplay = true; a.playsInline = true; oidos.set(id, a); } a.srcObject = new MediaStream([pista]); a.play().catch(() => {}); },
    sale(quedan = []) { for (const [id, a] of oidos) if (!quedan.includes(id)) { a.srcObject = null; oidos.delete(id); } },
    hablan() { return red.niveles().filter(([, n]) => n > HABLA).map(([id]) => id); },
  };
  return V;
}
