// Obras del Reina Sofía en 3D: construye las salas, cuelga las obras y maneja el recorrido en primera persona.
// Unidades en metros. x crece hacia el este, z hacia el sur. Las obras están en obras.js.
{
  const $ = id => document.getElementById(id);
  const fallo = t => { $('carga').textContent = t; $('entrar').disabled = $('entrarG').disabled = true; };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const ligero = matchMedia('(pointer: coarse)').matches; // teléfonos y tabletas: menos memoria gráfica

  // r: [x0, z0, x1, z1]. lados: muros propios cuando no son los cuatro.
  const SALAS = [
    { id: 'vestibulo', n: 'Vestíbulo', r: [-5, 13, 5, 22], alto: 6.5, muro: '#eceae6', plana: true },
    { id: 'claustro-s', n: 'Claustro', r: [-13, 9, 13, 13], alto: 5.2, muro: '#f1eee7', lados: 'SOE' },
    { id: 'claustro-n', n: 'Claustro', r: [-13, -13, 13, -9], alto: 5.2, muro: '#f1eee7', lados: 'NOE' },
    { id: 'claustro-o', n: 'Claustro', r: [-13, -9, -9, 9], alto: 5.2, muro: '#f1eee7', lados: 'O' },
    { id: 'claustro-e', n: 'Claustro', r: [9, -9, 13, 9], alto: 5.2, muro: '#f1eee7', lados: 'E' },
    { id: 'jardin', n: 'Jardín', r: [-9, -9, 9, 9], alto: 5, muro: '#f1eee7', lados: '' },
    { id: 'siglo', num: 1, n: 'Cambio de siglo', r: [-25, 1, -13, 13], alto: 5.6, muro: '#eceae6', boveda: true },
    { id: 'gris', num: 2, n: 'Juan Gris', r: [-25, -13, -13, 1], alto: 5.6, muro: '#eceae6', boveda: true },
    { id: 'blanchard', num: 3, n: 'María Blanchard', r: [-13, -25, 0, -13], alto: 4.8, muro: '#eceae6', plana: true },
    { id: 'barradas', num: 4, n: 'Rafael Barradas', r: [0, -25, 13, -13], alto: 4.8, muro: '#eceae6', plana: true },
    { id: 'sert', num: 5, n: 'Josep Maria Sert', r: [13, -13, 27, 1], alto: 5.6, muro: '#e6e2da', plana: true },
    { id: 'solana', num: 6, n: 'La España negra', r: [13, 1, 27, 13], alto: 5.6, muro: '#5a585a', boveda: true },
    { id: 'color', num: 7, n: 'París y la Bauhaus', r: [5, 13, 19, 25], alto: 4.8, muro: '#eceae6', roja: true },
  ];
  // eje 'x': la puerta está en un muro que corre a lo largo de x, en z = linea; c es el centro y w el ancho.
  const paso1 = (a, b, eje, linea, c, w = 2.4) => ({ a, b, eje, linea, c, w });
  const PUERTAS = [
    paso1('vestibulo', 'claustro-s', 'x', 13, 0, 3), paso1('claustro-s', 'jardin', 'x', 9, 0), paso1('claustro-n', 'jardin', 'x', -9, 0), paso1('claustro-o', 'jardin', 'z', -9, 0), paso1('claustro-e', 'jardin', 'z', 9, 0),
    ...[['n', -9], ['s', 9]].flatMap(([k, l]) => [paso1('claustro-' + k, 'claustro-o', 'x', l, -11, 4), paso1('claustro-' + k, 'claustro-e', 'x', l, 11, 4)]),
    paso1('siglo', 'claustro-o', 'z', -13, 7.2), paso1('gris', 'claustro-o', 'z', -13, -7.2), paso1('blanchard', 'claustro-n', 'x', -13, -7.2), paso1('barradas', 'claustro-n', 'x', -13, 7.2),
    paso1('sert', 'claustro-e', 'z', 13, -7.2), paso1('solana', 'claustro-e', 'z', 13, 7.2), paso1('color', 'claustro-s', 'x', 13, 7.2),
    paso1('gris', 'siglo', 'x', 1, -19), paso1('blanchard', 'barradas', 'z', 0, -19), paso1('sert', 'solana', 'x', 1, 20), paso1('solana', 'color', 'x', 13, 16), paso1('vestibulo', 'color', 'z', 5, 19.6),
  ];
  const sala = id => SALAS.find(s => s.id === id);
  const G = .15, DINTEL = 3, OJO = 1.65;
  const obst = []; // {x, z, r} círculos o {x, z, a, b} rectángulos (medias medidas)

  const arrancar = () => {
    let ren;
    try { ren = new THREE.WebGLRenderer({ canvas: $('v'), antialias: true, powerPreference: 'high-performance' }); }
    catch { return fallo('Este navegador no puede mostrar gráficos 3D. Prueba con otro o activa la aceleración por hardware.'); }
    ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
    const esc = new THREE.Scene(); esc.background = new THREE.Color('#cfe6f2');
    const cam = new THREE.PerspectiveCamera(60, 1, .06, 240); cam.rotation.order = 'YXZ';
    const mundo = new THREE.Group(), suelos = new THREE.Group(); esc.add(mundo, suelos);
    const cabinas = [], pick = [];

    // ---------- luz ----------
    esc.add(new THREE.HemisphereLight('#ffffff', '#ebe9e5', 3));
    const lado = new THREE.DirectionalLight('#fff6ea', .55); lado.position.set(-8, 10, 14); esc.add(lado);
    const sol = new THREE.DirectionalLight('#ffe9c4', 2.5); sol.position.set(13, 34, 9); sol.castShadow = true; sol.shadow.mapSize.setScalar(ligero ? 2048 : 4096);
    Object.assign(sol.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 90 }); sol.shadow.bias = -.0006; sol.shadow.normalBias = .05; esc.add(sol);

    // ---------- texturas ----------
    const tex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const azar = (() => { let s = 5; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
    const tMuro = tex(4, 512, (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h); [[0, '#d8d6d4'], [.08, '#efeeed'], [.35, '#ffffff'], [.8, '#f0efee'], [1, '#cfccca']].forEach(a => d.addColorStop(...a)); g.fillStyle = d; g.fillRect(0, 0, w, h); g.fillStyle = '#00000030'; g.fillRect(0, h - 12, w, 12); });
    const manchas = (g, w, h, cols, n, a, b) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[azar() * cols.length | 0]; g.beginPath(); g.ellipse(azar() * w, azar() * h, a + azar() * b, a + azar() * b, 0, 0, 7); g.fill(); } };
    const tLosa = tex(1024, 1024, (g, w, h) => { // losas grandes de piedra gris, a junta corrida
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) for (const q of [-w, 0]) { const s = i * 7 + j * 13, v = 214 + (s * 37 % 30), x = i * w / 3 + (j % 2) * w / 6 + q, y = j * h / 4; g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(x, y, w / 3, h / 4); }
      g.lineCap = 'round'; for (let i = 0; i < 170; i++) { g.strokeStyle = azar() < .5 ? '#ffffff30' : '#6a6a7018'; g.lineWidth = 1 + azar() * 7; const x = azar() * w, y = azar() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60, y + (azar() - .5) * 80, x + 60 + azar() * 160, y + (azar() - .5) * 120); g.stroke(); }
      manchas(g, w, h, ['#5a5a6020', '#ffffff30'], 900, 1, 2.5);
      g.fillStyle = '#4a4a4c70'; for (let j = 0; j < 4; j++) { g.fillRect(0, j * h / 4, w, 2.5); for (let i = 0; i < 3; i++) g.fillRect(i * w / 3 + (j % 2) * w / 6, j * h / 4, 2.5, h / 4); }
    }, true);
    const tGranito = tex(512, 512, (g, w, h) => { g.fillStyle = '#c9bba2'; g.fillRect(0, 0, w, h); manchas(g, w, h, ['#a8987c55', '#e6dcc866', '#7f776a44', '#bfa27a44'], 1500, 1, 4); manchas(g, w, h, ['#8f7f6618', '#fff2d818'], 60, 20, 70); }, true);
    const tGrava = tex(512, 512, (g, w, h) => { g.fillStyle = '#d9cbb0'; g.fillRect(0, 0, w, h); manchas(g, w, h, ['#b9a98a88', '#f2e8d288', '#8f836c66'], 4200, .8, 2); }, true);
    const tHierba = tex(512, 512, (g, w, h) => { g.fillStyle = '#5f8a48'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = ['#7aa85866', '#456f3866', '#93b86a55'][azar() * 3 | 0]; g.fillRect(azar() * w, azar() * h, 2, 5 + azar() * 7); } }, true);
    const rep = (t, a, b) => { const c = t.clone(); c.repeat.set(a, b); c.needsUpdate = true; return c; };
    const tHalo = tex(256, 256, (g, w, h) => { const d = g.createRadialGradient(128, 128, 0, 128, 128, 128); d.addColorStop(0, '#ffffff'); d.addColorStop(.45, '#8a8a8a'); d.addColorStop(1, '#000000'); g.fillStyle = d; g.fillRect(0, 0, w, h); });
    const lum = o => new THREE.MeshBasicMaterial({ map: tHalo, color: '#fff0d8', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
    const mHaloM = lum(.15), mHaloP = lum(.12);
    const lamb = (c, x) => new THREE.MeshLambertMaterial({ color: c, ...x }), brillo = (c, s = 60, e = '#666') => new THREE.MeshPhongMaterial({ color: c, shininess: s, specular: e });
    const poner = (geo, mat, x, y, z, padre = mundo, som = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = som; m.receiveShadow = true; padre.add(m); return m; };
    const caja = (a, b, c, mat, x, y, z, padre) => {
      const g = new THREE.BoxGeometry(a, b, c);
      if (mat === mGranito) { const uv = g.attributes.uv, d = [[c, b], [c, b], [a, c], [a, c], [a, b], [a, b]]; for (let i = 0; i < 24; i++) uv.setXY(i, uv.getX(i) * d[i / 4 | 0][0] / 2 + x * .37, uv.getY(i) * d[i / 4 | 0][1] / 2 + z * .21); } // la piedra conserva su escala
      return poner(g, mat, x, y, z, padre);
    };
    const mGranito = lamb('#ffffff', { map: tGranito }), mCal = lamb('#efece6'), mAcero = brillo('#5b6166', 80, '#aaa'), mNegro = lamb('#1c1c1e');
    const mVidrio = new THREE.MeshBasicMaterial({ color: '#cfe8ee', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false });

    // ---------- cielo ----------
    { const s = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: tex(1024, 512, (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h / 2); d.addColorStop(0, '#3f86cf'); d.addColorStop(1, '#cfe6f2'); g.fillStyle = d; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff30'; for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(azar() * w, 40 + azar() * 170, 30 + azar() * 60, 5 + azar() * 10, 0, 0, 7); g.fill(); } }) })); esc.add(s); }

    // ---------- salas ----------
    const letrero = (s, claro) => tex(1024, 200, (g, w, h) => { g.fillStyle = claro ? '#f4f2ee' : '#1c1c1e'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (s.num) { g.font = "500 60px Archivo,system-ui,sans-serif"; g.fillText('Sala ' + s.num, w / 2, 44); } g.font = "800 96px Archivo,system-ui,sans-serif"; g.fillText(s.n, w / 2, s.num ? 132 : 110, w - 20); });
    // bóveda de cañón rebajada: a = luz (metros), l = largo, f = flecha
    const boveda = (a, l, f) => { const g = new THREE.PlaneGeometry(2, l, 40, 1); g.rotateX(Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.sin(p.getX(i) * Math.PI / 2); p.setXYZ(i, u * a / 2, f * Math.sqrt(Math.max(0, 1 - u * u)), p.getZ(i)); } g.computeVertexNormals(); return g; };
    const mBoveda = lamb('#f2f0ec', { side: THREE.DoubleSide });
    for (const s of SALAS) {
      const [x0, z0, x1, z1] = s.r, W = x1 - x0, D = z1 - z0, H = s.alto, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const mat = lamb(s.muro, { map: tMuro });
      const claro = new THREE.Color(s.muro).getHSL({}).l < .4;
      const lados = [['N', 'x', z0 + G / 2, x0, x1, z0], ['S', 'x', z1 - G / 2, x0, x1, z1], ['O', 'z', x0 + G / 2, z0, z1, x0], ['E', 'z', x1 - G / 2, z0, z1, x1]];
      for (const [k, eje, fijo, a, b, linea] of lados) {
        if (s.lados != null && !s.lados.includes(k)) continue;
        const huecos = PUERTAS.filter(p => p.eje === eje && p.linea === linea && (p.a === s.id || p.b === s.id)).map(p => [p.c - p.w / 2, p.c + p.w / 2, p]);
        if (s.id === 'vestibulo' && k === 'S') huecos.push([-3, 3]);
        huecos.sort((p, q) => p[0] - q[0]);
        const tramo = (u, v, y0, y1) => {
          const l = v - u, geo = new THREE.BoxGeometry(eje === 'x' ? l : G, y1 - y0, eje === 'x' ? G : l);
          if (y0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (y0 + uv.getY(i) * (y1 - y0)) / H); }
          const m = poner(geo, mat, eje === 'x' ? (u + v) / 2 : fijo, (y0 + y1) / 2, eje === 'x' ? fijo : (u + v) / 2); pick.push(m);
        };
        let u = a;
        for (const [p, q, puerta] of huecos) {
          tramo(u, p, 0, H); tramo(p, q, DINTEL, H); u = q; if (!puerta) continue;
          const d = G / 2, n = k === 'N' || k === 'O' ? 1 : -1, w = q - p;
          const en = (l, y, t, alto, prof, mm) => eje === 'x' ? caja(l, alto, prof, mm, t, y, fijo) : caja(prof, alto, l, mm, fijo, y, t);
          // marco de granito
          en(.26, DINTEL / 2, p + .13, DINTEL, G + .12, mGranito); en(.26, DINTEL / 2, q - .13, DINTEL, G + .12, mGranito); en(w + .3, DINTEL + .02, puerta.c, .3, G + .14, mGranito);
          const otra = sala(puerta.a === s.id ? puerta.b : puerta.a), l = poner(new THREE.PlaneGeometry(2.3, .45), new THREE.MeshBasicMaterial({ map: letrero(otra, claro), transparent: true }), 0, DINTEL + .5, 0, mundo, false);
          if (eje === 'x') l.position.set(puerta.c, l.position.y, fijo + n * (d + .012)); else l.position.set(fijo + n * (d + .012), l.position.y, puerta.c);
          l.rotation.y = { N: 0, S: Math.PI, O: Math.PI / 2, E: -Math.PI / 2 }[k];
        }
        tramo(u, b, 0, H);
      }
      if (s.id === 'jardin') continue;
      const p = poner(new THREE.PlaneGeometry(W, D), s.roja ? lamb('#4a2024', { transparent: true, opacity: .72 }) : lamb(s.tono || '#d6d4d0', { map: rep(tLosa, W / 4.5, D / 4.5), transparent: true, opacity: .86 }), cx, 0, cz, suelos, false); p.rotation.x = -Math.PI / 2; p.userData.suelo = true; pick.push(p);
      // tapa que hace sombra: el sol solo entra por el jardín y la terraza roja
      if (!s.roja) { const t = poner(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: '#8f8a84', shadowSide: THREE.DoubleSide }), cx, H, cz); t.rotation.x = Math.PI / 2; }
      if (s.boveda) { const largo = D >= W, b = poner(boveda(largo ? W : D, largo ? D : W, 1.3), mBoveda, cx, H - 1.45, cz, mundo, false); if (!largo) b.rotation.y = Math.PI / 2; }
      else if (s.plana) { const c = poner(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tex(512, 512, (g, w, h) => { g.fillStyle = '#e4e1dc'; g.fillRect(0, 0, w, h); for (const q of [.2, .5, .8]) { g.shadowColor = '#fff'; g.shadowBlur = 30; g.fillStyle = '#fff'; g.fillRect(w * .1, h * q - 11, w * .8, 22); g.shadowBlur = 0; } }) }), cx, H - .02, cz, mundo, false); c.rotation.x = Math.PI / 2; }
      else if (s.roja) { // cubierta lacada en rojo con huecos rectangulares, como la ampliación de Nouvel
        const f = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => new THREE.Vector2(a, b)));
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const a = x0 + 1 + i * (W - 1.3) / 4, b = z0 + 1 + j * (D - 1) / 3, w = 1.9, l = 2.2; f.holes.push(new THREE.Path([[a, b], [a, b + l], [a + w, b + l], [a + w, b]].map(([a, b]) => new THREE.Vector2(a, b)))); }
        const m = poner(new THREE.ExtrudeGeometry(f, { depth: .55, bevelEnabled: false }), new THREE.MeshPhongMaterial({ color: '#c0141d', shininess: 90, specular: '#ff9a90', emissive: '#6e0a10' }), 0, H, 0); m.rotation.x = Math.PI / 2;
      }
    }

    // ---------- claustro ----------
    // Cuatro galerías de 4 m de ancho. Tramos de 3,6 m con bóveda de arista entre muros de cal y pilares de granito.
    const ARR = 2.9, FLE = 1.9, NB = 5, LB = 3.6;
    const arista = (a, b) => { // unión de dos cañones cruzados
      const n = 28, g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = Math.sin(p.getX(i) * Math.PI / 2), v = Math.sin(p.getZ(i) * Math.PI / 2); p.setXYZ(i, u * a / 2, FLE * Math.sqrt(Math.max(0, 1 - Math.min(u * u, v * v))), v * b / 2); }
      g.computeVertexNormals(); return g;
    };
    const gTramo = arista(LB, 4), gEsq = arista(4, 4), mAri = lamb('#f4f1ea', { side: THREE.DoubleSide });
    const gNervio = (() => { const s = new THREE.Shape(); s.absellipse(0, 0, 2, FLE, 0, Math.PI, false); s.lineTo(-1.86, 0); const q = []; for (let i = 0; i <= 28; i++) { const t = Math.PI * (1 - i / 28); q.push([Math.cos(t) * 1.86, Math.sin(t) * (FLE - .13)]); } q.forEach(([a, b]) => s.lineTo(a, b)); const g = new THREE.ExtrudeGeometry(s, { depth: .46, bevelEnabled: false, curveSegments: 28 }); g.translate(0, 0, -.23); g.rotateY(Math.PI / 2); return g; })();
    const gArcada = (() => { const s = new THREE.Shape(); s.moveTo(-9, 0); for (let i = 0; i < NB; i++) { const c = (i - 2) * LB; s.lineTo(c - 1.25, 0); s.lineTo(c - 1.25, 2.6); s.absarc(c, 2.6, 1.25, Math.PI, 0, true); s.lineTo(c + 1.25, 0); } s.lineTo(9, 0); s.lineTo(9, 5.2); s.lineTo(-9, 5.2); const g = new THREE.ExtrudeGeometry(s, { depth: .56, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, -.28); return g; })();
    const mArcada = lamb('#ffffff', { map: rep(tGranito, .5, .5) });
    const tFachada = tex(1800, 1000, (g, w, h) => { // pisos altos del patio: cal, fajas de granito y ventanas
      g.fillStyle = '#e9e0cf'; g.fillRect(0, 0, w, h); manchas(g, w, h, ['#cdbf9f18', '#ffffff18'], 160, 30, 120); const gr = '#b9aa8e', gs = '#8f8269';
      for (const y of [0, 470, 940]) { g.fillStyle = gr; g.fillRect(0, y, w, 46); g.fillStyle = gs; g.fillRect(0, y + 46, w, 8); }
      for (let i = 0; i < 5; i++) { const c = w / 2 + (i - 2) * 360; g.fillStyle = '#d8ccb4'; g.fillRect(c - 200, 54, 40, h - 110); for (const [y, a] of [[130, 280], [585, 310]]) { g.fillStyle = gr; g.fillRect(c - 100, y - 26, 200, a + 60); g.fillStyle = gs; g.fillRect(c - 112, y + a + 24, 224, 14); const d = g.createLinearGradient(0, y, 0, y + a); d.addColorStop(0, '#7fa6bd'); d.addColorStop(1, '#2c3f4c'); g.fillStyle = d; g.fillRect(c - 72, y, 144, a); g.fillStyle = '#f2ede2'; g.fillRect(c - 4, y, 8, a); for (let k = 1; k < 4; k++) g.fillRect(c - 72, y + a * k / 4 - 3, 144, 6); g.fillStyle = '#00000030'; g.fillRect(c - 72, y, 144, 16); } }
      g.fillStyle = '#d8ccb4'; g.fillRect(w / 2 + 2.5 * 360 - 20, 54, 40, h - 110);
    });
    const mFach = lamb('#ffffff', { map: tFachada });
    for (let k = 0; k < 4; k++) {
      const q = new THREE.Group(); q.rotation.y = k * Math.PI / 2; mundo.add(q); // k = 0: ala sur (z positivo)
      const ar = poner(gArcada, mArcada, 0, 0, 9, q); pick.push(ar);
      for (let i = 0; i <= NB; i++) { const x = (i - 2.5) * LB; if (i && i < NB) { caja(1.1 - .12, .16, .7, mGranito, x, 2.6, 9, q); caja(1.06, .3, .68, mGranito, x, .15, 9, q); } caja(.46, ARR, .12, mGranito, x, ARR / 2, 13 - G - .06, q); caja(.56, .14, .2, mGranito, x, ARR, 13 - G - .08, q); poner(gNervio, mCal, x, ARR, 11, q, false); }
      for (let i = 0; i < NB; i++) {
        const x = (i - 2) * LB; poner(gTramo, mAri, x, ARR, 11, q, false);
        // lámpara colgada del centro de cada tramo
        poner(new THREE.CylinderGeometry(.008, .008, 1, 5), mNegro, x, 4.3, 11, q, false); poner(new THREE.SphereGeometry(.15, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff6e0' }), x, 3.72, 11, q, false);
        if (i !== 2) { const v = poner(new THREE.PlaneGeometry(2.5, 3.9), mVidrio, x, 1.95, 9, q, false); v.receiveShadow = false; caja(.05, 3.8, .05, mNegro, x, 1.9, 9, q); caja(2.5, .05, .05, mNegro, x, 2.6, 9, q); caja(2.5, .05, .05, mNegro, x, .9, 9, q); }
      }
      poner(gEsq, mAri, 11, ARR, 11, q, false);
      const f = poner(new THREE.PlaneGeometry(18, 10), mFach, 0, 10.2, 9 - .28, q); f.rotation.y = Math.PI; f.material.shadowSide = THREE.DoubleSide;
      caja(18.8, .35, .7, mGranito, 0, 15.3, 8.85, q); caja(18, .18, .24, mGranito, 0, 5.22, 8.66, q);
    }

    // ---------- jardín ----------
    { const s = poner(new THREE.PlaneGeometry(18, 18), lamb('#ffffff', { map: rep(tGrava, 7, 7) }), 0, .001, 0, suelos, false); s.rotation.x = -Math.PI / 2; s.userData.suelo = true; pick.push(s);
      const seto = lamb('#9fc08a', { map: rep(tHierba, 3, .4) }), hierba = lamb('#ffffff', { map: rep(tHierba, 2, 2) }), tronco = lamb('#5a4636'), tHoja = tex(256, 256, (g, w, h) => { for (let i = 0; i < 130; i++) { const r = Math.sqrt(azar()) * 104, t = azar() * 7; g.save(); g.translate(128 + Math.cos(t) * r, 128 + Math.sin(t) * r); g.rotate(azar() * 7); g.fillStyle = ['#ffffff', '#d5dccb', '#b2bda6'][azar() * 3 | 0]; g.beginPath(); g.ellipse(0, 0, 14, 5.5, 0, 0, 7); g.fill(); g.restore(); } }), hojas = ['#6f9a52', '#557f42', '#86ab5e'].map(c => lamb(c, { map: tHoja, alphaTest: .5, side: THREE.DoubleSide }));
      // copa hecha de ramilletes de hojas, con la luz de un volumen redondo
      const copa = () => { const n = 85, pos = [], nor = [], uv = [], v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) { const t = azar() * 6.283, c = azar() * 2 - 1, r = .55 + .45 * Math.sqrt(azar()), k = Math.sqrt(1 - c * c), o = [Math.cos(t) * k * r * 1.45, c * r * 1.15, Math.sin(t) * k * r * 1.45], l = .3 + azar() * .16; q.setFromEuler(e.set(azar() * 6, azar() * 6, azar() * 6)); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(a * l, b * l, 0).applyQuaternion(q); pos.push(v.x + o[0], v.y + o[1], v.z + o[2]); v.set(o[0], o[1] + .35, o[2]).normalize(); nor.push(v.x, v.y, v.z); uv.push((a + 1) / 2, (b + 1) / 2); } } const g = new THREE.BufferGeometry(); for (const [k, d, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, m)); return g; };
      for (const a of [-4.7, 4.7]) for (const b of [-4.7, 4.7]) {
        caja(4.6, .1, 4.6, hierba, a, .05, b); for (const k of [-1, 1]) { caja(4.8, .5, .34, seto, a, .25, b + k * 2.23); caja(.34, .5, 4.2, seto, a + k * 2.23, .25, b); } obst.push({ x: a, z: b, a: 2.4, b: 2.4 });
        const tx = a + Math.sign(a) * 1.55, tz = b - 1.5; poner(new THREE.CylinderGeometry(.09, .16, 3.4, 10), tronco, tx, 1.75, tz); for (const [c, d, e] of [[.5, .5, 0], [-.45, .75, .3], [.1, 1.1, -.5]]) { const q = poner(new THREE.CylinderGeometry(.025, .06, 1.3, 7), tronco, tx + c * .5, 3.4 + d * .3, tz + e * .5); q.rotation.set(e, 0, -c); } for (let i = 0; i < 3; i++) poner(copa(), hojas[i], tx, 4.45, tz);
      }
      // fuente
      poner(new THREE.CylinderGeometry(1.5, 1.6, .5, 8), mGranito, 0, .25, 0); const agua = poner(new THREE.CylinderGeometry(1.3, 1.3, .03, 40), brillo('#5f97a3', 120, '#fff'), 0, .505, 0); agua.castShadow = false; poner(new THREE.CylinderGeometry(.16, .26, 1.1, 12), mGranito, 0, .95, 0); poner(new THREE.CylinderGeometry(.62, .2, .22, 28), mGranito, 0, 1.55, 0); poner(new THREE.CylinderGeometry(.54, .54, .03, 28), agua.material, 0, 1.66, 0); obst.push({ x: 0, z: 0, r: 1.6 }); }

    // ---------- vestíbulo: ascensores de vidrio y mostrador ----------
    for (const [x, fase] of [[-3.5, 0], [3.5, 2]]) {
      const z = 17, t = 1.6, h = 6.5;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) caja(.07, h, .07, mAcero, x + a * t / 2, h / 2, z + b * t / 2);
      for (let y = .05; y < h; y += 1.6) for (const k of [-1, 1]) { caja(t, .06, .06, mAcero, x, y, z + k * t / 2); caja(.06, .06, t, mAcero, x + k * t / 2, y, z); }
      for (const k of [-1, 1]) { const a = poner(new THREE.PlaneGeometry(t, h), mVidrio, x, h / 2, z + k * t / 2, mundo, false), b = poner(new THREE.PlaneGeometry(t, h), mVidrio, x + k * t / 2, h / 2, z, mundo, false); b.rotation.y = Math.PI / 2; a.receiveShadow = b.receiveShadow = false; }
      const c = new THREE.Group(); c.position.set(x, 0, z); caja(1.35, .12, 1.35, mAcero, 0, .1, 0, c); caja(1.35, .1, 1.35, mAcero, 0, 2.4, 0, c); poner(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), 0, 2.33, 0, c, false).rotation.x = Math.PI / 2; for (const k of [-1, 1]) poner(new THREE.BoxGeometry(.04, 2.2, 1.3), mVidrio, k * .65, 1.25, 0, c, false); caja(.02, 6, .02, mNegro, 0, 5.4, 0, c); c.userData.fase = fase + .01; mundo.add(c); obst.push({ x, z, a: .95, b: .95 });
    }
    caja(2.4, 1.05, .8, brillo('#c0141d', 60, '#844'), -3.4, .525, 20.3); caja(2.5, .06, .95, mCal, -3.4, 1.08, 20.3); obst.push({ x: -3.4, z: 20.3, a: 1.25, b: .5 });
    for (const x of [-3, -1, 1, 3]) caja(.08, 3, .1, mNegro, x, 1.5, 21.9); caja(6, .1, .1, mNegro, 0, 2.95, 21.9);
    { const c = poner(new THREE.PlaneGeometry(60, 40), lamb('#bdb6a8'), 0, -.02, 42, esc, false); c.rotation.x = -Math.PI / 2; }

    // ---------- pinturas ----------
    const obras = window.OBRAS, mMarco = { oro: ['#6f5024', '#a87f3e', '#d0ab66'], negro: ['#111011', '#262324', '#3b3738'], claro: ['#a8926a', '#cbb68f', '#e2d3b3'] }, mFilete = lamb('#efe7d6'), mCanto = lamb('#8f8b85'); for (const k in mMarco) mMarco[k] = mMarco[k].map(c => lamb(c));
    const MARCO = { siglo: 'oro', solana: 'oro', blanchard: 'claro', barradas: 'claro' }, ROT = { N: 0, S: Math.PI, O: Math.PI / 2, E: -Math.PI / 2 };
    // sombra suave que el cuadro deja sobre la pared
    const mSombra = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: .4, map: tex(256, 256, (g, w, h) => { g.shadowColor = '#000'; g.shadowBlur = 44; g.shadowOffsetX = 600; g.fillRect(50 - 600, 50, w - 100, h - 100); }) });
    const gSombra = (w, h) => { const m = .13, g = new THREE.PlaneGeometry(w + 2 * m, h + 2 * m, 3, 3), p = g.attributes.position, u = g.attributes.uv, q = 90 / 256; for (let i = 0; i < 16; i++) { const c = i % 4, f = i / 4 | 0, x = [-w / 2 - m, -w / 2 + .1, w / 2 - .1, w / 2 + m][c], y = [h / 2 + m, h / 2 - .1, -h / 2 + .1, -h / 2 - m][f]; p.setXY(i, x, y); u.setXY(i, [0, q, 1 - q, 1][c], [1, 1 - q, q, 0][f]); } return g; };
    const renglones = (g, t, ancho) => { const r = ['']; for (const p of t.split(' ')) { const q = r.at(-1) ? r.at(-1) + ' ' + p : p; if (g.measureText(q).width > ancho && r.at(-1)) r.push(p); else r[r.length - 1] = q; } return r; };
    const fuente = (g, peso, px) => { g.font = `${peso} ${px}px Archivo,system-ui,sans-serif`; };
    // cartela de pared, con los mismos datos que la ficha del museo
    const cartela = o => { const t = tex(512, 320, (g, w, h) => {
      g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1c1e'; let y = 52; fuente(g, 800, 34); g.fillText(o.autor, 30, y, w - 60); y += 46;
      fuente(g, 500, 30); for (const l of renglones(g, o.t, w - 60).slice(0, 3)) { g.fillText(l, 30, y); y += 36; } y += 6; g.fillStyle = '#4c4a48'; fuente(g, 400, 25);
      for (const l of [o.fecha, ...renglones(g, o.tecnica, w - 60).slice(0, 2), o.medidas]) { g.fillText(l, 30, y, w - 60); y += 31; } }); return new THREE.MeshBasicMaterial({ map: t }); };
    const colgar = async o => {
      const [x0, z0, x1, z1] = sala(o.sala).r, g = new THREE.Group(), i = new Image(); i.src = o.foto.src; i.alt = `${o.t}, de ${o.autor}`; await i.decode(); o.img = i;
      // tamaño real: conserva la superficie oficial y la proporción exacta de la reproducción
      const area = o.cm[0] * o.cm[1] / 1e4, prop = i.naturalWidth / i.naturalHeight; o.w = Math.sqrt(area * prop); o.h = area / o.w;
      const y = o.y = Math.max(1.6, o.h / 2 + .55);
      o.nx = Math.round(Math.sin(ROT[o.muro])); o.nz = Math.round(Math.cos(ROT[o.muro]));
      o.x = o.muro === 'O' ? x0 + G : o.muro === 'E' ? x1 - G : o.en; o.z = o.muro === 'N' ? z0 + G : o.muro === 'S' ? z1 - G : o.en;
      g.position.set(o.x, 0, o.z); g.rotation.y = ROT[o.muro]; mundo.add(g);
      const tope = ligero ? (o.w > 3 ? 1400 : 800) : 2048, q = Math.min(1, tope / Math.max(i.naturalWidth, i.naturalHeight)); let fuenteT = i; if (q < 1) { fuenteT = document.createElement('canvas'); fuenteT.width = Math.round(i.naturalWidth * q); fuenteT.height = Math.round(i.naturalHeight * q); const g2 = fuenteT.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(i, 0, 0, fuenteT.width, fuenteT.height); }
      const t = new THREE.Texture(fuenteT); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
      const marco = (b, b0, fondo, mm) => { const w = o.w + 2 * b0, h = o.h + 2 * b0; caja(w + 2 * b, b, fondo, mm, 0, y + h / 2 + b / 2, fondo / 2, g); caja(w + 2 * b, b, fondo, mm, 0, y - h / 2 - b / 2, fondo / 2, g); caja(b, h, fondo, mm, -w / 2 - b / 2, y, fondo / 2, g); caja(b, h, fondo, mm, w / 2 + b / 2, y, fondo / 2, g); };
      const b = Math.min(.085, .028 + Math.max(o.w, o.h) * .026), f = Math.min(.02, b * .25); if (o.sala !== 'sert') { const [m0, m1, m2] = mMarco[MARCO[o.sala] ?? 'negro'], u = b / 4; marco(f, 0, .04, mFilete); marco(u * .7, f, .05, m2); marco(u * 2.2, f + u * .7, .058, m1); marco(u * 1.1, f + u * 2.9, .072, m0); } else if (!o.hueco) caja(o.w, o.h, .03, mCanto, 0, y, .016, g);
      const m = poner(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshBasicMaterial({ map: t, alphaTest: o.hueco ? .5 : 0 }), 0, y, .034, g, false); m.userData.obra = o; pick.push(m);
      if (!o.hueco) { const s = poner(gSombra(o.w + 2 * b, o.h + 2 * b), mSombra, 0, y - .045, .006, g, false); s.receiveShadow = false; s.userData.nomirror = true; }
      if (!o.hueco) { const h = poner(new THREE.PlaneGeometry(o.w + 1.7, o.h + 1.6), mHaloM, 0, y + .1, .004, g, false); h.receiveShadow = false; }
      const piso = poner(new THREE.PlaneGeometry(o.w + 1.4, 2.2), mHaloP, 0, .012, 1.15, g, false); piso.rotation.x = -Math.PI / 2; piso.userData.nomirror = true;
      const cx = o.w / 2 + b + .3; caja(.246, .156, .012, mCanto, cx, 1.3, .007, g); const c = poner(new THREE.PlaneGeometry(.24, .15), cartela(o), cx, 1.3, .0145, g, false); c.userData.nomirror = true; c.userData.obra = o; pick.push(c);
      if (o.sala !== 'color') { const c = Math.min(o.w, 3), ry = o.h > 2.6 ? 4.75 : 4.05; caja(c + .5, .035, .035, mNegro, 0, ry, 1.5, g); for (const k of c > .7 ? [-1, 1] : [0]) { const f = poner(new THREE.CylinderGeometry(.042, .055, .18, 12), mNegro, k * c * .32, ry - .12, 1.46, g); f.rotation.x = .65; } }
    };
    // texto de sala, rotulado en la pared
    const claroDe = s => new THREE.Color(s.muro).getHSL({}).l < .4;
    for (const { sala: id, muro, en, txt } of window.TEXTOS) {
      const s = sala(id), [x0, z0, x1, z1] = s.r, t = tex(1024, 1024, (g, w) => {
        g.fillStyle = claroDe(s) ? '#f4f2ee' : '#1c1c1e'; let y = 60; fuente(g, 500, 40); g.fillText('Sala ' + s.num, 10, y); y += 86; fuente(g, 800, 84); for (const l of renglones(g, s.n, w - 20)) { g.fillText(l, 10, y); y += 84; }
        fuente(g, 400, 41); for (const l of renglones(g, txt, w - 30)) { g.fillText(l, 10, y); y += 57; } });
      const m = poner(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true }), muro === 'O' ? x0 + G + .012 : muro === 'E' ? x1 - G - .012 : en, 1.62, muro === 'N' ? z0 + G + .012 : muro === 'S' ? z1 - G - .012 : en, mundo, false); m.rotation.y = ROT[muro]; m.receiveShadow = false; m.userData.nomirror = true;
    }

    // ---------- mobiliario ----------
    const mBanca = lamb('#7d5f45'), banca = (x, z, rot) => { const a = rot ? .5 : 2, b = rot ? 2 : .5; caja(a, .09, b, mBanca, x, .46, z); for (const k of [-.75, .75]) caja(rot ? .42 : .06, .42, rot ? .06 : .42, mAcero, x + (rot ? 0 : k), .21, z + (rot ? k : 0)); obst.push({ x, z, a: a / 2, b: b / 2 }); };
    banca(-19, 7, 1); banca(-19, -6, 1); banca(-6.5, -19.4, 0); banca(6.5, -19.4, 0); banca(20, 6.4, 1); banca(20.5, -6, 1); banca(12, 19, 0);
    for (const [a, b, l] of [[-4.7, 7.5, 0], [4.7, -7.5, 0], [-7.5, -4.7, 1], [7.5, 4.7, 1]]) { const w = l ? .5 : 1.9, d = l ? 1.9 : .5; caja(w, .12, d, mGranito, a, .46, b); for (const k of [-.7, .7]) caja(l ? .4 : .22, .4, l ? .22 : .4, mGranito, a + (l ? 0 : k), .2, b + (l ? k : 0)); obst.push({ x: a, z: b, a: w / 2, b: d / 2 }); }

    // ---------- caminar: rejilla y búsqueda de ruta ----------
    const libre = (x, z, m = .42) => {
      const en = SALAS.some(({ r }) => x > r[0] + m && x < r[2] - m && z > r[1] + m && z < r[3] - m) || PUERTAS.some(p => { const [u, v] = p.eje === 'x' ? [x, z] : [z, x]; return Math.abs(u - p.c) < p.w / 2 - .3 && Math.abs(v - p.linea) < .8; });
      return en && !obst.some(o => o.r ? Math.hypot(x - o.x, z - o.z) < o.r + .3 : Math.abs(x - o.x) < o.a + .3 && Math.abs(z - o.z) < o.b + .3);
    };
    const Q = .4, X0 = -25, Z0 = -25, NX = 131, NZ = 126, grid = new Uint8Array(NX * NZ); const cxz = i => [X0 + (i % NX + .5) * Q, Z0 + ((i / NX | 0) + .5) * Q];
    for (let i = 0; i < grid.length; i++) grid[i] = libre(...cxz(i), .5) ? 1 : 0;
    const celda = (x, z) => { let m = -1, d = 1e9; for (let i = 0; i < grid.length; i++) if (grid[i]) { const [a, b] = cxz(i), e = (a - x) ** 2 + (b - z) ** 2; if (e < d) { d = e; m = i; } } return m; };
    const recta = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / .12); for (let i = 1; i < n; i++) if (!libre(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
    const ruta = (a, b) => {
      if (recta(a, b)) return [a, b];
      const s = celda(...a), f = celda(...b), dist = new Float32Array(grid.length).fill(1e9), prev = new Int32Array(grid.length).fill(-1), cubos = [[s]]; dist[s] = 0;
      for (let k = 0; k < cubos.length; k++) for (const i of cubos[k] || []) { if (Math.round(dist[i]) !== k) continue; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { const x = i % NX + dx, j = i + dz * NX + dx; if ((!dx && !dz) || x < 0 || x >= NX || !grid[j]) continue; const n = dist[i] + (dx && dz ? 14 : 10); if (n < dist[j]) { dist[j] = n; prev[j] = i; (cubos[n] ||= []).push(j); } } }
      if (prev[f] < 0 && f !== s) return null;
      const p = [b]; for (let i = f; i >= 0; i = prev[i]) p.push(cxz(i)); p.push(a); p.reverse();
      const r = [a]; let i = 0; while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !recta(p[i], p[j])) j--; r.push(p[j]); i = j; } return r;
    };

    // ---------- estado ----------
    let x = 0, z = 20.6, yaw = 0, pit = 0, zoom = 1, vx = 0, vz = 0;
    let via = null, meta = null, mirar = null, libreMirar = false, actual = null, guia = false, espera = 0, salaAct = '', ox = 0, oy = 0, W = 1, H = 1, iniciado = false, pistaT = 0;
    let vistas = new Set(); try { vistas = new Set(JSON.parse(localStorage.getItem('reina-3d-vistas') || '[]')); } catch { }
    const movil = () => W <= 640;
    const angulo = a => Math.atan2(Math.sin(a), Math.cos(a));
    const hacia = (dx, dz) => Math.atan2(-dx, -dz);
    const fov = () => W < H ? 72 : 60;
    const pista = t => { $('pista').textContent = t; $('pista').hidden = !t; pistaT = t ? 7 : 0; };

    // zona sin tapar por la ficha, para centrar la obra en ella
    const zona = () => { if ($('ficha').hidden) return [0, 0, W, H]; const b = $('ficha').getBoundingClientRect(); return movil() ? [0, 60, W, b.top - 60] : [b.right, 0, W - b.right, H]; };
    const puntoDeVista = o => {
      const [, , zw, zh] = zona(), t = Math.tan(fov() * Math.PI / 360);
      let d = Math.min(12.4, Math.max(o.h * 1.32 / (2 * t * zh / H), (o.w + .55) * 1.08 / (2 * t * zw / H), .8));
      // si una banca o un muro estorba, prueba más cerca
      while (d > .65 && !libre(o.x + o.nx * d, o.z + o.nz * d)) d -= .05;
      return [o.x + o.nx * d, o.z + o.nz * d, hacia(-o.nx, -o.nz), 0];
    };
    const empezar = () => { if (iniciado) return; iniciado = true; $('ini').hidden = true; $('pie').hidden = false; };
    const cerrarFicha = () => { actual = null; $('ficha').hidden = true; };
    const pausar = () => { if (guia) { guia = false; $('guia').textContent = 'Seguir recorrido'; } };
    const andar = (b, fin, mira) => {
      const r = ruta([x, z], b); if (!r) return; mirar = null; libreMirar = false; zoom = 1;
      if (quieto.matches) { [x, z] = b; via = null; if (mira) [yaw, pit] = mira; else if (r.length > 1) { const [p, q] = r.slice(-2); yaw = hacia(q[0] - p[0], q[1] - p[1]); } fin?.(); return; }
      let l = 0; for (let i = 1; i < r.length; i++) l += Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
      via = { r, i: 1, vel: Math.max(2.6, l / 7), v: 0, resto: l, fin, mira }; 
    };
    const llenarFicha = o => {
      $('fA').textContent = o.autor; $('fT').textContent = o.t; $('fO').textContent = o.orig || ''; $('fO').hidden = !o.orig; $('fD').textContent = o.txt;
      $('fC').innerHTML = [['Fecha', o.fecha], ['Técnica', o.tecnica], ['Medidas', o.medidas], ['Registro', o.reg], ['Crédito', o.credito]].filter(a => a[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
      $('fM').href = 'https://www.museoreinasofia.es/colecciones/obra/' + o.slug + '/'; $('fF').href = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(o.foto.archivo.replaceAll(' ', '_'));
    };
    const irObra = o => {
      empezar(); actual = o; llenarFicha(o); $('ficha').hidden = false; pista('');
      const [a, b, c, d] = puntoDeVista(o); espera = 0;
      andar([a, b], () => { espera = 9; vistas.add(o.id); try { localStorage.setItem('reina-3d-vistas', JSON.stringify([...vistas])); } catch { } }, [c, d]);
    };
    const paso = n => { const i = actual ? obras.indexOf(actual) : n > 0 ? -1 : 0; irObra(obras[(i + n + obras.length) % obras.length]); };
    const irSala = s => { empezar(); cerrarFicha(); pausar(); const [x0, z0, x1, z1] = s.r; const c = s.id === 'jardin' ? [0, 8] : s.id === 'sert' ? [15, -6] : [(x0 + x1) / 2, z1 - 2.4]; andar(c, null, [s.id === 'sert' ? -Math.PI / 2 : 0, 0]); };
    const alternarGuia = () => { guia = !guia; $('guia').textContent = guia ? 'Pausar recorrido' : 'Seguir recorrido'; if (guia) actual ? espera = 1.5 : paso(1); };

    // ---------- panel ----------
    const limpio = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const listar = () => { const q = limpio($('busca').value.trim()); $('lista').innerHTML = SALAS.map(s => { const os = obras.filter(o => o.sala === s.id && (!q || limpio(`${o.t} ${o.orig || ''} ${o.autor} ${o.fecha} ${s.n}`).includes(q))); return os.length ? `<h3><i>${s.num ?? ''}</i><span>${s.n}</span><button data-s="${s.id}" aria-label="Ir a ${s.n}">Ir</button></h3>` + os.map(o => `<button class="ob" data-o="${o.id}"><span>${o.t}<small>${o.autor}, ${o.fecha}</small></span>${vistas.has(o.id) ? '<small>Vista</small>' : ''}</button>`).join('') : ''; }).join('') || '<p style="padding:12px">Ninguna obra coincide. Prueba con el título, el artista o el año.</p>'; };
    const panel = v => { $('panel').hidden = !v; $('abrir').setAttribute('aria-expanded', v); if (v) { $('busca').value = ''; listar(); $('cerrarP').focus(); } else $('abrir').focus({ preventScroll: true }); };
    $('abrir').onclick = () => panel(true); $('cerrarP').onclick = () => panel(false); $('busca').oninput = listar;
    $('lista').onclick = e => { const b = e.target.closest('button'); if (!b) return; panel(false); $('v').focus(); if (b.dataset.s) irSala(sala(b.dataset.s)); else { pausar(); irObra(obras.find(o => o.id === b.dataset.o)); } };
    $('cerrarF').onclick = () => { pausar(); cerrarFicha(); $('v').focus(); };
    $('ant').onclick = () => paso(-1); $('sig').onclick = () => paso(1); $('guia').onclick = alternarGuia;
    $('entrar').onclick = () => { empezar(); $('v').focus(); pista(matchMedia('(pointer:coarse)').matches ? 'Toca el piso para caminar y arrastra para mirar. Toca una obra para verla.' : 'Camina con las flechas o haz clic en el piso. Arrastra para mirar.'); };
    $('entrarG').onclick = () => { empezar(); $('v').focus(); alternarGuia(); };
    // vista de cerca: la reproducción completa, con acercamiento
    const L = { k: 1, x: 0, y: 0 }, dC = $('dC'), dedos = new Map(); let sep = 0;
    const encuadrar = () => { const i = dC.firstElementChild; if (!i) return; const mx = Math.max(0, (i.offsetWidth * L.k - dC.clientWidth) / 2), my = Math.max(0, (i.offsetHeight * L.k - dC.clientHeight) / 2); L.x = Math.max(-mx, Math.min(mx, L.x)); L.y = Math.max(-my, Math.min(my, L.y)); i.style.transform = `translate(${L.x}px,${L.y}px) scale(${L.k})`; $('zMenos').disabled = L.k <= 1; $('zMas').disabled = L.k >= 6; };
    const acercar = (f, cx = 0, cy = 0) => { const k = Math.min(6, Math.max(1, L.k * f)), q = k / L.k; L.x = cx - (cx - L.x) * q; L.y = cy - (cy - L.y) * q; L.k = k; encuadrar(); };
    const enCentro = (x, y) => { const b = dC.getBoundingClientRect(); return [x - b.left - b.width / 2, y - b.top - b.height / 2]; };
    $('cerca').onclick = () => { $('dT').textContent = `${actual.t}, ${actual.autor}`; actual.img.draggable = false; dC.replaceChildren(actual.img); espera = Math.max(espera, 9); Object.assign(L, { k: 1, x: 0, y: 0 }); $('dlg').showModal(); encuadrar(); };
    $('zMas').onclick = () => acercar(1.6); $('zMenos').onclick = () => acercar(1 / 1.6);
    dC.addEventListener('wheel', e => { e.preventDefault(); acercar(Math.exp(-e.deltaY * .0015), ...enCentro(e.clientX, e.clientY)); }, { passive: false });
    dC.ondblclick = e => L.k > 1 ? acercar(0) : acercar(2.5, ...enCentro(e.clientX, e.clientY));
    dC.onpointerdown = e => { dC.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); sep = 0; };
    dC.onpointermove = e => { const p = dedos.get(e.pointerId); if (!p) return; if (dedos.size === 1) { L.x += e.clientX - p[0]; L.y += e.clientY - p[1]; } p[0] = e.clientX; p[1] = e.clientY; if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (sep) acercar(d / sep, ...enCentro((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); sep = d; } encuadrar(); };
    dC.onpointerup = dC.onpointercancel = e => { dedos.delete(e.pointerId); sep = 0; };
    $('dlg').addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') acercar(1.6); else if (e.key === '-') acercar(1 / 1.6); else if (e.key.startsWith('Arrow') && L.k > 1) { e.preventDefault(); L.x += { ArrowLeft: 80, ArrowRight: -80 }[e.key] ?? 0; L.y += { ArrowUp: 80, ArrowDown: -80 }[e.key] ?? 0; encuadrar(); } });
    addEventListener('resize', encuadrar); $('dlg').onclick = e => { if (e.target === $('dlg')) $('dlg').close(); };

    // ---------- entrada: teclado, mouse y dedo ----------
    const teclas = new Set(), MOV = { arrowup: 'f', w: 'f', arrowdown: 'b', s: 'b', arrowleft: 'gi', arrowright: 'gd', a: 'i', d: 'd', q: 'gi', e: 'gd' };
    addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (!$('panel').hidden) panel(false); else if (actual && !$('dlg').open) { pausar(); cerrarFicha(); } return; }
      if (e.ctrlKey || e.metaKey || e.altKey || $('dlg').open || !$('panel').hidden || e.target.matches('input')) return;
      const m = MOV[e.key.toLowerCase()]; if (m) { e.preventDefault(); teclas.add(m); empezar(); }
    });
    addEventListener('keyup', e => teclas.delete(MOV[e.key.toLowerCase()])); addEventListener('blur', () => teclas.clear());
    const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), v = $('v'), ptrs = new Map(); let movio = 0, pinza = 0;
    const tocar = e => { pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); return ray.intersectObjects(pick, false)[0]; };
    v.onpointerdown = e => { v.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) movio = 0; pinza = 0; $('rotulo').hidden = true; };
    v.onpointermove = e => {
      const p = ptrs.get(e.pointerId);
      if (!p) { if (e.pointerType !== 'mouse') return; const h = tocar(e), o = h?.object.userData.obra; v.classList.toggle('o', !!o || !!h?.object.userData.suelo); $('rotulo').hidden = !o || o === actual; if (o) { $('rotulo').textContent = o.t; $('rotulo').style.left = e.clientX + 'px'; $('rotulo').style.top = e.clientY + 'px'; } return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; movio += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinza) zoom = Math.min(3, Math.max(1, zoom * d / pinza)); pinza = d; movio = 99; return; }
      if (movio > 6) { v.classList.add('m'); mirar = null; libreMirar = true; const k = fov() / zoom * Math.PI / 180 / H; yaw += dx * k; pit = Math.max(-1, Math.min(1, pit + dy * k)); }
    };
    const soltar = e => { if (!ptrs.delete(e.pointerId)) return; v.classList.remove('m'); pinza = 0; if (e.type !== 'pointerup' || movio > 6 || ptrs.size) return; const h = tocar(e); if (!h) return; empezar(); const o = h.object.userData.obra; pausar(); if (o) irObra(o); else if (h.object.userData.suelo) { let b = [h.point.x, h.point.z]; if (!libre(...b)) b = cxz(celda(...b)); cerrarFicha(); pista(''); andar(b); meta = b; } };
    v.onpointerup = v.onpointercancel = soltar; v.onpointerleave = () => $('rotulo').hidden = true;
    v.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.min(3, Math.max(1, zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });

    const anillo = new THREE.Mesh(new THREE.RingGeometry(.2, .28, 40), new THREE.MeshBasicMaterial({ color: '#c0141d', transparent: true, opacity: .9 })); anillo.rotation.x = -Math.PI / 2; anillo.position.y = .02; esc.add(anillo);
    const medir = () => { W = innerWidth; H = innerHeight; ren.setPixelRatio(Math.min(devicePixelRatio, ligero ? 1.75 : 2)); ren.setSize(W, H, false); cam.aspect = W / H; if (actual && !via) { const [a, b, c, d] = puntoDeVista(actual);[x, z, yaw, pit] = [a, b, c, d]; } };
    addEventListener('resize', medir); medir();

    let antes = performance.now();
    const cuadro = ahora => {
      const dt = Math.min(.05, (ahora - antes) / 1000); antes = ahora;
      if (teclas.size) {
        if (via || actual) { via = null; meta = null; pausar(); cerrarFicha(); } mirar = null; zoom = 1; pista('');
        yaw += ((teclas.has('gi') ? 1 : 0) - (teclas.has('gd') ? 1 : 0)) * 1.9 * dt;
        if (teclas.has('f')) pit *= 1 - 2.5 * dt;
      }
      { // velocidad suavizada, con deslizamiento contra los muros
        const f = (teclas.has('f') ? 1 : 0) - (teclas.has('b') ? 1 : 0), l = (teclas.has('d') ? 1 : 0) - (teclas.has('i') ? 1 : 0), n = Math.hypot(f, l) || 1, s = Math.sin(yaw), c = Math.cos(yaw), k = 1 - Math.exp(-10 * dt);
        vx += ((-s * f + c * l) / n * 3.4 - vx) * k; vz += ((-c * f - s * l) / n * 3.4 - vz) * k;
        if (!via) { if (libre(x + vx * dt, z)) x += vx * dt; if (libre(x, z + vz * dt)) z += vz * dt; }
      }
      if (via) {
        const { r } = via; via.v += (Math.min(via.vel, .5 + via.resto * 2.2) - via.v) * (1 - Math.exp(-5 * dt)); let d = via.v * dt; via.resto -= d;
        while (d > 0 && via.i < r.length) { const [a, b] = r[via.i], l = Math.hypot(a - x, b - z); if (l <= d) { x = a; z = b; d -= l; via.i++; } else { x += (a - x) / l * d; z += (b - z) / l * d; d = 0; } }
        if (!libreMirar) {
          let oy2, op = 0;
          if (via.mira && via.resto < 2.4) [oy2, op] = via.mira;
          else { let i = via.i, a = r[Math.min(i, r.length - 1)]; if (i < r.length - 1 && Math.hypot(a[0] - x, a[1] - z) < 1) a = r[i + 1]; oy2 = Math.hypot(a[0] - x, a[1] - z) > .15 ? hacia(a[0] - x, a[1] - z) : yaw; }
          const k = 1 - Math.exp(-3.6 * dt); yaw += angulo(oy2 - yaw) * k; pit += (op - pit) * k;
        }
        if (via.i >= r.length) { if (via.mira && !libreMirar) mirar = via.mira; const f = via.fin; via = null; meta = null; f?.(); }
      } else if (mirar) { const k = 1 - Math.exp(-4.5 * dt); yaw += angulo(mirar[0] - yaw) * k; pit += (mirar[1] - pit) * k; }
      if (guia && !via && espera > 0 && !$('dlg').open && $('panel').hidden && (espera -= dt) <= 0) paso(1);
      if (pistaT && (pistaT -= dt) <= 0) pista('');
      if (!quieto.matches) { for (const c of cabinas) c.position.y = 1.9 - 1.9 * Math.max(-1, Math.min(1, 1.6 * Math.cos(ahora / 5200 + c.userData.fase))); }
      const s = SALAS.find(({ r }) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]); if (s && s.id !== salaAct) { salaAct = s.id; $('sala').textContent = s.n; }
      anillo.visible = !!meta; if (meta) anillo.position.set(meta[0], .02, meta[1]);
      const [zx, zy, zw, zh] = zona(), k = quieto.matches ? 1 : 1 - Math.exp(-6 * dt); ox += (W / 2 - zx - zw / 2 - ox) * k; 
      // en vez de inclinar la cabeza, desplaza el encuadre: así el marco se ve recto
      const alza = actual && !libreMirar ? (actual.y - OJO) / Math.max(1, Math.hypot(actual.x - x, actual.z - z)) * H / 2 / Math.tan(cam.fov * Math.PI / 360) : 0;
      oy += (H / 2 - zy - zh / 2 - alza - oy) * k;
      const fv = fov() / zoom; cam.fov += (fv - cam.fov) * (1 - Math.exp(-12 * dt)); cam.setViewOffset(W, H, ox, oy, W, H);
      cam.position.set(x, OJO, z); cam.rotation.set(pit, yaw, 0); ren.render(esc, cam);
      requestAnimationFrame(cuadro);
    };

    // une las piezas fijas que comparten material para dibujar todo en pocas llamadas
    const fundir = () => {
      mundo.updateMatrixWorld(true); const lotes = new Map(), duros = new Set(pick);
      const ver = m => {
        if (m.userData.fase) return; m.children.forEach(ver);
        if (!m.isMesh || m.userData.obra || m.userData.nomirror || Array.isArray(m.material) || m.material.transparent) return;
        const k = m.material.uuid + m.castShadow + m.receiveShadow; (lotes.get(k) || lotes.set(k, []).get(k)).push(m);
      };
      ver(mundo);
      for (const ms of lotes.values()) {
        if (ms.length < 2) continue; const partes = ms.map(m => (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld)), g = new THREE.BufferGeometry();
        for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(partes.reduce((t, p) => t + p.attributes.position.count * k, 0)); let i = 0; for (const p of partes) { a.set(p.attributes[n].array, i); i += p.attributes[n].array.length; } g.setAttribute(n, new THREE.BufferAttribute(a, k)); }
        const u = poner(g, ms[0].material, 0, 0, 0, mundo, ms[0].castShadow); u.receiveShadow = ms[0].receiveShadow; if (ms.some(m => duros.has(m))) pick.push(u); ms.forEach(m => m.removeFromParent());
      }
      const vivos = pick.filter(m => { let p = m; while (p.parent) p = p.parent; return p === esc; }); pick.length = 0; pick.push(...vivos);
    };

    // cuelga una pintura por cuadro para que la página responda mientras carga
    const cuadros = obras.slice(); let n = 0;
    const cargar = async () => {
      if (n < cuadros.length) { const o = cuadros[n++]; try { await colgar(o); } catch (e) { console.error('No se pudo colgar', o.id, e); obras.splice(obras.indexOf(o), 1); } $('carga').textContent = `Colgando los cuadros: ${n} de ${cuadros.length}`; return setTimeout(cargar); }
      fundir();
      // reflejo del piso: una copia invertida de todo bajo un piso apenas traslúcido
      const espejo = mundo.clone(); espejo.scale.y = -1; const quitar = []; espejo.traverse(m => { m.castShadow = m.receiveShadow = false; if (m.userData.nomirror) quitar.push(m); }); quitar.forEach(m => m.removeFromParent()); esc.add(espejo);
      esc.traverse(m => { if (m.userData.fase) cabinas.push(m); });
      ren.shadowMap.needsUpdate = true; $('carga').textContent = `${obras.length} obras, a tamaño real.`;
      window.claude?.hot?.snapshot?.(() => ({ x, z, yaw, iniciado })); const d = window.claude?.hot?.data; if (d?.iniciado) { ({ x, z, yaw } = d); empezar(); }
      requestAnimationFrame(cuadro);
    };
    cargar();
    window.galeria = { poner: (a, b, c, d = 0) => { via = mirar = null; cerrarFicha(); empezar(); x = a; z = b; yaw = c; pit = d; }, ir: id => irObra(obras.find(o => o.id === id)), estado: () => ({ x, z, yaw, pit, via: !!via, sala: salaAct, actual: actual?.id, llamadas: ren.info.render.calls }), libre, puntoDeVista, ruta, obras };
  };
  if (!window.THREE || !window.OBRAS) fallo('No se pudo cargar el motor 3D. Revisa tu conexión a internet y vuelve a abrir la página.');
  else (document.fonts?.load("800 40px Archivo") ?? Promise.resolve()).catch(() => { }).then(arrancar);
}
