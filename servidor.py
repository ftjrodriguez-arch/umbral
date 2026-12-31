# servidor.py — Salas para jugar juntos: sirve el juego y reparte los mensajes entre los aparatos. Solo Python, sin instalar nada.
# En casa: servidor.py [puerto] [--sin-abrir]; solo lo ve quien esté en la misma wifi. En internet (Render): lo mismo, con PORT y ORIGENES en el entorno.
import base64, functools, gzip, hashlib, http.server, ipaddress, itertools, json, os, queue, secrets, socket, struct, sys, threading, time, webbrowser
RAIZ = os.path.dirname(os.path.abspath(__file__))
PUBLICO = ('css', 'js', 'libs', 'datos', 'modelos', 'texturas', 'fotos', 'index.html', 'mando.html', 'icono.svg', 'iconos', 'manifest.webmanifest', 'sw.js', 'version.json')  # lo demás de la carpeta no se enseña
MAX_GENTE, MAX_MENSAJE = 8, 16384

TEXTO = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml'}  # van comprimidos: three.js pasa de 2,4 a 0,5 MB
@functools.lru_cache(256)
def comprimido(ruta, fecha):
    with open(ruta, 'rb') as f: return gzip.compress(f.read(), 6)

def mi_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('192.0.2.1', 9)); return s.getsockname()[0]  # no envía nada: solo pregunta por qué tarjeta saldría
    except OSError: return '127.0.0.1'
    finally: s.close()

def pagina(url):
    return f'''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Umbral por wifi</title>
<style>body{{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;background:#100b16;color:#f5f1ea;font:700 22px system-ui;text-align:center}}svg{{width:min(60vh,80vw)}}b{{font-size:1.7em;color:#ffc24b}}p{{margin:0;max-width:32em}}small{{font-weight:400}}</style>
<p>Con cada teléfono en la misma wifi, apunta la cámara aquí:</p><div id="qr"></div><p>o escribe en su navegador</p><b>{url}</b>
<p><small>Deja este ordenador encendido y la ventana negra abierta mientras jugáis.</small></p>
<script type="module">import {{ qrSvg }} from '/js/nucleo/qr.js'; document.getElementById('qr').innerHTML = qrSvg('{url}', 'Código QR con la dirección');</script></html>'''.encode()

# ── Salas. El servidor no sabe de carreras: enseña a cada uno las salas de su misma red, numera, avisa de quién está y reparte ──
NUBE = bool(os.environ.get('RENDER') or os.environ.get('UMBRAL_NUBE'))  # publicado en internet, detrás de un intermediario que dice la dirección real
ORIGENES = set(os.environ.get('ORIGENES', '').split())  # otras webs desde las que se puede entrar (la del juego publicado)
MAX_CONEX, MAX_RED, MAX_RITMO, LETRAS = 300, 40, 150, 'ABCDEFGHJKMNPQRSTUVWXYZ'  # sin I, L ni O: se confunden al dictar el código
REPARTE = {'e', 'tr', 'tiro', 'dano', 'gi', 'pisa', 'caja', 'roto', 'meta', 'fin', 'duerme', 'fuera', 'rtc', 'mi', 'me', 'mg', 'mo', 'mh'}
CERROJO, TODOS, SALAS, SERIE = threading.RLock(), {}, {}, itertools.count(1)

def red_de(ip):
    if not NUBE: return 'casa'
    try: d = ipaddress.ip_address(ip)
    except ValueError: return ip
    return str(d) if d.version == 4 else str(ipaddress.ip_network((d, 64), False))

class Sala:
    def __init__(s, codigo, red, tele=False): s.codigo, s.red, s.tele, s.gente, s.faltan = codigo, red, tele, {}, None; SALAS[codigo] = s
    def a_todos(s, m, menos=None, solo=None):
        t = json.dumps(m, ensure_ascii=False)
        for i, q in list(s.gente.items()):
            if i != menos and (solo is None or i in solo): q.manda(t)
    def lista(s): return [{'id': i, **q.ficha} for i, q in s.gente.items()]
    def avisa(s): s.a_todos({'t': 'sala', 'c': s.codigo, 'gente': s.lista()}); anuncia(s.red)
    def listo(s, i):
        if s.faltan is None: return
        s.faltan.discard(i)
        if not s.faltan: s.faltan = None; s.a_todos({'t': 'ya'})

def anuncia(red):
    t = json.dumps({'t': 'salas', 'l': [{'c': x.codigo, 'nombre': next(iter(x.gente.values())).ficha['nombre'], 'n': len(x.gente)} for x in SALAS.values() if x.red == red and x.gente and not x.tele]}, ensure_ascii=False)
    for q in list(TODOS.values()):
        if q.red == red and not q.sala: q.manda(t)
def llega(q):
    with CERROJO:
        if len(TODOS) >= MAX_CONEX or sum(x.red == q.red for x in TODOS.values()) >= MAX_RED: return False
        q.id = next(SERIE); TODOS[q.id] = q; q.manda(json.dumps({'t': 'hola', 'id': q.id, **({} if NUBE else {'casa': f'{mi_ip()}:{q.puerto}'})})); anuncia(q.red); return True
def deja(q):
    x, q.sala = q.sala, None
    if not x: return
    x.gente.pop(q.id, None)
    if x.gente: x.avisa(); x.listo(q.id)
    else: SALAS.pop(x.codigo, None); anuncia(x.red)
def se_va(q):
    with CERROJO: TODOS.pop(q.id, None); deja(q)
def entra(q, x):
    if len(x.gente) >= MAX_GENTE: return q.manda(json.dumps({'t': 'nosala', 'm': 'La sala está llena: caben ocho.'}))
    deja(q); q.sala = x; x.gente[q.id] = q; x.avisa()
def recibe(q, texto):
    try: m = json.loads(texto)
    except ValueError: return
    if not isinstance(m, dict): return
    with CERROJO:
        t, x = m.get('t'), q.sala
        if t == 'p': return q.manda('{"t":"p"}')
        if t in ('crea', 'entra', 'soy'): q.ficha = {'nombre': str(m.get('nombre', ''))[:12].strip() or f'Piloto {q.id}', 'coche': str(m.get('coche', ''))[:20], **{k: 1 for k in ('tv', 'mando') if m.get(k)}}
        if t in ('crea', 'entra'):
            q.intentos += 1
            if q.intentos > 30: return q.cierra()  # nadie se equivoca tanto: está probando códigos
            c = str(m.get('c', '')).upper()
            if t == 'crea':
                while not c or c in SALAS: c = ''.join(secrets.choice(LETRAS) for _ in range(4))
            elif c not in SALAS and not (m.get('otra') and len(c) == 4 and set(c) <= set(LETRAS)): return q.manda(json.dumps({'t': 'nosala', 'm': 'No hay ninguna sala con ese código.'}))
            tele = 'tv' in q.ficha or 'mando' in q.ficha  # las salas de televisor son aparte: solo ellos y sus mandos
            if c in SALAS and SALAS[c].tele != tele: return q.manda(json.dumps({'t': 'nosala', 'm': 'Ese código es de una sala de juego, no de una tele.' if tele else 'Ese código es de una tele: apunta a su QR con la cámara.'}))
            return entra(q, SALAS.get(c) or Sala(c, q.red, tele))  # «otra»: vuelve quien perdió la conexión, y su sala pudo cerrarse mientras
        if not x: return
        if t == 'soy': x.avisa()
        elif t == 'deja': deja(q); anuncia(q.red)
        elif t == 'correr':
            l = x.lista()
            if x.faltan is None and l[0]['id'] == q.id: x.faltan = {g['id'] for g in l}; x.a_todos({'t': 'correr', 'cfg': m.get('cfg'), 'gente': l})
        elif t == 'listo': x.listo(q.id)
        elif t in REPARTE:
            solo = m.pop('a', None); m['de'] = q.id; x.a_todos(m, q.id, solo if isinstance(solo, list) else None)
            if t == 'fuera': x.listo(q.id)

class Enlace:
    def __init__(s, con, red, puerto):
        s.con, s.red, s.puerto, s.id, s.ficha, s.sala, s.intentos, s.cola = con, red, puerto, 0, None, None, 0, queue.Queue(300)
        threading.Thread(target=s.escribe, daemon=True).start()
    def manda(s, texto, op=1):
        try: s.cola.put_nowait((texto, op))
        except queue.Full: s.cierra()  # no da abasto: que no frene a los demás
    def escribe(s):
        while (x := s.cola.get()) is not None:
            b, n = x[0].encode() if isinstance(x[0], str) else x[0], 0; n = len(b)
            cab = bytes([128 | x[1], n]) if n < 126 else bytes([128 | x[1], 126]) + struct.pack('>H', n) if n < 65536 else bytes([128 | x[1], 127]) + struct.pack('>Q', n)
            try: s.con.sendall(cab + b)
            except OSError: return s.cierra()
    def cierra(s):
        try: s.con.shutdown(socket.SHUT_RDWR)
        except OSError: pass

class H(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'; timeout = 30
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.ttf': 'font/ttf'}  # Windows no siempre la conoce
    def __init__(s, *a): super().__init__(*a, directory=RAIZ)
    def log_message(s, *a): pass
    def end_headers(s): s.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def list_directory(s, r): s.send_error(404)
    def do_HEAD(s): s.do_GET()
    def do_GET(s):
        ruta = s.path.split('?')[0].split('#')[0]
        if ruta == '/sala': return s.enlace()
        if ruta == '/entrar':
            b = pagina(f'http://{mi_ip()}:{s.server.server_port}'); s.send_response(200); s.send_header('Content-Type', 'text/html; charset=utf-8'); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b); return
        atajo = {'/': '/index.html?wifi', '/tele': '/index.html?wifi&tele', '/mando': '/mando.html?wifi'}.get(s.path)
        if atajo: s.send_response(302); s.send_header('Location', atajo); s.send_header('Content-Length', '0'); s.end_headers(); return
        real = os.path.relpath(s.translate_path(s.path), RAIZ).replace(os.sep, '/')
        if real.split('/')[0] not in PUBLICO: return s.send_error(404)
        lleno, tipo = os.path.join(RAIZ, real), TEXTO.get(os.path.splitext(real)[1])
        if tipo and 'gzip' in s.headers.get('Accept-Encoding', '') and os.path.isfile(lleno): return s.texto(lleno, tipo)
        super().do_GET() if s.command == 'GET' else super().do_HEAD()
    def texto(s, ruta, tipo):
        m = os.stat(ruta); marca = f'"{m.st_mtime_ns:x}-{m.st_size:x}"'
        if s.headers.get('If-None-Match') == marca: s.send_response(304); s.send_header('ETag', marca); s.end_headers(); return
        b = comprimido(ruta, m.st_mtime_ns); s.send_response(200); s.send_header('Content-Type', tipo + '; charset=utf-8'); s.send_header('Content-Encoding', 'gzip'); s.send_header('Vary', 'Accept-Encoding'); s.send_header('ETag', marca); s.send_header('Content-Length', str(len(b))); s.end_headers()
        if s.command == 'GET': s.wfile.write(b)
    def enlace(s):
        clave, origen = s.headers.get('Sec-WebSocket-Key'), s.headers.get('Origin', '')
        if not clave or origen not in ORIGENES and origen.split('//')[-1] != s.headers.get('Host'): return s.send_error(403)  # otra página abierta en el teléfono no puede entrar en las salas
        s.send_response(101); s.send_header('Upgrade', 'websocket'); s.send_header('Connection', 'Upgrade')
        s.send_header('Sec-WebSocket-Accept', base64.b64encode(hashlib.sha1((clave + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()); s.end_headers(); s.close_connection = True
        s.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); s.connection.settimeout(20)
        ip = s.headers.get('CF-Connecting-IP') or s.headers.get('X-Forwarded-For', '').split(',')[0].strip() if NUBE else ''
        q = Enlace(s.connection, red_de(ip), s.server.server_port); lee, seg, n_seg = s.rfile.read, 0, 0
        if not llega(q): q.manda('{"t":"nosala","m":"Hay demasiada gente conectada. Prueba en un rato."}'); q.cola.put(None); time.sleep(0.5); return
        try:
            while True:
                a, b = lee(2); n = b & 127
                if n == 126: n, = struct.unpack('>H', lee(2))
                elif n == 127: n, = struct.unpack('>Q', lee(8))
                if not b & 128 or n > MAX_MENSAJE: break
                mk = lee(4); d = lee(n); k = (mk * (n // 4 + 1))[:n]; d = (int.from_bytes(d, 'big') ^ int.from_bytes(k, 'big')).to_bytes(n, 'big')
                if a & 15 == 8: break
                ya = int(time.monotonic()); n_seg = n_seg + 1 if ya == seg else 1; seg = ya
                if n_seg > MAX_RITMO: break
                if a & 15 == 9: q.manda(d, 10)
                elif a & 15 == 1: recibe(q, d.decode('utf-8', 'replace'))
        except (OSError, ValueError, struct.error): pass  # se fue o se cortó la wifi
        finally:
            se_va(q)
            try: q.cola.put_nowait(None)
            except queue.Full: pass  # el que escribe ya está fallando y acaba solo

class S(http.server.ThreadingHTTPServer): daemon_threads = True; request_queue_size = 128; allow_reuse_address = os.name != 'nt'
def servir(puerto, donde='0.0.0.0'): s = S((donde, puerto), H); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

if __name__ == '__main__':
    num = [int(a) for a in sys.argv[1:] if a.isdigit()]; puerto = num[0] if num else int(os.environ.get('PORT', 8792))
    try: servir(puerto)
    except OSError: sys.exit(f'El puerto {puerto} ya está en uso. ¿Está abierta otra ventana de Umbral por wifi?')
    if NUBE: threading.Event().wait()
    print(f'\n  UMBRAL POR WIFI\n\n  En cada teléfono, conectado a esta misma wifi, abre:\n\n      http://{mi_ip()}:{puerto}\n\n  Con los teléfonos como mandos, abre en el televisor:\n\n      http://{mi_ip()}:{puerto}/tele\n\n  Deja esta ventana abierta mientras jugáis. Para terminar, ciérrala.\n')
    if '--sin-abrir' not in sys.argv: webbrowser.open(f'http://localhost:{puerto}/entrar')
    try: threading.Event().wait()
    except KeyboardInterrupt: pass
