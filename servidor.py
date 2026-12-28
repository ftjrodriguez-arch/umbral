# servidor.py — Salas para jugar juntos: sirve el juego y reparte los mensajes entre los aparatos. Solo Python, sin instalar nada.
# En casa: servidor.py [puerto] [--sin-abrir]; solo lo ve quien esté en la misma wifi. En internet (Render): lo mismo, con PORT y ORIGENES en el entorno.
import base64, hashlib, http.server, ipaddress, itertools, json, os, queue, secrets, socket, struct, sys, threading, time, webbrowser
RAIZ = os.path.dirname(os.path.abspath(__file__))
PUBLICO = ('css', 'js', 'libs', 'datos', 'modelos', 'texturas', 'fotos', 'index.html', 'icono.svg', 'iconos', 'manifest.webmanifest', 'sw.js')  # lo demás de la carpeta no se enseña
MAX_GENTE, MAX_MENSAJE = 8, 16384

def mi_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s.connect(('192.0.2.1', 9)); return s.getsockname()[0]  # no envía nada: solo pregunta por qué tarjeta saldría
    except OSError: return '127.0.0.1'
    finally: s.close()

# ── Código QR mínimo: versión 2, corrección L, máscara 0. Caben 32 letras, de sobra para la dirección ──
def qr(texto):
    d = texto.encode(); assert len(d) <= 32; N = 25
    bits = '0100' + format(len(d), '08b') + ''.join(format(b, '08b') for b in d) + '0000'; bits += '0' * (-len(bits) % 8)
    dat = [int(bits[i:i + 8], 2) for i in range(0, len(bits), 8)][:34]; i = 0
    while len(dat) < 34: dat.append((236, 17)[i % 2]); i += 1
    ex, lg, x = [0] * 512, [0] * 256, 1
    for i in range(255): ex[i] = ex[i + 255] = x; lg[x] = i; x = x * 2 ^ (285 if x > 127 else 0)
    mul = lambda a, b: ex[lg[a] + lg[b]] if a and b else 0
    gen = [1]
    for i in range(10): gen = [(gen[j] if j < len(gen) else 0) ^ (mul(gen[j - 1], ex[i]) if j else 0) for j in range(len(gen) + 1)]
    r = dat + [0] * 10
    for i in range(34):
        c = r[i]
        for j, g in enumerate(gen): r[i + j] ^= mul(g, c)
    m = [[None] * N for _ in range(N)]
    def ojo(f, c, R):
        for y in range(-R, R + 1):
            for x in range(-R, R + 1):
                if 0 <= f + y < N and 0 <= c + x < N: k = max(abs(x), abs(y)); m[f + y][c + x] = int(k not in ((2, 4) if R == 4 else (1,)))
    for f, c in ((3, 3), (3, N - 4), (N - 4, 3)): ojo(f, c, 4)
    ojo(18, 18, 2)
    for i in range(8, N - 8): m[6][i] = m[i][6] = 1 - i % 2
    fmt = '111011111000100'  # nivel L, máscara 0
    una = [(8, c) for c in (0, 1, 2, 3, 4, 5, 7, 8)] + [(f, 8) for f in (7, 5, 4, 3, 2, 1, 0)]
    otra = [(N - 1 - i, 8) for i in range(7)] + [(8, N - 8 + i) for i in range(8)]
    for sitio in (una, otra):
        for (f, c), b in zip(sitio, fmt): m[f][c] = int(b)
    m[N - 8][8] = 1
    flujo = iter(''.join(format(b, '08b') for b in dat + r[34:]) + '0' * 7); c = N - 1; sube = True
    while c > 0:
        if c == 6: c -= 1
        for f in (range(N - 1, -1, -1) if sube else range(N)):
            for x in (c, c - 1):
                if m[f][x] is None: m[f][x] = int(next(flujo)) ^ ((f + x) % 2 == 0)
        c -= 2; sube = not sube
    return m

def pagina(url):
    m = qr(url); n = len(m) + 8; cuadros = ''.join(f'M{x + 4} {y + 4}h1v1h-1z' for y, f in enumerate(m) for x, v in enumerate(f) if v)
    return f'''<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Umbral por wifi</title>
<style>body{{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;background:#100b16;color:#f5f1ea;font:700 22px system-ui;text-align:center}}svg{{width:min(60vh,80vw);background:#fff}}b{{font-size:1.7em;color:#ffc24b}}p{{margin:0;max-width:32em}}small{{font-weight:400}}</style>
<p>Con cada teléfono en la misma wifi, apunta la cámara aquí:</p><svg viewBox="0 0 {n} {n}" shape-rendering="crispEdges" role="img" aria-label="Código QR con la dirección"><path d="{cuadros}"/></svg><p>o escribe en su navegador</p><b>{url}</b>
<p><small>Deja este ordenador encendido y la ventana negra abierta mientras jugáis.</small></p></html>'''.encode()

# ── Salas. El servidor no sabe de carreras: enseña a cada uno las salas de su misma red, numera, avisa de quién está y reparte ──
NUBE = bool(os.environ.get('RENDER') or os.environ.get('UMBRAL_NUBE'))  # publicado en internet, detrás de un intermediario que dice la dirección real
ORIGENES = set(os.environ.get('ORIGENES', '').split())  # otras webs desde las que se puede entrar (la del juego publicado)
MAX_CONEX, MAX_RED, MAX_RITMO, LETRAS = 300, 40, 150, 'ABCDEFGHJKMNPQRSTUVWXYZ'  # sin I, L ni O: se confunden al dictar el código
REPARTE = {'e', 'tr', 'tiro', 'roto', 'meta', 'fin', 'duerme', 'fuera', 'rtc'}
CERROJO, TODOS, SALAS, SERIE = threading.RLock(), {}, {}, itertools.count(1)

def red_de(ip):
    if not NUBE: return 'casa'
    try: d = ipaddress.ip_address(ip)
    except ValueError: return ip
    return str(d) if d.version == 4 else str(ipaddress.ip_network((d, 64), False))

class Sala:
    def __init__(s, codigo, red): s.codigo, s.red, s.gente, s.faltan = codigo, red, {}, None; SALAS[codigo] = s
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
    t = json.dumps({'t': 'salas', 'l': [{'c': x.codigo, 'nombre': next(iter(x.gente.values())).ficha['nombre'], 'n': len(x.gente)} for x in SALAS.values() if x.red == red and x.gente]}, ensure_ascii=False)
    for q in list(TODOS.values()):
        if q.red == red and not q.sala: q.manda(t)
def llega(q):
    with CERROJO:
        if len(TODOS) >= MAX_CONEX or sum(x.red == q.red for x in TODOS.values()) >= MAX_RED: return False
        q.id = next(SERIE); TODOS[q.id] = q; q.manda(json.dumps({'t': 'hola', 'id': q.id})); anuncia(q.red); return True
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
        if t in ('crea', 'entra', 'soy'): q.ficha = {'nombre': str(m.get('nombre', ''))[:12].strip() or f'Piloto {q.id}', 'coche': str(m.get('coche', ''))[:20]}
        if t in ('crea', 'entra'):
            q.intentos += 1
            if q.intentos > 30: return q.cierra()  # nadie se equivoca tanto: está probando códigos
            c = str(m.get('c', '')).upper()
            if t == 'crea':
                while not c or c in SALAS: c = ''.join(secrets.choice(LETRAS) for _ in range(4))
            elif c not in SALAS and not (m.get('otra') and len(c) == 4 and set(c) <= set(LETRAS)): return q.manda(json.dumps({'t': 'nosala', 'm': 'No hay ninguna sala con ese código.'}))
            return entra(q, SALAS.get(c) or Sala(c, q.red))  # «otra»: vuelve quien perdió la conexión, y su sala pudo cerrarse mientras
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
    def __init__(s, con, red):
        s.con, s.red, s.id, s.ficha, s.sala, s.intentos, s.cola = con, red, 0, None, None, 0, queue.Queue(300)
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
        if s.path == '/': s.send_response(302); s.send_header('Location', '/index.html?wifi'); s.send_header('Content-Length', '0'); s.end_headers(); return
        real = os.path.relpath(s.translate_path(s.path), RAIZ).replace(os.sep, '/')
        if real.split('/')[0] not in PUBLICO: return s.send_error(404)
        super().do_GET() if s.command == 'GET' else super().do_HEAD()
    def enlace(s):
        clave, origen = s.headers.get('Sec-WebSocket-Key'), s.headers.get('Origin', '')
        if not clave or origen not in ORIGENES and origen.split('//')[-1] != s.headers.get('Host'): return s.send_error(403)  # otra página abierta en el teléfono no puede entrar en las salas
        s.send_response(101); s.send_header('Upgrade', 'websocket'); s.send_header('Connection', 'Upgrade')
        s.send_header('Sec-WebSocket-Accept', base64.b64encode(hashlib.sha1((clave + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()); s.end_headers(); s.close_connection = True
        s.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); s.connection.settimeout(20)
        ip = s.headers.get('CF-Connecting-IP') or s.headers.get('X-Forwarded-For', '').split(',')[0].strip() if NUBE else ''
        q = Enlace(s.connection, red_de(ip)); lee, seg, n_seg = s.rfile.read, 0, 0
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
    print(f'\n  UMBRAL POR WIFI\n\n  En cada teléfono, conectado a esta misma wifi, abre:\n\n      http://{mi_ip()}:{puerto}\n\n  Deja esta ventana abierta mientras jugáis. Para terminar, ciérrala.\n')
    if '--sin-abrir' not in sys.argv: webbrowser.open(f'http://localhost:{puerto}/entrar')
    try: threading.Event().wait()
    except KeyboardInterrupt: pass
