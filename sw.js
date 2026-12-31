// sw.js — Para jugar sin conexión. Con red, todo sale del servidor (nunca de la caché); sin red, de la última copia COMPLETA.
// Al añadir un archivo al juego hay que apuntarlo aquí. Los que aún no existan (404) se saltan.
const de = (dir, ext, nombres) => nombres.split(' ').map((n) => `${dir}/${n}.${ext}`);
const ARCHIVOS = ['index.html', 'mando.html', 'manifest.webmanifest', 'icono.svg', 'css/estilos.css', 'css/roboto-condensada.ttf', 'css/roboto-condensada-licencia.txt',
  ...de('iconos', 'png', '180 192 512 recortable'),
  ...de('js', 'js', 'principal coches mando sonido tele voz'),
  ...de('js/mundo', 'js', 'cielo dibujo efectos escaparate geometria materiales mundo nubes portada portales post premios puertas restos ruinas reves derrumbe finmundo islandia gigante muralla singapur kioto tokio taller temas'),
  ...de('js/nucleo', 'js', 'armas cajas camino copa fantasma festejo fisica garaje jefe derrumbe gigante islandia ligero mando motor peligros piloto portales puntos qr retos reves ritmo sigue tormenta trailer trazado util vidas vuelo dron'),
  'js/red.js',
  ...de('js/ui', 'js', 'controles despierta giro hud iconos menu version'),
  ...de('datos', 'json', 'armas coches copas jefes mejoras motores pistas portada retos temas vidas'),
  ...de('modelos', 'bin', 'armas aro cabina cabra camion centella coloso cuna dardo filo jefe furgoneta jabali levita mantarraya musculo obsidiana rally tridente turismo vendaval voltio zarpa'),
  ...de('texturas', 'jpg', 'color relieve color_512 relieve_512 tierra'),
  ...de('fotos', 'jpg', 'costa ciudad nieve desierto volcan abismo galaxia luna puerto ruinas reves portales derrumbe muralla singapur kioto tokio islandia').flatMap((f) => [f, f.replace('.jpg', '_mini.jpg')]),
  'fotos/portada.jpg', 'fotos/portada_n.jpg', 'fotos/portada_z.png',
  ...de('fotos', 'jpg', 'aro cabra centella coloso cuna dardo filo jabali levita mantarraya musculo obsidiana rally tridente vendaval voltio zarpa').map((f) => f.replace('fotos/', 'fotos/coche_')),
  ...de('libs/three/build', 'js', 'three.core three.module'),
  ...de('libs/three/addons', 'js', 'loaders/GLTFLoader postprocessing/Pass postprocessing/UnrealBloomPass shaders/CopyShader shaders/LuminosityHighPassShader utils/BufferGeometryUtils utils/SkeletonUtils')];
const PRE = 'umbral-', SELLO = 'copia-completa';

async function guardar() {
  const res = await Promise.all(ARCHIVOS.map((u) => fetch(u, { cache: 'no-cache' })));
  if (res.some((r) => !r.ok && r.status !== 404)) return; // con un fallo del servidor se conserva la copia anterior
  const nombre = PRE + Date.now(), c = await caches.open(nombre);
  try {
    await Promise.all(res.map((r, i) => r.ok && c.put(ARCHIVOS[i], r)));
    await c.put(SELLO, new Response(''));
  } catch { await caches.delete(nombre); return; }
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== nombre) await caches.delete(k);
}
async function deCopia(que) {
  for (const k of (await caches.keys()).filter((n) => n.startsWith(PRE)).sort().reverse()) {
    const c = await caches.open(k);
    if (await c.match(SELLO)) return (await c.match(que, { ignoreSearch: true })) || Response.error();
  }
  return Response.error();
}

const enLinea = new Set(); // pestañas cargadas desde el servidor: no se les cuela nada guardado
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'guardar') e.waitUntil(guardar().catch(() => {})); });
self.addEventListener('fetch', (e) => {
  const q = e.request, url = new URL(q.url);
  if (q.method !== 'GET' || url.origin !== location.origin) return;
  if (q.mode === 'navigate') {
    if (!/(\/|\/index\.html)$/.test(url.pathname)) return;
    e.respondWith(fetch(q).then((r) => { enLinea.add(e.resultingClientId); return r; }, () => deCopia('index.html')));
  } else {
    e.respondWith(fetch(q, { cache: 'no-cache' }).catch((error) => {
      if (enLinea.has(e.clientId) && navigator.onLine) throw error;
      return deCopia(q);
    }));
  }
});
