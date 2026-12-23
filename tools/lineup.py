# Draws the four apps on their devices (Blender's Cycles, as a Python module), then cuts the pictures of the page:
# public/img/apps*.webp, public/img/app-*.webp and src/data/lineup.json. About 15 minutes on 4 cores.
#   pip install bpy==5.3.1 pillow numpy        (Python 3.13)
#   python tools/lineup.py [percent of the final size, 100 by default]
# The screens are the captures of public/img; Octet's is the page's own demo, opened on Track/web/src/ui (tools/octet-screen.webp).
# Track's phone is drawn twice, in French and in English (app-track-en*.webp).
import json, math, sys, tempfile
from pathlib import Path
import bpy, bmesh  # bpy first: it brings bmesh and mathutils
import numpy as np
from mathutils import Vector
from PIL import Image, ImageFilter

REPO = Path(__file__).resolve().parent.parent
SCALE = int(sys.argv[1]) if len(sys.argv) > 1 else 100
WORK = Path(tempfile.mkdtemp())
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

SCREENS = []
def capture(file):
    path = WORK/(Path(file).stem + '.png'); Image.open(REPO/file).convert('RGB').save(path); return str(path)
def material(name, color, metallic=0., rough=.5, coat=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metallic; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat
    return m
def screen_material(name, file):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
    i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(capture(file)); i.interpolation = 'Cubic'; i.extension = 'EXTEND'
    b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Roughness'].default_value = .12; b.inputs['Specular IOR Level'].default_value = .1
    t.links.new(i.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1; SCREENS.append(b)
    return m
graphite = material('graphite', (.045, .048, .055), 1, .34)
steel = material('steel', (.42, .43, .45), 1, .3)
glass = material('glass', (.004, .004, .005), 0, .1)
keys = material('keys', (.012, .012, .014), 0, .5)

def outline(w, h, r, n=14):
    pts = []
    for cx, cy, a in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n+1):
            t = math.radians(a + 90*k/n); pts.append((cx + r*math.cos(t), cy + r*math.sin(t)))
    return pts
def obj(name, bm, mat, parent, smooth=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    me.materials.append(mat); o.parent = parent
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(35))
    return o
def slab(name, w, h, d, r, mat, parent, at=(0, 0, 0), bevel=.006):
    """Rounded plate standing in the xz plane, its face towards -y."""
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in outline(w, h, r)])
    e = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        rim = [x for x in bm.edges if len(x.link_faces) == 2 and any(len(q.verts) > 4 for q in x.link_faces)]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=4, profile=.5, affect='EDGES')
    o = obj(name, bm, mat, parent); o.location = at; return o
def picture(name, w, h, r, mat, parent, at):
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x, 0, z)) for x, z in outline(w, h, r)]); f.normal_update()
    if f.normal.y > 0: f.normal_flip()
    uv = bm.loops.layers.uv.new()
    for l in f.loops: l[uv].uv = (l.vert.co.x/w + .5, l.vert.co.z/h + .5)
    o = obj(name, bm, mat, parent, False); o.location = at; return o
def box(name, w, d, h, mat, parent, at, bevel=.004):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, profile=.5, affect='EDGES')
    o = obj(name, bm, mat, parent); o.location = at; return o
def empty(name, at, turn, parent=None):
    e = bpy.data.objects.new(name, None); S.collection.objects.link(e); e.location = at; e.rotation_euler = (0, 0, math.radians(turn)); e.parent = parent; return e

def phone(name, file, size, height, at, turn, parent, frame=graphite):
    sw, sh = size; b = .018; sH = height - 2*b; sW = sH*sw/sh; w, h, r = sW + 2*b, height, .085*height/1.25
    e = empty(name, at, turn, parent); z = h/2
    slab(name+'-body', w, h, .066, r, frame, e, (0, 0, z), .012)
    slab(name+'-glass', w-.012, h-.012, .004, r-.006, glass, e, (0, -.0015, z), .001)
    picture(name+'-screen', sW, sH, r-b, screen_material(name, file), e, (0, -.0024, z))
    for zz, ln in ((.70, .07), (.58, .12)):
        box(name+'-key', .008, .022, ln*h, frame, e, (w/2+.001, .034, h*zz), .003)
def monitor(name, file, width, at, turn, parent, aspect=1.6):
    e = empty(name, at, turn, parent); b = .016; sW = width-2*b; sH = sW/aspect; h = sH + 2*b; lift = .2; z = lift + h/2
    slab(name+'-body', width, h, .035, .02, graphite, e, (0, 0, z), .005)
    slab(name+'-glass', width-.008, h-.008, .003, .017, glass, e, (0, -.001, z), .001)
    picture(name+'-screen', sW, sH, .006, screen_material(name, file), e, (0, -.0018, z))
    box(name+'-neck', .2, .022, .62, graphite, e, (0, .075, .32), .006)
    f = slab(name+'-foot', .56, .4, .014, .03, graphite, e, (0, .09, .014), .004); f.rotation_euler = (math.radians(-90), 0, 0)
def laptop(name, file, width, at, turn, parent, aspect=1.6):
    e = empty(name, at, turn, parent); b = .018; sW = width-2*b; sH = sW/aspect; lid = sH + 2*b + .012; depth = lid*.98; t = .03
    base = slab(name+'-base', width, depth, t, .04, graphite, e, (0, -depth/2, 0), .007); base.rotation_euler = (math.radians(90), 0, 0)
    kw = width*.86/14
    for row in range(5):
        for c in range(14): box('key', kw*.84, kw*.8, .004, keys, e, ((c-6.5)*kw, -.1*depth-row*kw*.98-.02, t+.0015), 0)
    p = slab(name+'-pad', width*.34, depth*.36, .002, .012, material('pad', (.06, .063, .07), 1, .25), e, (0, -depth*.79, t-.0005), 0); p.rotation_euler = (math.radians(90), 0, 0); p.location.z = t-.001
    top = bpy.data.objects.new(name+'-lid', None); S.collection.objects.link(top); top.parent = e; top.location = (0, .002, t*.6); top.rotation_euler = (math.radians(-14), 0, 0)
    slab(name+'-lid-body', width, lid, .016, .035, graphite, top, (0, 0, lid/2+.008), .005)
    slab(name+'-lid-glass', width-.008, lid-.008, .003, .032, glass, top, (0, -.001, lid/2+.008), .001)
    picture(name+'-screen', sW, sH, .008, screen_material(name, file), top, (0, -.0018, lid/2+.014))

PHONE = (900, 1898)
G = {n: empty(n, (0, 0, 0), 0) for n in ('track', 'letec', 'voxline', 'octet')}
monitor('t-desk', 'public/img/track-desk.webp', 1.72, (-2.16, .42, 0), 13, G['track'])
phone('t-phone', 'public/img/track-chart-fr.webp', PHONE, 1.1, (-1.47, -.34, 0), -7, G['track'], steel)
phone('l-back', 'public/img/letec-stop.webp', PHONE, 1.1, (-.80, .22, 0), 11, G['letec'])
phone('l-front', 'public/img/letec-plan.webp', PHONE, 1.1, (-.25, -.22, 0), -5, G['letec'])
laptop('v', 'public/img/voxline-desk.webp', 1.66, (.98, .10, 0), -5, G['voxline'])
monitor('o', 'tools/octet-screen.webp', 1.72, (2.30, .50, 0), -13, G['octet'])

bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=30)
floor = obj('floor', bm, material('floor', (.8, .81, .83), 0, .6), None, False); floor.is_shadow_catcher = True

def light(name, at, to, size, power, color=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = color
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.visible_camera = False; o.location = at; o.rotation_euler = (Vector(to)-Vector(at)).to_track_quat('-Z', 'Y').to_euler()
light('key', (-3.5, -3.5, 5.5), (0, 0, .4), (3.5, 3.5), 330)
light('back', (1.5, 4.5, 3.6), (0, 0, .5), (7, 1.2), 260)
light('left', (-6, .5, 1.6), (-1, 0, .6), (.8, 3), 90)
light('right', (6, .5, 1.6), (1, 0, .6), (.8, 3), 90)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.86, .89, .94, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55

cam = bpy.data.cameras.new('c'); c = bpy.data.objects.new('c', cam); S.collection.objects.link(c); S.camera = c
c.location = (0, -11.5, 1.75); c.rotation_euler = (Vector((0, 0, .60))-Vector(c.location)).to_track_quat('-Z', 'Y').to_euler(); cam.sensor_width = 36; cam.lens = 36*11.6/7.1
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.use_denoising = True; S.cycles.denoiser = 'OPENIMAGEDENOISE'
S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .02; S.cycles.max_bounces = 6
S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'
S.render.resolution_x, S.render.resolution_y = 2880, 900
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'

def family(o):
    yield o
    for k in o.children: yield from family(k)
def draw(name, percent, samples):
    S.render.resolution_percentage = round(percent*SCALE/100); S.cycles.samples = samples; S.render.filepath = str(WORK/f'{name}.png')
    bpy.ops.render.render(write_still=True); print(name, 'drawn', flush=True)
    return np.asarray(Image.open(WORK/f'{name}.png').convert('RGBA')).astype(np.float32)

# ---- all together, screens on then off
lit = draw('lit', 100, 80)
def speak(lang):
    bpy.data.materials['t-phone'].node_tree.nodes['Image Texture'].image = bpy.data.images.load(capture(f'public/img/track-chart-{lang}.webp'))
speak('en'); S.render.use_border = True; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = .05, .37, 0, 1
lit_en = draw('lit-en', 100, 80); S.render.use_border = False; speak('fr')
for b in SCREENS: b.inputs['Emission Strength'].default_value = 0
off = draw('off', 100, 80)
for b in SCREENS: b.inputs['Emission Strength'].default_value = 1
# ---- each app alone, for phones
alone = {}
for name in G:
    for n, g in G.items():
        for o in family(g): o.hide_render = n != name
    alone[name] = draw(name, 61, 64)
    if name == 'track': speak('en'); alone_en = draw('track-en', 61, 64); speak('fr')
for g in G.values():
    for o in family(g): o.hide_render = False
# ---- one flat colour per app, without smoothing: where each one is seen
FLAT = {'track': (1, 0, 0), 'letec': (0, 1, 0), 'voxline': (0, 0, 1), 'octet': (1, 1, 0)}
m = bpy.data.materials.new('flat'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
i, e, u = t.nodes.new('ShaderNodeObjectInfo'), t.nodes.new('ShaderNodeEmission'), t.nodes.new('ShaderNodeOutputMaterial')
t.links.new(i.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], u.inputs[0]); S.view_layers[0].material_override = m; floor.hide_render = True
S.view_settings.view_transform = 'Raw'; S.cycles.use_denoising = False; S.cycles.pixel_filter_type = 'BOX'; S.cycles.filter_width = .01
for n, g in G.items():
    for o in family(g): o.color = (*FLAT[n], 1)
mask = draw('mask', 100, 1)

# ---- the pictures of the page
H, W = off.shape[:2]
ramp = lambda n, size: np.clip(np.minimum(np.arange(n)+.5, n-np.arange(n)-.5)/size, 0, 1)
smooth = lambda t: t*t*(3-2*t)
HAZE = 14  # the floor is a little darker than the page all around: only the real shadows are kept
def soften(im, x, y, solid):
    """The shadows die away before the edge of the picture."""
    h, w = im.shape[:2]; fall = np.ones(h); k = max(1, int(h*y)); fall[-k:] = 1-np.arange(1, k+1)/k
    shade = np.clip((im[..., 3]-HAZE)*255/(255-HAZE), 0, 255)*smooth(ramp(w, w*x))[None, :]*smooth(fall)[:, None]
    im[..., 3] = np.where(solid, im[..., 3], shade)
    return im
save = lambda a, name, size=None, q=88: (lambda im: im.resize(size, Image.LANCZOS) if size else im)(Image.fromarray(np.clip(a+.5, 0, 255).astype(np.uint8), 'RGBA')).save(f'{REPO}/public/img/{name}.webp', quality=q, method=6, alpha_quality=90)
where = {n: (mask[..., 3] > 128) & (np.abs(mask[..., :3]-np.array(c)*255).max(-1) < 60) for n, c in FLAT.items()}
solid = np.any(list(where.values()), axis=0); rows = np.where(solid.any(1))[0]
top, bottom = max(0, rows[0]-int(.012*H)), min(H, rows[-1]+int(.16*H)); bottom -= (bottom-top) % 2
off = soften(off[top:bottom], .075, .17, solid[top:bottom]); h = bottom-top
save(off, 'apps'); save(off, 'apps-1600', (1600, round(1600*h/W)))
data = {'ratio': [W, int(h)], 'apps': {}}
for n, m in where.items():
    m = np.asarray(Image.fromarray((m[top:bottom]*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 0
    ys, xs = np.where(m); x0, x1, y0, y1 = xs.min(), xs.max()+1, ys.min(), ys.max()+1
    for lang, scene, single in (('', lit, alone[n]), ('-en', lit_en, alone_en))[:2 if n == 'track' else 1]:
        a = scene[top:bottom].copy(); a[..., 3] = np.where(m, 255, 0); a[~m] = 0; a = a[y0:y1, x0:x1]; w = x1-x0
        save(a, f'app-{n}{lang}'); save(a, f'app-{n}{lang}-1600', (round(1600*w/W), round(1600*(y1-y0)/W)))
        ys, xs = np.where(alone[n][..., 3] > 250); pad = int(.05*(xs.max()-xs.min()))
        one = single[max(0, ys.min()-pad//2):ys.max()+pad*2, max(0, xs.min()-pad):xs.max()+pad]; one = soften(one, .06, .1, one[..., 3] > 250)
        save(one, f'app-{n}{lang}-alone')
    data['apps'][n] = {'box': [round(float(v), 3) for v in (100*x0/W, 100*y0/h, 100*w/W, 100*(y1-y0)/h)], 'small': round(1600*w/W), 'large': int(w), 'alone': [one.shape[1], one.shape[0]]}
(REPO/'src/data/lineup.json').write_text(json.dumps(data, indent=1) + '\n')
