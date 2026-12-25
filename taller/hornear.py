"""Calcula con Cycles la luz del edificio, separada en cuatro grupos (cielo, sol, ambiente, focos) para poder equilibrarlos después.
La luz directa se calcula a resolución completa y la rebotada a la mitad con el triple de muestras.
Uso: python hornear.py escena.json carpeta muestras [zonas separadas por coma, o "vertices"]
La galería usa y hacia arriba; aquí se convierte a z hacia arriba: (x, y, z) -> (x, -z, y)."""
import sys, json, base64, math, os, time
import numpy as np, bpy
from mathutils import Vector, Matrix
D = json.load(open(sys.argv[1])); SAL = sys.argv[2]; N = int(sys.argv[3]); QUE = sys.argv[4].split(',') if len(sys.argv) > 4 else [*D['zonas'], 'vertices']
os.makedirs(SAL, exist_ok=True)
f32 = lambda t: np.frombuffer(base64.b64decode(t), np.float32)
def eje(a): a = a.reshape(-1, 3); return np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
bpy.ops.wm.read_factory_settings(use_empty=True); esc = bpy.context.scene; col = esc.collection
esc.render.engine = 'CYCLES'; c = esc.cycles; c.device = 'CPU'; c.samples = N; c.use_adaptive_sampling = False; c.use_denoising = False
c.max_bounces = 7; c.diffuse_bounces = 6; c.sample_clamp_indirect = 6; c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False
esc.render.threads_mode = 'FIXED'; esc.render.threads = os.cpu_count()

def material(nombre, img=None):
    m = bpy.data.materials.new(nombre); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    s, d, a = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeBsdfDiffuse'), n.new('ShaderNodeAttribute'); a.attribute_name = 'albedo'
    m.node_tree.links.new(a.outputs['Color'], d.inputs['Color']); m.node_tree.links.new(d.outputs[0], s.inputs[0])
    if img: t = n.new('ShaderNodeTexImage'); t.image = img; n.active = t; t.select = True
    return m
def malla(nombre, p, color, mat, uv=None, nor=None):
    k = len(p) // 3; m = bpy.data.meshes.new(nombre); m.vertices.add(len(p)); m.vertices.foreach_set('co', p.astype(np.float32).ravel())
    m.loops.add(len(p)); m.loops.foreach_set('vertex_index', np.arange(len(p), dtype=np.int32)); m.polygons.add(k); m.polygons.foreach_set('loop_start', np.arange(0, len(p), 3, dtype=np.int32))
    if uv is not None: m.uv_layers.new(name='luz').data.foreach_set('uv', uv.astype(np.float32).ravel())
    a = m.attributes.new('albedo', 'FLOAT_COLOR', 'POINT'); rgba = np.ones((len(p), 4), np.float32); rgba[:, :3] = color; a.data.foreach_set('color', rgba.ravel())
    m.update(); m.validate()
    if nor is not None: m.polygons.foreach_set('use_smooth', np.ones(k, bool)); m.normals_split_custom_set([tuple(v) for v in nor])
    m.materials.append(mat); o = bpy.data.objects.new(nombre, m); col.objects.link(o); return o
def derecho(p, n):
    """Ordena los triángulos para que miren hacia donde apunta su normal."""
    t = p.reshape(-1, 3, 3); g = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); mal = (g * n.reshape(-1, 3, 3).mean(1)).sum(1) < 0
    orden = np.arange(len(p)).reshape(-1, 3); orden[mal] = orden[mal][:, ::-1]; return orden.ravel()

# lo que da sombra y rebota
base = material('base'); P, C = [], []
for q in D['cartas']: v = eje(f32(q['p'])); P.append(v); C.append(np.tile(q['color'], (len(v), 1)))
for q in D['vertices']: v = eje(f32(q['p'])); P.append(v); C.append(np.concatenate([np.tile(k, (n, 1)) for n, k in q['ms']]))
for q in D['cuadros']: v = eje(f32(q['p'])); P.append(v); C.append(np.tile(q['color'], (len(v), 1)))
for q in D['hojas']: # cada ramillete se encoge para que la copa deje pasar luz, como la hoja recortada
    v = eje(f32(q['p'])).reshape(-1, 6, 3); m = v.mean(1, keepdims=True); v = (m + (v - m) * .62).reshape(-1, 3); P.append(v); C.append(np.tile(q['color'], (len(v), 1)))
def losa(x0, z0, x1, z1, y): P.append(np.array([[x0, -z0, y], [x1, -z0, y], [x1, -z1, y], [x0, -z0, y], [x1, -z1, y], [x0, -z1, y]], np.float32)); C.append(np.full((6, 3), .5))
# techos cerrados sobre cada sala y sobre las galerías
for x0, z0, x1, z1, y in [(-5, 13, 5, 22, 6.52), (-25, 1, -13, 13, 5.62), (-25, -13, -13, 1, 5.62), (-13, -25, 0, -13, 4.82), (0, -25, 13, -13, 4.82), (13, -13, 27, 1, 5.62), (13, 1, 27, 13, 5.62), (-13, 9, 13, 13, 5.25), (-13, -13, 13, -9, 5.25), (-13, -9, -9, 9, 5.25), (9, -9, 13, 9, 5.25)]: losa(x0, z0, x1, z1, y)
losa(-80, 22, 80, 90, -.02)
malla('edificio', np.concatenate(P), np.concatenate(C), base)

# lo que recibe el cálculo: copias invisibles para los demás rayos
def receptor(o):
    for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(o, 'visible_' + k, False)
    return o
rec = {}
for z, i in D['zonas'].items():
    if z not in QUE: continue
    img = bpy.data.images.new(z, i['lado'], i['lado'], alpha=True, float_buffer=True); mitad = bpy.data.images.new(z + '-2', i['lado'] // 2, i['lado'] // 2, alpha=True, float_buffer=True); p, uv, n = [], [], []
    for q in D['cartas']:
        if q['zona'] != z: continue
        a, b = eje(f32(q['p'])), eje(f32(q['n'])); o = derecho(a, b); p.append((a + b * .004)[o]); n.append(b[o]); uv.append(f32(q['uv']).reshape(-1, 2)[o])
    rec[z] = (receptor(malla('r-' + z, np.concatenate(p), .8, material('m-' + z, img), np.concatenate(uv), np.concatenate(n))), (img, mitad))
if 'vertices' in QUE:
    a = np.concatenate([eje(f32(q['p'])) for q in D['vertices']]); b = np.concatenate([eje(f32(q['n'])) for q in D['vertices']]); orden = derecho(a, b)
    t = a.reshape(-1, 3, 3); m = t.mean(1, keepdims=True); p = (t + (m - t) * .16).reshape(-1, 3) + b * .004
    o = receptor(malla('vertices', p[orden], .8, material('m-vertices'), None, b[orden])); at = o.data.color_attributes.new('luz', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = at; rec['vertices'] = (o, orden)

# grupos de luz
mundo = bpy.data.worlds.new('cielo'); esc.world = mundo; mundo.use_nodes = True; fondo = mundo.node_tree.nodes['Background']; fondo.inputs[0].default_value = (.62, .8, 1, 1)
grupos = {'sol': [], 'ambiente': [], 'focos': []}
def lampara(g, tipo, **k):
    l = bpy.data.lights.new(g, tipo); [setattr(l, a, v) for a, v in k.items()]; o = bpy.data.objects.new(g, l); col.objects.link(o); grupos[g].append(o); return o
con = lambda p: Vector((p[0], -p[2], p[1]))
s = lampara('sol', 'SUN', energy=math.pi, angle=.02); s.rotation_euler = con((.3, 1.6, .9)).to_track_quat('Z', 'Y').to_euler()
por = {}
for l in D['luces']:
    if l['t'] == 'area': por.setdefault(l['zona'], []).append(l)
AREA = {'vestibulo': 90, 'siglo': 144, 'gris': 168, 'blanchard': 156, 'barradas': 156, 'sert': 196, 'solana': 168, 'color': 168}
for l in D['luces']:
    if l['t'] == 'foco': # misma luz en el centro de cada obra, sin importar la distancia
        o = lampara('focos', 'SPOT', energy=4 * math.pi ** 2 * l['d'] ** 2 / l['cos'], spot_size=l['ang'], spot_blend=.85, shadow_soft_size=.035); o.location = con(l['p']); o.rotation_euler = (con(l['p']) - con(l['m'])).to_track_quat('Z', 'Y').to_euler()
    elif l['t'] == 'punto': o = lampara('ambiente', 'POINT', energy=110, shadow_soft_size=l['r']); o.location = con(l['p'])
    else:
        o = lampara('ambiente', 'AREA', shape='RECTANGLE', size=l['l'], size_y=l['w'], energy=math.pi * 2.6 * AREA[l['zona']] / len(por[l['zona']])); o.location = con(l['p'])
        o.rotation_euler = (0 if l.get('abajo') else math.pi, 0, 0 if l['eje'] == 'x' else math.pi / 2)
        if 'haciaC' in l: a = .35; v = con((math.sin(a) * l['haciaC'][0], math.cos(a), math.sin(a) * l['haciaC'][1])); X = Vector((1, 0, 0)) if l['eje'] == 'x' else Vector((0, 1, 0)); Z = -v; o.rotation_euler = Matrix((X, Z.cross(X), Z)).transposed().to_euler()

for g in ['cielo', *grupos]:
    fondo.inputs[1].default_value = float(g == 'cielo')
    for k, os_ in grupos.items():
        for o in os_: o.hide_render = k != g
    for z, (o, x) in rec.items():
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        for parte in ('DIRECT', 'INDIRECT'):
            t = time.time(); c.samples = max(4, round(N * (3 if parte == 'INDIRECT' else {'focos': 2, 'cielo': 2, 'ambiente': 2, 'sol': .5}[g]) * (.15 if (g == 'focos' and z in ('vestibulo', 'patio')) or (g == 'sol' and z in ('gris', 'blanchard', 'barradas', 'sert')) else 1)))
            if z == 'vertices':
                bpy.ops.object.bake(type='DIFFUSE', pass_filter={parte}, target='VERTEX_COLORS'); a = np.empty(len(x) * 4, np.float32); o.data.color_attributes['luz'].data.foreach_get('color', a); r = np.empty((len(x), 3), np.float32); r[x] = a.reshape(-1, 4)[:, :3]
            else: # la luz rebotada es suave: basta la mitad de resolución, con más muestras
                x = rec[z][1][parte == 'INDIRECT']; nodos = o.data.materials[0].node_tree.nodes; nodos.active.image = x
                bpy.ops.object.bake(type='DIFFUSE', pass_filter={parte}, target='IMAGE_TEXTURES', margin=0, use_clear=True); a = np.empty(x.size[0] * x.size[1] * 4, np.float32); x.pixels.foreach_get(a); r = a.reshape(x.size[1], x.size[0], 4)[::-1]
            np.save(f'{SAL}/{z}-{g}-{parte[0]}.npy', r.astype(np.float16)); print('LISTO', z, g, parte, round(time.time() - t, 1), 's', 'medio', r[..., :3].mean((0, 1)) if r.ndim == 3 else r.mean(0), flush=True)
