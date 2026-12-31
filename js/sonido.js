// sonido.js — Todo sintetizado con Web Audio: motor, viento, efectos, ambiente y música.
export function crearSonido(ajustes) {
  let A = ajustes, ac = null, G, motores = [], ambiente = null, temaPendiente = null, musicaOn = false, temaMus = 'ciudad', reloj = null, paso = 0, siguiente = 0, mudo = false, ultimoEf = {};
  const vol = () => A?.sonido || { general: 0.8, motor: 0.7, efectos: 0.8, musica: 0.35 };
  const nodo = (tipo, props = {}, destino) => {
    const n = ac[tipo]();
    for (const [k, v] of Object.entries(props)) if (n[k] instanceof AudioParam) n[k].value = v; else n[k] = v;
    if (destino) n.connect(destino);
    return n;
  };
  const gan = (v, destino) => nodo('createGain', { gain: v }, destino);
  const filtro = (type, frequency, Q, destino) => nodo('createBiquadFilter', { type, frequency, Q }, destino);
  const osc = (type, frequency, destino) => { const o = nodo('createOscillator', { type, frequency }, destino); o.start(); return o; };
  const bucleRuido = (destino) => { const s = nodo('createBufferSource', { buffer: G.ruido, loop: true }, destino); s.start(); return s; };
  const lleva = (p, v, tc = 0.05) => p.setTargetAtTime(v, ac.currentTime, tc);

  function despertar() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    G = {};
    // tope suave: recto hasta 0,7 y de ahí se dobla; con ráfaga, explosión y choque a la vez nada pasa de 0,92
    const tope = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, y = Math.abs(x); tope[i] = y < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((y - 0.7) / 0.28)); }
    const comp = nodo('createDynamicsCompressor', { threshold: -14, ratio: 6 }, gan(0.82, nodo('createWaveShaper', { curve: tope }, ac.destination))); // margen: con trueno, explosión y ráfaga a la vez el pico pasaba de 1
    G.general = gan(0, comp); G.apaga = gan(1, G.general); G.motor = gan(0, G.apaga); G.efectos = gan(0, G.general); G.musica = gan(0, G.general); // apaga: el motor se agacha un instante cuando disparan cerca
    G.ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = G.ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // reverberación del túnel: ruido que decae
    const imp = ac.createBuffer(2, ac.sampleRate * 1.4, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const b = imp.getChannelData(c); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * (1 - i / b.length) ** 3; }
    G.eco = gan(0, G.general);
    const rev = nodo('createConvolver', { buffer: imp }, G.eco);
    G.motor.connect(rev); G.efectos.connect(rev);

    ajustar(A);
    if (temaPendiente) poneAmbiente(temaPendiente);
    if (musicaOn) musica(true);
  }

  // Motor. Una onda por tipo (datos/motores.json) que dura un ciclo entero, dos vueltas del cigüeñal: sus armónicos son las explosiones de cada cilindro y lo que no es parejo entre ellas.
  // Dos bancadas algo desafinadas, el ruido de los gases al compás de la onda, saturación con carga y dos resonancias del escape. Turbo aparte
  function crearMotor(lado, tipo) {
    const suena = []; // lo que hay que parar al cambiar de motor
    const donde = lado && ac.createStereoPanner ? nodo('createStereoPanner', { pan: lado }, G.motor) : G.motor, sal = gan(0, donde), f = filtro('lowpass', 600, 0.9, sal);
    const r2 = nodo('createBiquadFilter', { type: 'peaking', frequency: tipo.cuerpo[1], Q: 1.1, gain: 6 }, f), r1 = nodo('createBiquadFilter', { type: 'peaking', frequency: tipo.cuerpo[0], Q: 0.9, gain: 7 }, r2);
    const curva = new Float32Array(257); for (let i = 0; i < 257; i++) curva[i] = Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2); const sat = nodo('createWaveShaper', { curve: curva }, r1), empuje = gan(0.6, sat);
    const n = Math.max(...Object.keys(tipo.orden).map(Number)), re = new Float32Array(n + 1), im = new Float32Array(n + 1); for (const [k, a] of Object.entries(tipo.orden)) { const fase = k * k * 0.7; re[k] = a * Math.cos(fase); im[k] = a * Math.sin(fase); } // con todas las fases iguales sonaría a zumbador
    const onda = ac.createPeriodicWave(re, im), banda = (g) => { const o = nodo('createOscillator', {}, gan(g, empuje)); o.setPeriodicWave(onda); o.start(); suena.push(o); return o; }, o1 = banda(0.62), o2 = banda(0.38);
    const gases = gan(0, r1), fr = filtro('bandpass', 500, 0.7, gases); suena.push(bucleRuido(fr)); const compas = gan(tipo.ruido * 0.8, gases.gain); o1.connect(compas);
    const silba = tipo.turbo ? gan(0, sal) : null, st = silba && osc('sine', 3000, silba), sr = silba && filtro('bandpass', 5000, 6, silba); if (sr) suena.push(st, bucleRuido(sr));
    const viento = gan(0, donde), fv = filtro('bandpass', 700, 0.6, viento); suena.push(bucleRuido(fv));
    return { tipo, suena, sal, f, empuje, o1, o2, gases, fr, silba, st, viento, fv, donde };
  }

  function ajustar(a) {
    A = a;
    if (!ac) return;
    const v = vol();
    lleva(G.general.gain, mudo ? 0 : v.general * (bajo ? 0.4 : 1)); lleva(G.motor.gain, v.motor * 0.55); lleva(G.efectos.gain, v.efectos); lleva(G.musica.gain, v.musica * 0.5);
  }

  // caja: la de nucleo/motor.js, ya puesta al día en este cuadro; null apaga (menús)
  function motor(caja, tipo, velocidad = 0, enTunel = false, lado = 0) {
    if (!ac) return;
    if (!caja) { for (const m of Object.values(motores)) { lleva(m.sal.gain, 0, 0.2); lleva(m.viento.gain, 0, 0.2); } lleva(G.eco.gain, 0, 0.3); return; }
    let m = motores[lado + 1]; if (m?.tipo !== tipo) { if (m) { const v = m; lleva(v.sal.gain, 0, 0.05); lleva(v.viento.gain, 0, 0.05); setTimeout(() => { for (const n of v.suena) { n.stop(); n.disconnect(); } v.donde === G.motor || v.donde.disconnect(); v.sal.disconnect(); v.viento.disconnect(); }, 500); } m = motores[lado + 1] = crearMotor(lado * 0.6, tipo); } // lado: 0 en el centro; -1 y 1, uno por jugador
    for (const i in motores) if (+i === 1 !== !lado) { lleva(motores[i].sal.gain, 0, 0.1); lleva(motores[i].viento.gain, 0, 0.1); } // o el del centro o los de los lados: al acabar un duelo queda una sola vista
    const { rpm, carga } = caja, ciclo = Math.max(1, rpm * tipo.corte / 120), t = ac.currentTime, corta = caja.corta > 0, g = carga * (0.6 + 0.4 * rpm);
    lleva(m.o1.frequency, ciclo, 0.012); lleva(m.o2.frequency, ciclo * 1.004, 0.012);
    lleva(m.empuje.gain, 0.45 + g * 0.9, 0.025); lleva(m.f.frequency, 320 + tipo.brillo * (0.25 * rpm + 0.95 * g), 0.03); // con gas, el escape se abre; al soltar, suena sordo
    lleva(m.gases.gain, tipo.ruido * (0.12 + 0.45 * g), 0.03); lleva(m.fr.frequency, 300 + rpm * 1500);
    lleva(m.sal.gain, (tipo.ralenti ? 1 : Math.min(1, rpm * 4)) * (tipo.nivel ?? 1) * (corta ? 0.08 : 0.24 + 0.1 * rpm + 0.22 * g), corta ? 0.012 : 0.03);
    if (m.silba) { lleva(m.silba.gain, tipo.turbo * 0.05 * caja.presion ** 2, 0.05); lleva(m.st.frequency, 2200 + 5200 * caja.presion, 0.08); if (caja.soplo) { soplo(m.donde, t, 0.32, 5200, 1100, 0.28 * tipo.turbo * caja.soplo, 'bandpass', 1.6); nota(m.donde, t, 0.2, 3400, 1300, 0.04 * tipo.turbo, 'sine'); } }
    if (caja.cambio === 'sube' && tipo.petardeo) soplo(m.donde, t + tipo.cambio * 0.6, 0.09, 1300, 160, 0.5 * tipo.petardeo * rpm, 'lowpass', 2); // el estallido del escape al volver el gas
    else if (carga < 0.05 && !corta && rpm > 0.5 && Math.random() < tipo.petardeo * 0.09) soplo(m.donde, t, 0.05 + Math.random() * 0.04, 900 + Math.random() * 900, 140, 0.28 * tipo.petardeo * Math.random(), 'lowpass', 3); // y al soltarlo, petardea
    lleva(m.viento.gain, Math.min(0.55, (velocidad / 90) ** 2) * 0.8, 0.15); lleva(m.fv.frequency, 300 + velocidad * 12, 0.15);
    lleva(G.eco.gain, enTunel ? 0.7 : 0, 0.15);
  }

  // Soplo de ruido filtrado y nota con barrido: con eso se hacen todos los efectos
  function soplo(dest, t, dur, f0, f1, v, tipo = 'bandpass', Q = 1) {
    const g = gan(0, dest), f = filtro(tipo, f0, Q, g), s = nodo('createBufferSource', { buffer: G.ruido, loop: true }, f);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.start(t, Math.random()); s.stop(t + dur);
  }
  function nota(dest, t, dur, f0, f1, v, tipo = 'sine') {
    const g = gan(0, dest), o = nodo('createOscillator', { type: tipo }, g);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // Motor cohete: chasquido de encendido, golpe grave, rugido de gases que se aleja (el filtro se cierra) y crepitar. Sin notas que suban o bajen: eso es lo que suena a juguete. fuerza: 1 misil, 1.4 tierra-aire
  function cohete(d, t, dur, fuerza = 1) {
    soplo(d, t, 0.05, 9000, 2500, 2.6 * fuerza, 'highpass'); soplo(d, t, 0.16, 5200, 700, 2.8 * fuerza, 'lowpass'); nota(d, t, 0.3, 95, 38, 1.1 * fuerza); nota(d, t, 0.22, 210, 70, 0.7 * fuerza, 'triangle'); // encendido: seco y con pegada
    const cae = (u) => u < 0.45 ? 1 : 0.001 ** ((u - 0.45) / 0.55), rugir = (du, f0, f1, v, tipo, Q) => { const g = gan(0, d), f = filtro(tipo, f0, Q, g), s = nodo('createBufferSource', { buffer: G.ruido, loop: true }, f), a = t + 0.03; f.frequency.setValueAtTime(f0, a); f.frequency.exponentialRampToValueAtTime(f1, a + du); g.gain.setValueAtTime(v, a); g.gain.setValueAtTime(v, a + du * 0.45); g.gain.exponentialRampToValueAtTime(0.001, a + du); s.start(a, Math.random()); s.stop(a + du); }; // el motor empuja a fondo casi la mitad del tiempo y luego se aleja
    rugir(dur, 3400, 240, 2.3 * fuerza, 'lowpass', 0.7); rugir(dur * 0.85, 900, 260, 1.9 * fuerza, 'bandpass', 0.6); rugir(dur * 0.6, 2600, 1100, 0.9 * fuerza, 'bandpass', 0.8); // ancho, y con medios para el altavoz de un teléfono
    for (let i = 0, n = 11 * dur; i < n; i++) { const u = (i + Math.random()) / n; soplo(d, t + 0.06 + u * dur * 0.9, 0.035 + Math.random() * 0.03, 3800 + Math.random() * 3000, 1200, 1.1 * fuerza * cae(u), 'bandpass', 1.2); } // crepitar de los gases: se apaga con el rugido, nunca queda suelto
  }
  const EF = {
    derrape: (d, t) => soplo(d, t, 0.25, 1900, 1500, 0.22, 'bandpass', 7),
    choque: (d, t) => { soplo(d, t, 0.3, 1400, 120, 0.9, 'lowpass'); nota(d, t, 0.22, 110, 40, 0.7, 'triangle'); },
    nitro: (d, t) => { soplo(d, t, 0.9, 300, 4200, 0.5); nota(d, t, 0.6, 90, 260, 0.2, 'sawtooth'); },
    ametralladora: (d, t) => { soplo(d, t, 0.09, 6000, 900, 2.4, 'lowpass'); soplo(d, t, 0.025, 7000, 3000, 2, 'highpass'); nota(d, t, 0.08, 320, 80, 1.1, 'square'); }, // seca: chasquido, golpe y nada de cola
    riel: (d, t) => { nota(d, t, 0.45, 2600, 90, 0.4, 'sawtooth'); soplo(d, t, 0.3, 6000, 800, 0.5, 'highpass'); },
    lanzallamas: (d, t) => soplo(d, t, 0.22, 900, 300, 0.35, 'lowpass'),
    misil: (d, t) => cohete(d, t, 1.6), // la explosión es la del impacto
    enjambre: (d, t) => { for (let i = 0; i < 6; i++) { const u = t + i * 0.075; soplo(d, u, 0.04, 8000, 2500, 1.8, 'highpass'); soplo(d, u, 0.5, 3000, 320, 1.7, 'lowpass', 0.7); soplo(d, u, 0.35, 1000, 300, 1.2, 'bandpass', 0.6); nota(d, u, 0.16, 150, 55, 0.6, 'triangle'); } }, // seis cohetes pequeños en ristra
    listo: (d, t) => { nota(d, t, 0.12, 1047, 1047, 1.4, 'triangle'); nota(d, t + 0.09, 0.4, 1568, 1568, 1.6, 'triangle'); }, // arma recargada
    tierraaire: (d, t) => { soplo(d, t, 0.09, 1600, 300, 2.2, 'lowpass'); nota(d, t, 0.14, 130, 60, 0.9); cohete(d, t + 0.11, 2.6, 1.4); }, // sale del tubo con un golpe de gas y enciende en el aire
    fijando: (d, t) => nota(d, t, 0.05, 1500, 1500, 0.14, 'square'), fijado: (d, t) => { for (let i = 0; i < 3; i++) nota(d, t + i * 0.07, 0.055, 2300, 2300, 0.2, 'square'); }, // tierra-aire: buscando, y ya lo tiene
    pulso: (d, t) => { nota(d, t, 0.7, 500, 35, 0.7); nota(d, t, 0.5, 1000, 70, 0.2, 'square'); },
    escudo: (d, t) => { nota(d, t, 0.6, 300, 900, 0.25, 'triangle'); nota(d, t + 0.05, 0.6, 450, 1350, 0.18); },
    mina: (d, t) => { nota(d, t, 0.08, 900, 900, 0.25, 'square'); nota(d, t + 0.12, 0.08, 1200, 1200, 0.25, 'square'); },
    sirena: (d, t) => { for (let i = 0; i < 4; i++) nota(d, t + i * 0.34, 0.32, i % 2 ? 392 : 523, i % 2 ? 370 : 494, 0.3, 'sawtooth'); soplo(d, t, 2.4, 160, 60, 0.9, 'lowpass'); },
    aceite: (d, t) => soplo(d, t, 0.35, 700, 120, 0.5, 'lowpass', 6),
    explosion: (d, t) => { soplo(d, t, 1.1, 2400, 60, 1, 'lowpass'); nota(d, t, 0.6, 90, 28, 0.9); },
    impacto: (d, t) => { soplo(d, t, 0.09, 4000, 900, 0.4); nota(d, t, 0.1, 340, 120, 0.3, 'square'); },
    bloqueado: (d, t) => nota(d, t, 0.3, 1300, 700, 0.3, 'triangle'),
    destruido: (d, t) => { EF.explosion(d, t); nota(d, t + 0.1, 0.9, 200, 30, 0.5, 'sawtooth'); },
    // chasquidos y retumbo medio, además del grave: un móvil no reproduce nada por debajo de unos 200 Hz
    trueno: (d, t) => { for (let i = 0; i < 6; i++) soplo(d, t + i * 0.07 + Math.random() * 0.05, 0.16 + i * 0.05, 5200 - i * 600, 500, 0.95 - i * 0.1, 'lowpass'); soplo(d, t + 0.1, 3.8, 1500, 130, 0.9, 'bandpass', 0.5); soplo(d, t + 0.9 + Math.random() * 0.4, 1.8, 900, 160, 0.6, 'bandpass', 0.6); soplo(d, t + 0.08, 3.6, 420, 45, 0.8, 'lowpass'); for (let i = 0; i < 4; i++) nota(d, t + i * 0.28 + Math.random() * 0.2, 1.1, 62 - i * 7, 24, 0.5 - i * 0.09); },
    truenoLejos: (d, t) => { soplo(d, t, 4.2, 620, 120, 0.75, 'bandpass', 0.5); soplo(d, t + 1.1 + Math.random() * 0.5, 2.2, 480, 140, 0.5, 'bandpass', 0.6); soplo(d, t, 4.2, 190, 38, 0.8, 'lowpass'); nota(d, t + 0.5, 1.6, 44, 22, 0.35); },
    salpica: (d, t) => { soplo(d, t, 0.5, 2200, 380, 1.3, 'bandpass', 0.7); soplo(d, t + 0.05, 0.3, 6000, 2500, 0.35, 'highpass'); },
    casi: (d, t) => soplo(d, t, 0.35, 3500, 350, 0.45, 'bandpass', 2.5),
    abre: (d, t) => { nota(d, t, 0.45, 2600, 320, 0.25, 'sine'); soplo(d, t + 0.05, 0.22, 7000, 900, 1.1, 'highpass'); soplo(d, t + 0.12, 0.8, 90, 2600, 0.8, 'bandpass', 3); for (const [i, h] of [110, 165, 277].entries()) nota(d, t + 0.14 + i * 0.03, 0.9, h, h * 1.9, 0.16, 'sawtooth'); }, // portal: un punto, el desgarro y el zumbido
    portal: (d, t) => { nota(d, t, 0.5, 70, 620, 0.55); soplo(d, t, 0.35, 250, 6500, 0.9, 'bandpass', 1.5); soplo(d, t + 0.3, 1.7, 2600, 320, 0.75, 'bandpass', 0.8); nota(d, t + 0.02, 0.9, 880, 110, 0.18, 'triangle'); }, // cruzarlo y el aire de la caída
    cruce: (d, t) => { soplo(d, t, 1.8, 120, 7000, 0.45, 'bandpass', 2); for (const [i, h] of [220, 330, 440, 660].entries()) nota(d, t + i * 0.09, 1.6, h, h * 1.5, 0.14, 'triangle'); },
    marca: (d, t) => { nota(d, t, 0.06, 1320, 1320, 0.22, 'square'); nota(d, t + 0.08, 0.09, 1760, 1760, 0.22, 'square'); }, // la mira ya tiene a alguien
    moneda: (d, t) => { nota(d, t, 0.05, 1480, 1480, 0.2, 'square'); nota(d, t + 0.05, 0.16, 1980, 1980, 0.2, 'square'); },
    caja: (d, t) => { for (const [i, h] of [523, 784, 1047, 1568].entries()) nota(d, t + i * 0.055, 0.2, h, h, 0.24, 'triangle'); soplo(d, t, 0.4, 900, 5200, 0.3, 'bandpass', 1.4); },
    cuenta: (d, t) => nota(d, t, 0.18, 440, 440, 0.35, 'square'),
    salida: (d, t) => nota(d, t, 0.6, 880, 880, 0.4, 'square'),
    victoria: (d, t) => { for (const [i, h, l] of [[0, 392, 0.22], [1, 523, 0.22], [2, 659, 0.22], [3, 784, 0.5], [5, 659, 0.22], [6, 1047, 1.6]]) for (const k of [1, 1.26, 0.5]) nota(d, t + i * 0.13, l * 1.6, h * k, h * k, k === 1 ? 0.3 : 0.13, 'sawtooth'); soplo(d, t + 0.5, 2.6, 900, 1700, 0.3, 'bandpass', 0.6); },
    menu: (d, t) => nota(d, t, 0.06, 700, 900, 0.15, 'triangle'),
    comprar: (d, t) => { nota(d, t, 0.1, 660, 660, 0.25, 'triangle'); nota(d, t + 0.09, 0.2, 990, 990, 0.25, 'triangle'); }
  };
  const AGACHA = { ametralladora: [0.35, 0.18], misil: [0.25, 1.2], enjambre: [0.3, 0.8], tierraaire: [0.22, 1.8], listo: [0.55, 0.35] }; // a cuánto baja el motor y cuánto rato
  let agachadoHasta = 0;
  // Derrumbes: el estruendo llega más tarde, más flojo y más sordo cuanto más lejos. Tope de voces para no saturar
  const ROMPE = {
    crujido: [1.2, (d, t) => { for (let i = 0; i < 5; i++) soplo(d, t + i * 0.09 + Math.random() * 0.06, 0.07, 3400 - i * 300, 900, 0.9, 'bandpass', 3); nota(d, t, 0.8, 150, 55, 0.35, 'sawtooth'); }],
    impacto: [2.6, (d, t) => { soplo(d, t, 0.25, 2600, 200, 1, 'lowpass'); nota(d, t, 0.7, 90, 26, 0.9); soplo(d, t + 0.08, 2.4, 380, 45, 0.9, 'lowpass'); for (let i = 0; i < 7; i++) soplo(d, t + 0.2 + i * 0.17 + Math.random() * 0.1, 0.09, 2400 - i * 220, 500, 0.45, 'bandpass', 2); }],
    boom: [3, (d, t) => { EF.explosion(d, t); soplo(d, t + 0.1, 2.8, 520, 40, 1, 'lowpass'); for (let i = 0; i < 6; i++) soplo(d, t + 0.35 + i * 0.2, 0.1, 3000 - i * 300, 600, 0.4, 'bandpass', 2); }],
    agua: [2.4, (d, t) => { soplo(d, t, 0.5, 300, 3200, 0.9, 'bandpass', 0.6); soplo(d, t + 0.25, 2, 2800, 260, 0.9, 'lowpass'); nota(d, t, 0.9, 70, 30, 0.6); }],
    hielo: [2, (d, t) => { for (let i = 0; i < 6; i++) { soplo(d, t + i * 0.08, 0.06, 7000 - i * 500, 3000, 0.8, 'highpass'); nota(d, t + i * 0.08, 0.14, 2200 - i * 210, 700, 0.18, 'triangle'); } soplo(d, t + 0.15, 1.6, 600, 60, 0.8, 'lowpass'); }],
    quiebro: [1, (d, t) => { soplo(d, t, 0.12, 9000, 4000, 1.4, 'highpass'); for (let i = 0; i < 9; i++) nota(d, t + i * 0.025 + Math.random() * 0.03, 0.22, 3600 - Math.random() * 2000, 900, 0.22, 'triangle'); nota(d, t, 0.45, 130, 35, 0.8); }],
  };
  let voces = 0;
  function derrumbe(que, dist = 0, pan = 0) {
    if (!ac || !ROMPE[que] || voces >= 4 && dist > 40 || voces >= 6) return;
    const v = Math.min(1, 1.15 - dist / 300); if (!(v > 0.05)) return;
    const t = ac.currentTime + Math.min(0.7, dist / 343), g = gan(v, G.efectos), f = filtro('lowpass', 500 + 11000 * Math.max(0, 1 - dist / 220) ** 2, 0.5, g), p = ac.createStereoPanner ? nodo('createStereoPanner', { pan }, f) : f;
    voces++; ROMPE[que][1](p, t); setTimeout(() => { voces--; g.disconnect(); }, ROMPE[que][0] * 1000 + 900);
  }
  function efecto(nombre, volumen = 1, pan = 0) {
    if (!ac || !EF[nombre] || !(volumen > 0.02)) return;
    const t = ac.currentTime;
    if (t - (ultimoEf[nombre] || 0) < 0.04) return; // no apilar el mismo sonido
    ultimoEf[nombre] = t;
    const a = volumen > 0.7 && AGACHA[nombre]; // solo lo propio y lo de al lado
    if (a && t + a[1] >= agachadoHasta) { const p = G.apaga.gain; agachadoHasta = t + a[1]; p.cancelScheduledValues(t); p.setTargetAtTime(a[0], t, 0.01); p.setTargetAtTime(1, agachadoHasta, 0.12); }
    const g = gan(Math.min(1, volumen), G.efectos);
    const p = ac.createStereoPanner ? nodo('createStereoPanner', { pan: Math.max(-1, Math.min(1, pan)) }, g) : g;
    EF[nombre](p, t);
    setTimeout(() => g.disconnect(), 5000);
  }

  // El mar de «Islandia Profunda»: arriba viento y cascada; en el tubo, agua sorda y cantos de ballena. Cada llamada dura poco: si dejan de llegar, se calla solo
  let mr = null;
  function mar(o) {
    if (!ac || !o) return;
    const t = ac.currentTime;
    if (!mr) {
      const capa = (tipo, f, Q) => { const g = gan(0, G.efectos); bucleRuido(filtro(tipo, f, Q, g)); return g; }, voz = gan(1, G.efectos), eco = nodo('createDelay', { delayTime: 0.62, maxDelayTime: 1 }), lp = filtro('lowpass', 1100, 0.5, eco), vuelve = gan(0.48, lp);
      voz.connect(lp); eco.connect(vuelve); eco.connect(G.efectos);
      mr = { hondo: capa('lowpass', 260, 0.7), viento: capa('bandpass', 520, 0.5), cae: capa('bandpass', 1500, 0.4), voz, canto: 0, fuerte: 0, salto: o.salto, n: 0 };
    }
    const pon = (g, v) => { const p = g.gain; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.15); p.setTargetAtTime(0, t + 0.5, 0.2); };
    pon(mr.hondo, 0.5 * o.agua); pon(mr.viento, 0.2 * (1 - o.agua)); pon(mr.cae, 0.34 * o.cascada);
    const cerca = o.agua > 0.5 && o.cerca > 0.45;
    if (cerca && t > mr.fuerte) { mr.fuerte = t + 7; mr.canto = t + 4.5; ballena(t, 1.05); }
    else if (o.agua > 0.5 && t > mr.canto) { mr.canto = t + 3.5 + Math.random() * 3; ballena(t, 0.75 + 0.4 * o.cerca); }
    if (o.salto !== mr.salto) { mr.salto = o.salto; derrumbe('agua', 45); efecto('salpica', 1); }
  }
  // Un canto: tres frases que resbalan de tono, con temblor, su octava y el eco del fondo
  function ballena(t, fuerza) {
    const FRASES = [[[190, 420, 1.3], [420, 300, 0.9], [240, 150, 1.6]], [[520, 260, 1.8], [260, 340, 0.8], [330, 170, 1.4]], [[160, 200, 0.7], [200, 620, 1.1], [600, 380, 1.7]]][mr.n++ % 3];
    for (const [f0, f1, dur] of FRASES) {
      const g = gan(0, mr.voz), trem = osc('sine', 5.5), hon = gan(f0 * 0.018, null);
      trem.connect(hon);
      for (const [k, v, tipo] of [[1, 0.2, 'triangle'], [2.01, 0.06, 'sine'], [0.5, 0.12, 'sine']]) { const o = ac.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(f0 * k, t); o.frequency.exponentialRampToValueAtTime(f1 * k, t + dur); hon.connect(o.frequency); o.connect(gan(v, g)); o.start(t); o.stop(t + dur + 0.5); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza, t + dur * 0.3); g.gain.setValueAtTime(fuerza, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur + 0.45);
      trem.stop(t + dur + 0.5); setTimeout(() => g.disconnect(), (dur + 3) * 1000);
      t += dur * 0.85;
    }
  }

  // [filtro, frecuencia, volumen, ritmo del vaivén (Hz), ave/goteo: frecuencia, probabilidad por segundo]
  const AMB = { tokio: ['bandpass', 1500, 0.12, 0.16, 300, 0.3], tokioAlba: ['lowpass', 700, 0.2, 0.12, 240, 0.25], kioto: ['bandpass', 2600, 0.1, 0.16, 900, 0.3], kiotoNoche: ['bandpass', 3800, 0.08, 0.3, 2400, 0.7], derrumbe: ['lowpass', 240, 0.55, 0.3, 55, 0.5], finmar: ['lowpass', 700, 0.5, 0.16, 0, 0], selva: ['bandpass', 4200, 0.1, 0.4, 2300, 0.8], finhielo: ['bandpass', 640, 0.3, 0.13, 1500, 0.2], reves: ['bandpass', 1400, 0.1, 0.11, 330, 0.25], costa: ['lowpass', 600, 0.22, 0.12, 1800, 0.25], ciudad: ['highpass', 3000, 0.09, 0.3, 220, 0.2], nieve: ['bandpass', 500, 0.35, 0.17, 0, 0],
    ruinas: ['lowpass', 260, 0.5, 0.32, 62, 0.45], desierto: ['bandpass', 900, 0.2, 0.09, 0, 0], volcan: ['lowpass', 140, 0.6, 0.4, 70, 0.5], galaxia: ['lowpass', 110, 0.6, 0.13, 55, 0.35], luna: ['lowpass', 85, 0.4, 0.05, 0, 0], abismo: ['lowpass', 260, 0.45, 0.07, 620, 0.35], puerto: ['bandpass', 420, 0.3, 0.11, 2400, 0.12], puertoNoche: ['bandpass', 380, 0.26, 0.1, 900, 0.2] };
  function poneAmbiente(tema) {
    temaPendiente = tema;
    if (!ac) return;
    if (ambiente) {
      if (ambiente.tema === tema) return;
      const v = ambiente; clearInterval(v.id); lleva(v.g.gain, 0, 0.4); setTimeout(() => { v.s.stop(); v.l.stop(); v.g.disconnect(); }, 2000); ambiente = null;
    }
    const c = AMB[tema];
    if (!c) return;
    const g = gan(0, G.efectos), mece = gan(1, g), f = filtro(c[0], c[1], 1.2, mece), s = bucleRuido(f), l = osc('sine', c[3]), prof = gan(0.6, mece.gain);
    l.connect(prof); lleva(g.gain, c[2], 0.6);
    const id = setInterval(() => { if (c[4] && ac.state === 'running' && Math.random() < c[5]) nota(g, ac.currentTime, 0.25, c[4], c[4] * (tema === 'volcan' ? 0.5 : 1.35), 0.3); }, 1000);
    ambiente = { tema, g, s, l, id };
  }

  // Lluvia: un siseo continuo que sube y baja con lo que cae; dentro del coche suena más sordo
  let lluv = null;
  function lluvia(f, dentro) {
    if (!ac || !lluv && f < 0.01) return;
    if (!lluv) { const g = gan(0, G.efectos), q = filtro('lowpass', 7000, 0.4, g), h = filtro('highpass', 500, 0.4, q); bucleRuido(h); lluv = { g, q }; }
    lleva(lluv.g.gain, f * 0.2, 0.4); lleva(lluv.q.frequency, dentro ? 1400 : 7000, 0.2);
  }

  // Misiles tierra-aire en vuelo: un solo silbido con su propulsor, por muchos que haya, desde que salen hasta que estallan. v: 0 calla; alto: metros sobre la vía (sube al trepar y cae con él)
  let silb = null;
  function silbido(v, pan = 0, alto = 1) {
    if (!ac || !silb && !v) return;
    if (!silb) { const p = ac.createStereoPanner ? nodo('createStereoPanner', {}, G.efectos) : G.efectos, g = gan(0, p), q = filtro('bandpass', 900, 3, gan(1.5, g)), o = osc('sine', 900, gan(0.1, g)); bucleRuido(q); bucleRuido(filtro('bandpass', 420, 0.8, gan(0.5, g))); silb = { p, g, q, o }; }
    lleva(silb.g.gain, v, v ? 0.05 : 0.02); if (!v) return; if (silb.p.pan) lleva(silb.p.pan, pan); const f = 800 + 90 * alto; lleva(silb.q.frequency, f); lleva(silb.o.frequency, f);
  }

  // Música: bajo, arpegio, bombo y charles sobre cuatro acordes, programados con antelación
  const LAM = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], REM = [[38, 57, 62, 65], [46, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64]], FRI = [[40, 55, 59, 64], [41, 57, 60, 65], [40, 55, 59, 64], [38, 57, 62, 65]], MAY = [[48, 60, 64, 67], [45, 60, 64, 69], [41, 60, 65, 69], [43, 59, 62, 67]], FLO = [[45, 59, 64, 67], [45, 60, 64, 69], [41, 59, 64, 69], [41, 57, 64, 67]];
  // Cada mundo: pulsos por minuto, tono, acordes, bajo, melodía, bombo y charles (uno por semicorchea), notas de la melodía y cuánto resuenan
  const TEMA = {
    ciudad: [104, 0, LAM, 'sawtooth', 'square', 'x...x...x...x...', '..x...x...x...x.', 'xxxxxxxxxxxxxxxx', 0.1], costa: [116, 0, MAY, 'triangle', 'triangle', 'x..x..x.x..x..x.', 'x.x.x.x.x.x.x.x.', 'x.xx.x.xx.x.xx.x', 0.18], nieve: [96, 2, REM, 'triangle', 'sine', 'x.......x.......', '....x.......x...', 'x..x..x..x..x.x.', 0.5],
    ruinas: [116, -3, FRI, 'sawtooth', 'square', 'x..x..x.x..x..x.', '....x.......x..x', 'x.xxx.x.x.xxx.x.', 0.12], desierto: [108, 0, FRI, 'sawtooth', 'sawtooth', 'x..x..x...x.x...', '..xx..x...xx..x.', 'x.x.xx.x..x.xx..', 0.12], volcan: [138, -2, FRI, 'sawtooth', 'square', 'x...x...x...x.x.', '..x...x...x...x.', 'xx.xx.xxxx.xx.xx', 0.07], abismo: [82, -3, REM, 'sine', 'sine', 'x.........x.....', '........x.......', 'x...x..x....x...', 0.7],
    galaxia: [122, 3, LAM, 'sawtooth', 'triangle', 'x...x...x...x...', '..x...x...x...xx', 'xxx.xxx.xxx.xx.x', 0.22], luna: [74, 5, FLO, 'sine', 'triangle', 'x...............', '................', 'x..x....x..x..x.', 0.9], puerto: [128, -1, REM, 'sawtooth', 'triangle', 'x...x...x...x...', '..x...x...x.x.x.', 'x.xxx.xxx.xxx.xx', 0.12],
  };
  TEMA.derrumbe = TEMA.ruinas; TEMA.finmar = [124, -4, REM, 'sawtooth', 'triangle', 'x..x....x..x....', '....x.......x...', 'x.x.xx.x.x.x.xx.', 0.4]; TEMA.selva = [112, 2, FRI, 'triangle', 'sine', 'x..x..x.x..x..x.', '..x...x...x...x.', 'x.xx.x.xx.x.xx.x', 0.25]; TEMA.finhielo = [100, 4, FLO, 'sine', 'triangle', 'x.......x.......', '....x.......x...', 'x..x.x..x..x.x..', 0.75];
  TEMA.kioto = [104, 2, MAY, 'triangle', 'sine', 'x.......x...x...', '....x.......x...', 'x..x..x.x..x.x..', 0.6]; TEMA.kiotoNoche = [96, -2, MAY, 'triangle', 'sine', 'x.......x.......', '....x.......x...', 'x...x..x..x...x.', 0.7];
  TEMA.tokio = [126, 0, LAM, 'sawtooth', 'square', 'x...x...x...x...', '..x...x...x...x.', 'x.xx.xxxx.xx.xxx', 0.2]; TEMA.tokioAlba = [112, 3, MAY, 'triangle', 'sine', 'x...x...x...x...', '....x.......x...', 'x.x.x.x.x.x.x.x.', 0.4];
  TEMA.islandia = [98, -2, FLO, 'triangle', 'sine', 'x.......x.......', '....x.......x...', 'x...x.x.x...x.x.', 0.6]; TEMA.islandiaNoche = TEMA.islandia;
  TEMA.reves = [112, -5, LAM, 'sawtooth', 'triangle', 'x...x...x...x...', '..x...x...x...x.', 'x.xxx.xxx.xxx.xx', 0.35];
  TEMA.jefe = [150, -4, FRI, 'sawtooth', 'sawtooth', 'x.x.x...x.x.x.x.', '..x...x...x...xx', 'xxx.xxx.xx.xxx.x', 0.06];
  TEMA.puertoNoche = [128, -1, LAM, 'sawtooth', 'square', 'x...x...x...x..x', '..x...x...x...x.', 'xxxxx.xxxxx.xxxx', 0.1];
  for (const k of ['muralla', 'muOtono', 'muInvierno', 'muNoche']) TEMA[k] = TEMA.puerto; Object.assign(AMB, { muralla: AMB.puerto, muOtono: AMB.puerto, muInvierno: AMB.nieve, muNoche: AMB.puertoNoche, singapur: AMB.costa }); TEMA.singapur = TEMA.costa;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function compas() {
    while (siguiente < ac.currentTime + 0.2) {
      const [ppm, tono, AC, bajo, mel, bom, cha, nots, cola] = TEMA[temaMus] || TEMA.ciudad, t = siguiente, a = AC[Math.floor(paso / 16) % 4], i = paso % 16, calma = ppm < 90;
      if (bom[i] === 'x') nota(G.musica, t, 0.18, 130, 40, 0.7);
      if (!calma && i % 8 === 4) soplo(G.musica, t, 0.13, 2600, 900, 0.3, 'bandpass', 0.8); // caja
      if (cha[i] === 'x') soplo(G.musica, t, 0.05, 8000, 7000, 0.18, 'highpass');
      if (calma ? i % 8 === 0 : i % 2 === 0) nota(G.musica, t, calma ? 1.4 : 0.2, hz(a[0] - 12 + tono), hz(a[0] - 12 + tono), bajo === 'sawtooth' ? 0.26 : 0.42, bajo);
      if (i === 0) for (const n of a.slice(1)) nota(G.musica, t, 60 / ppm * 3.6, hz(n + tono), hz(n + tono), 0.035, 'triangle'); // colchón
      if (nots[i] === 'x') { const h = hz(a[1 + (paso * 7 + (paso >> 4)) % 3] + tono + (i % 8 > 5 ? 12 : 0)); nota(G.musica, t, 0.11 + cola, h, h, mel === 'square' || mel === 'sawtooth' ? 0.04 : 0.09, mel); }
      siguiente += 60 / ppm / 4; paso++;
    }
  }
  function musica(b, tema) {
    musicaOn = b; if (tema) temaMus = tema;
    if (!ac) return;
    clearInterval(reloj); reloj = null;
    if (b) { siguiente = ac.currentTime + 0.05; reloj = setInterval(compas, 60); }
  }
  function silencio(b) { mudo = b; if (ac) ajustar(A); }
  let bajo = false; function agacha(b) { if (b === bajo) return; bajo = b; if (ac) ajustar(A); } // mientras alguien habla, el juego suena menos

  return { despertar, motor, efecto, derrumbe, lluvia, silbido, mar, ambiente: poneAmbiente, musica, silencio, agacha, ajustar };
}
