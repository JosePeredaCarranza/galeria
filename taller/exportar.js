// Saca de la propia galería la geometría y las luminarias que necesita hornear.py.
// Uso: servir la raíz del repositorio en el puerto 8123 y ejecutar: node taller/exportar.js escena.json
// Con THREE_LOCAL se puede indicar una copia local de three.min.js.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  p.on('pageerror', e => { console.error(e.message); process.exit(1); });
  if (process.env.THREE_LOCAL) await p.route(/three\.min\.js/, r => r.fulfill({ path: process.env.THREE_LOCAL }));
  await p.goto('http://localhost:8123/index.html#taller'); await p.waitForFunction(() => !document.getElementById('entrar').disabled, null, { timeout: 60000 });
  const datos = await p.evaluate(() => {
    const { taller: t, zonas, obras } = galeria;
    const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    const lin = v => v < .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, medias = new Map();
    // color medio de un material, con su textura
    const color = m => { if (medias.has(m.uuid)) return medias.get(m.uuid); let r = [m.color.r, m.color.g, m.color.b]; if (m.map?.image) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(m.map.image, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data, s = [0, 0, 0]; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 127) { n++; for (let k = 0; k < 3; k++) s[k] += lin(d[i + k] / 255); } r = r.map((v, k) => v * s[k] / n); } medias.set(m.uuid, r); return r; };
    const geo = g => ({ p: b64(g.attributes.position.array), n: g.attributes.normal && b64(g.attributes.normal.array) });
    return {
      cartas: t.cartas.map(c => ({ zona: c.zona, lado: c.lado, color: color(c.mat), ...geo(c.g), uv: b64(c.g.attributes.uv1.array) })),
      vertices: t.vertices.map(v => ({ zona: v.zona, ...geo(v.g), ms: v.ms.map(m => [m.n, color(m.mat)]) })),
      hojas: t.fijos.map(f => ({ color: color(f.mat), ...geo(f.g) })),
      cuadros: obras.filter(o => !o.hueco).map(o => { const g = o.malla.geometry.toNonIndexed().applyMatrix4(o.malla.matrixWorld); return { color: [1, 3, 5].map(i => lin(parseInt(o.foto.tono.slice(i, i + 2), 16) / 255)), ...geo(g) }; }),
      luces: t.luces, zonas: Object.fromEntries(Object.entries(zonas).map(([k, z]) => [k, { k: z.k, lado: z.lado, r: z.cartas.map(({ r, c }) => [...r, ...c[3].map((v, i) => Math.round(v / c[i >> 1] * r[2 + (i >> 1)]))]) }])),
    };
  });
  fs.writeFileSync(process.argv[2] || 'escena.json', JSON.stringify(datos)); await b.close();
  console.log('cartas', datos.cartas.length, 'mallas', datos.vertices.length, 'vértices', datos.vertices.reduce((s, v) => s + v.ms.reduce((a, m) => a + m[0], 0), 0), 'luces', datos.luces.length);
})();
