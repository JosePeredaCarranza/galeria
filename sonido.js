// Ambiente sonoro de la galería. Todo se genera con Web Audio: no hay grabaciones, así que no pesa ni necesita licencias.
// Capas: aire de sala, presencia lejana, pasos, fuente e interfaz. Cada espacio tiene su propio eco.
{
  // eco en segundos, brillo del eco en Hz, cantidad de eco y nivel del aire
  const ESPACIOS = {
    vestibulo: [1.8, 4200, .55, 1], claustro: [2.6, 3000, .75, 1], jardin: [.3, 5200, .12, .7],
    siglo: [1.2, 3200, .42, .9], gris: [1.2, 3200, .42, .9], blanchard: [1.2, 3000, .4, .9], barradas: [1.2, 3000, .4, .9],
    sert: [1.5, 3400, .5, 1], solana: [.8, 1500, .3, .75], color: [1, 5000, .4, 1],
  };
  const espacioDe = id => id.startsWith('claustro') ? 'claustro' : id;

  // construye el sonido sobre cualquier contexto; así también se puede calcular sin reproducirlo
  const montar = ctx => {
    const F = ctx.sampleRate, azar = Math.random, ahora = () => ctx.currentTime;
    const nodo = (tipo, props = {}, ...hacia) => { const n = ctx['create' + tipo](); for (const k in props) n[k] instanceof AudioParam ? n[k].value = props[k] : n[k] = props[k]; hacia.forEach(h => n.connect(h)); return n; };
    const hasta = (p, v, s) => { p.cancelScheduledValues(ahora()); p.setTargetAtTime(v, ahora(), s / 3); };
    const limite = nodo('DynamicsCompressor', { threshold: -10, ratio: 8, attack: .003, release: .2 }, ctx.destination);
    const salida = nodo('Gain', { gain: 0 }, limite), ambiente = nodo('Gain', { gain: 1 }, salida);

    const memoria = (seg, canales, f) => { const b = ctx.createBuffer(canales, seg * F | 0, F); for (let c = 0; c < canales; c++) f(b.getChannelData(c), c); return b; };
    // une el final con el principio para que el ciclo no se note
    const cerrar = (d, n) => { const l = d.length - n; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * Math.sqrt(k) + d[l + i] * Math.sqrt(1 - k); } };
    const CRUCE = F / 2 | 0;
    const marron = memoria(13.5, 2, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (azar() * 2 - 1) * .02) / 1.02; d[i] = v * 3.5; } cerrar(d, CRUCE); });
    const blanco = memoria(1, 1, d => { for (let i = 0; i < d.length; i++) d[i] = azar() * 2 - 1; });
    let agua0;
    // agua: muchas burbujas pequeñas sobre un siseo suave
    const agua = memoria(8.5, 2, (d, canal) => {
      if (canal) return d.forEach((_, i) => { d[i] = agua0[(i + agua0.length / 2 | 0) % (agua0.length - CRUCE)]; }); // el otro oído oye la misma agua en otro momento
      agua0 = d;
      let a = 0, b = 0;
      for (let i = 0; i < d.length; i++) { const r = azar() * 2 - 1; a += (r - a) * .35; b += (a - b) * .06; d[i] = (a - b) * .05; }
      for (let k = 0; k < 1900; k++) { const n = azar() * d.length | 0, f = 380 * Math.pow(6.5, azar()), dur = (.006 + azar() * .03) * F, amp = .12 * Math.pow(azar(), 2.4) * Math.sqrt(500 / f), sube = 1 + azar() * .6; let fase = 0; for (let i = 0; i < dur * 3 && n + i < d.length; i++) { fase += 2 * Math.PI * f * (1 + (sube - 1) * i / (dur * 3)) / F; d[n + i] += Math.sin(fase) * amp * Math.min(1, i / 40) * Math.exp(-i / dur); } }
      cerrar(d, CRUCE);
    });
    const ciclo = (buffer, ...hacia) => { const s = nodo('BufferSource', { buffer, loop: true, loopStart: 0, loopEnd: buffer.duration - .5 }, ...hacia); s.start(); return s; };

    // eco: dos reverberaciones que se cruzan al cambiar de espacio
    const ecos = {}, eco = id => ecos[id] ||= memoria(ESPACIOS[id][0] * 1.15, 2, d => { const [rt, hz] = ESPACIOS[id]; let v = 0, e = 0; for (let i = 0; i < d.length; i++) { const t = i / F, k = 1 - Math.exp(-2 * Math.PI * hz * Math.exp(-1.2 * t / rt) / F); v += ((azar() * 2 - 1) - v) * k; d[i] = v * Math.exp(-6.9 * t / rt) * Math.min(1, t / .008); e += d[i] * d[i]; } const g = 1 / Math.sqrt(e); for (let i = 0; i < d.length; i++) d[i] *= g; });
    const envio = nodo('Gain');
    const lados = [0, 1].map(() => { const g = nodo('Gain', { gain: 0 }, ambiente), c = nodo('Convolver', { normalize: false }, g); envio.connect(c); return { g, c }; });
    let lado = 0, espacio = '', zona = '';

    const nAire = nodo('Gain', { gain: 0 }, ambiente), fAire = nodo('BiquadFilter', { type: 'lowpass', frequency: 420, Q: .3 }, nAire); ciclo(marron, fAire);
    const nAgua = nodo('Gain', { gain: 0 }), pAgua = ctx.createStereoPanner ? nodo('StereoPanner', {}, ambiente) : ambiente, fAgua = nodo('BiquadFilter', { type: 'lowpass', frequency: 600 }, nAgua); nAgua.connect(pAgua); nAgua.connect(nodo('Gain', { gain: .25 }, envio)); ciclo(agua, fAgua);

    const golpe = (t, f, q, amp, dur, ...hacia) => { const g = nodo('Gain', { gain: 0 }, ...hacia), b = nodo('BiquadFilter', { type: 'bandpass', frequency: f, Q: q }, g), s = nodo('BufferSource', { buffer: blanco }, b); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + .003); g.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.start(t, azar() * .7, dur + .02); };
    const grave = (t, amp, ...hacia) => { const g = nodo('Gain', { gain: 0 }, ...hacia), o = nodo('Oscillator', { frequency: 100 }, g); o.frequency.setValueAtTime(105 + azar() * 20, t); o.frequency.exponentialRampToValueAtTime(55, t + .07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + .004); g.gain.exponentialRampToValueAtTime(1e-4, t + .09); o.start(t); o.stop(t + .1); };
    const pisada = (t, amp, ...hacia) => { const v = .8 + azar() * .4; grave(t, amp * .9 * v, ...hacia); golpe(t, 850 + azar() * 500, .8, amp * 1.5 * v, .05, ...hacia); golpe(t + .075 + azar() * .02, 1500 + azar() * 700, 1, amp * .7 * v, .045, ...hacia); };

    return {
      salida, ESPACIOS,
      encender: (v, s = .6) => hasta(salida.gain, v ? 1 : 0, s),
      bajar: k => hasta(ambiente.gain, k, .4),
      entrar(id) {
        zona = id; const e = espacioDe(id), [, , humedo, aire] = ESPACIOS[e]; hasta(nAire.gain, .06 * aire, .8); if (e === espacio) return;
        espacio = e; hasta(lados[lado].g.gain, 0, .8); lado = 1 - lado; lados[lado].c.buffer = eco(e); hasta(lados[lado].g.gain, humedo, .8);
      },
      // la fuente está en el centro del jardín, en (0, 0)
      oir(x, z, yaw) {
        const d = Math.hypot(x, z), e = espacioDe(zona), [tapa, hz] = e === 'jardin' ? [1, 9000] : e === 'claustro' ? [.55, 2400] : e === 'vestibulo' ? [.25, 900] : [.12, 600];
        hasta(nAgua.gain, 2 * tapa / (1 + Math.pow(d / 3.2, 1.6)), .3); hasta(fAgua.frequency, hz, .5);
        if (pAgua.pan) hasta(pAgua.pan, d > .3 ? Math.max(-.8, Math.min(.8, (-x * Math.cos(yaw) + z * Math.sin(yaw)) / d)) * .8 : 0, .15);
      },
      paso(grava, t = ahora()) {
        if (!grava) return pisada(t, .085, ambiente, envio);
        for (let i = 0; i < 9; i++) golpe(t + azar() * .17, 1800 + azar() * 2600, 1.4, .06 + azar() * .1, .02 + azar() * .03, ambiente, envio);
      },
      // alguien camina o mueve algo en otra sala: solo llega el eco
      lejos(t = ahora()) {
        if (zona === 'jardin') return; const f = nodo('BiquadFilter', { type: 'lowpass', frequency: 700 }, envio), pan = nodo('Gain', { gain: 1 }, f);
        if (azar() < .75) { const n = 3 + azar() * 4 | 0; for (let i = 0; i < n; i++) pisada(t + i * (.56 + azar() * .05), .035 * Math.sin(Math.PI * (i + .7) / (n + .4)), pan); }
        else { grave(t, .05, pan); golpe(t + .02, 320, 1.2, .05, .12, pan); }
        setTimeout(() => f.disconnect(), 9000);
      },
      roce(t = ahora()) { golpe(t, 3800, .5, .035, .12, ambiente); golpe(t + .03, 5200, .7, .02, .09, ambiente); },
    };
  };

  let ctx = null, s = null, activo = false, reloj = 0, ultima = '', factor = 1;
  const programar = () => { clearTimeout(reloj); reloj = setTimeout(() => { if (activo && !document.hidden) s.lejos(); programar(); }, 20000 + Math.random() * 25000); };
  // el navegador solo permite sonar tras un gesto; en iPhone puede haber que reanudarlo después de una llamada
  const reanudar = () => { if (activo && ctx && ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => { }); };
  addEventListener('pointerup', reanudar); addEventListener('keydown', reanudar);
  document.addEventListener('visibilitychange', () => { if (!ctx || !activo) return; if (document.hidden) { s.encender(false, .3); setTimeout(() => document.hidden && ctx.suspend(), 350); } else ctx.resume().then(() => s.encender(true)).catch(() => { }); });
  window.Sonido = {
    montar,
    get activo() { return activo; },
    poner(v) {
      if (v && !ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; try { ctx = new A({ latencyHint: 'interactive' }); s = montar(ctx); } catch { ctx = null; return false; } if (ultima) s.entrar(ultima); s.bajar(factor); }
      activo = v; if (ctx) { if (v) ctx.resume().catch(() => { }); s.encender(v); } if (v) programar(); else clearTimeout(reloj); return activo;
    },
    entrar(id) { ultima = id; if (ctx) s.entrar(id); },
    oir(...a) { if (activo) s.oir(...a); },
    paso(g) { if (activo && ctx.state === 'running') s.paso(g); },
    roce() { if (activo && ctx.state === 'running') s.roce(); },
    bajar(k) { factor = k; if (ctx) s.bajar(k); },
  };
}
