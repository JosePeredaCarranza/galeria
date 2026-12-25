"""Une los grupos de luz de hornear.py con su equilibrio final y escribe luz/*.webp, luz/m/*.webp y luz/luz.bin.
Uso: python componer.py escena.json carpeta destino"""
import sys, json, base64, os
import numpy as np, cv2
from PIL import Image
D = json.load(open(sys.argv[1])); ENT, DES = sys.argv[2:4]; os.makedirs(DES + '/m', exist_ok=True)
TOPE = 1.6 # el mismo valor que usa galeria.js
CALIDO, NEUTRO = np.array([1.06, .99, .88]), np.array([1.03, 1, .95])
PESO = {'cielo': (1.15, np.array([1.05, 1, .93])), 'sol': (1.6, np.array([1.08, 1, .86])), 'ambiente': (.42, NEUTRO), 'focos': (.42, CALIDO)}
# cada sala con su carácter: cuánto del ambiente y cuánto de los focos
SALA = {'siglo': (1.3, 1.1), 'gris': (1.3, 1.1), 'solana': (1.7, 1.5), 'sert': (.75, .65), 'blanchard': (.95, 1.05), 'color': (1.9, 1)}
# en las bóvedas se suaviza el baño directo del techo y se refuerza lo que rebota hacia la sala
BANO = {z: (.5, 1.35) for z in ('siglo', 'gris', 'solana', 'color')}
CIELO = {'color': 2.6}
LUMA = np.array([.2126, .7152, .0722]); GRIS = (.5 * np.eye(3) + .5 * np.outer(LUMA, np.ones(3))).astype(np.float32) # modera el tinte de los rebotes
hombro = lambda v: np.where(v < .8, v, .8 + .75 * (1 - np.exp(-(np.maximum(v, .8) - .8) / .75))) # las luces altas se comprimen sin quemarse
def suave(a, m, s):
    if not s: return a
    d = cv2.GaussianBlur(m, (0, 0), s, borderType=cv2.BORDER_CONSTANT)[..., None]; return cv2.GaussianBlur(a * m[..., None], (0, 0), s, borderType=cv2.BORDER_CONSTANT) / np.maximum(d, 1e-4)
def lejos(a, m):
    s = suave(a, m, 2); return np.where(cv2.GaussianBlur(m, (0, 0), 2, borderType=cv2.BORDER_CONSTANT)[..., None] > .02, s, suave(a, m, 9))
def lee(z, g, p): return np.load(f'{ENT}/{z}-{g}-{p}.npy').astype(np.float32)
def pesos(z): a, f = SALA.get(z, (1, 1)); return {'cielo': CIELO.get(z, 1), 'sol': 1, 'ambiente': a, 'focos': f}
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-6) ** (1 / 2.4) - .055)
az = np.random.default_rng(3)
for z, i in D['zonas'].items():
    if not os.path.exists(f'{ENT}/{z}-focos-I.npy'): continue
    L = i['lado']; sale = np.zeros((L, L, 3), np.float32); hay = np.zeros((L, L), np.uint8); w = pesos(z); G = {(g, p): lee(z, g, p) for g in PESO for p in 'DI'}
    for x, y, a, b, bi, bd, ba, bb in i['r']:
        x0, y0, x1, y1 = [v // 2 for v in (x - 2, y - 2, x + a + 3, y + b + 3)]; corte, medio = np.s_[y0 * 2:y1 * 2, x0 * 2:x1 * 2], np.s_[y0:y1, x0:x1]; suma = 0
        # la franja escondida tras otro muro no cuenta: se rellena desde la parte visible
        util = np.zeros((L, L), np.float32); util[y + ba:y + b - bb, x + bi:x + a - bd] = 1; util2 = cv2.resize(util[corte], (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA) > .99; util = util[corte]
        for g, (k, tinte) in PESO.items():
            d, r = G[g, 'D'][corte], G[g, 'I'][medio]; md, mr = d[..., 3] * util, r[..., 3] * util2
            r[..., :3] = r[..., :3] @ GRIS
            d = np.where(md[..., None] > .5, d[..., :3], lejos(d[..., :3], md)); r = np.where(mr[..., None] > .5, suave(r[..., :3], mr, 2.6), lejos(r[..., :3], mr)); r = cv2.resize(r, (d.shape[1], d.shape[0]), interpolation=cv2.INTER_LINEAR)
            if g != 'sol': d = cv2.bilateralFilter(d.astype(np.float32), 5, .12, 1.6) if g == 'focos' else suave(d, np.ones(d.shape[:2], np.float32), 2.2 if g == 'cielo' else 1)
            kd, kr = BANO.get(z, (1, 1)) if g == 'ambiente' else (1, 1); suma = suma + (d * kd + r * kr) * k * w[g] * tinte
        sale[corte] = suma
    sale = np.clip(hombro(sale) / TOPE, 0, 1); im = np.clip(srgb(sale) * 255 + az.random(sale.shape), 0, 255).astype(np.uint8)
    Image.fromarray(im).save(f'{DES}/{z}.webp', quality=88, method=6); Image.fromarray(im).resize((L // 2, L // 2), Image.BOX).save(f'{DES}/m/{z}.webp', quality=88, method=6); print(z, 'medio', sale.mean((0, 1)).round(2) * TOPE, os.path.getsize(f'{DES}/{z}.webp') // 1024, 'KB')
if os.path.exists(f'{ENT}/vertices-focos-I.npy'):
    G = {(g, p): lee('vertices', g, p) @ (GRIS if p == 'I' else np.eye(3, dtype=np.float32)) for g in PESO for p in 'DI'}; s, i0 = np.zeros_like(G['sol', 'D']), 0
    for q in D['vertices']:
        p = np.frombuffer(base64.b64decode(q['p']), np.float32).reshape(-1, 3); n = np.frombuffer(base64.b64decode(q['n']), np.float32).reshape(-1, 3); w = pesos(q['zona']); bano = BANO.get(q['zona'], (1, 1))
        t = sum(G[g, x][i0:i0 + len(p)] * k * w[g] * c * (bano[x == 'I'] if g == 'ambiente' else 1) for g, (k, c) in PESO.items() for x in 'DI')
        # los vértices que comparten punto y cara comparten luz
        _, inv = np.unique(np.concatenate([p * 500, n * 20], 1).round().astype(np.int32), axis=0, return_inverse=True); inv = inv.ravel(); m = np.bincount(inv); s[i0:i0 + len(p)] = np.stack([np.bincount(inv, t[:, k]) / m for k in range(3)], 1)[inv]; i0 += len(p)
    (np.sqrt(np.clip(hombro(s) / TOPE, 0, 1)) * 255).round().astype(np.uint8).tofile(f'{DES}/luz.bin'); print('vértices', len(s), s.mean(0))
