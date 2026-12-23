// The world of Track's own film, live: black rubber plates with the logo in relief, a speckled gym floor, neon light.
// Sizes are real, in metres. Nothing is drawn while nothing moves.
import {
  CanvasTexture, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, RepeatWrapping, RingGeometry, Scene, ShapePath,
  SphereGeometry, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, BackSide, type BufferGeometry, type Material, type Object3D,
} from "three";
import { BOLTS, FIGURE, LETTERS, WEIGHTS } from "../data/track-logo.ts";

export interface Stage {
  /** The plates of one side, from the collar outwards. */
  load: (plates: number[], animated: boolean) => void;
  /** Where the camera stands: 0 in front of the first plate, 1 in front of the whole bar. */
  /** Builds a plate before it is needed. */
  prepare: (weight: number) => void;
  view: (progress: number, animated: boolean) => void;
  /** The neon lights up for a moment. */
  flash: () => void;
}

/** Radius and thickness. Large plates all have the same radius, as in a gym with bumper plates. */
const SIZES: Record<number, [radius: number, thickness: number]> = {
  25: [.225, .07], 20: [.225, .06], 15: [.225, .05], 10: [.225, .04], 5: [.115, .028], 2.5: [.098, .022], 1.25: [.082, .017],
};
const CYAN = 0x06b6d4;
const COLLAR = .655, SLEEVE = .415, HOLE = .0255, FACE = .191;

const breathe = () => new Promise<void>(done => { requestAnimationFrame(() => setTimeout(done)); });

/** A solid of revolution around the x axis. Each corner is cut by a small bevel, which is what catches the light. */
function turned(corners: [radius: number, x: number][], bevel: number): BufferGeometry {
  const points: Vector2[] = [];
  corners.forEach(([r, x], i) => {
    const before = corners[(i + corners.length - 1) % corners.length], after = corners[(i + 1) % corners.length];
    for (const [r2, x2] of [before, after]) {
      const length = Math.hypot(r2 - r, x2 - x), cut = Math.min(bevel, length / 2.2) / length;
      points.push(new Vector2(r + (r2 - r) * cut, x + (x2 - x) * cut));
    }
  });
  // Points doubled along each flat, so that flats stay flat and only bevels are shaded round.
  const dense: Vector2[] = [];
  points.forEach((p, i) => {
    const next = points[(i + 1) % points.length];
    dense.push(p, p.clone().lerp(next, .02), p.clone().lerp(next, .98));
  });
  dense.push(points[0].clone());
  return new LatheGeometry(dense, 96).rotateZ(-Math.PI / 2);
}

/** An outline (absolute M, L, H, V, Q, C, Z) in relief, facing +z, its box centred on x and y. */
function relief(outline: string, box: [width: number, height: number], scale: number, depth: number, bevel: number, x = 0, y = 0): BufferGeometry {
  const path = new ShapePath();
  let cx = 0, cy = 0;
  const X = (v: number) => (v - box[0] / 2) * scale + x, Y = (v: number) => (box[1] / 2 - v) * scale + y;
  for (const [, command, rest] of outline.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    if (command === "M") { [cx, cy] = n; path.moveTo(X(cx), Y(cy)); }
    const size = { L: 2, H: 1, V: 1, Q: 4, C: 6 }[command];
    if (size) for (let i = 0; i < n.length; i += size) {
      const p = n.slice(i, i + size);
      if (command === "H") cx = p[0]; else if (command === "V") cy = p[0]; else [cx, cy] = p.slice(-2);
      if (command === "Q") path.quadraticCurveTo(X(p[0]), Y(p[1]), X(cx), Y(cy));
      else if (command === "C") path.bezierCurveTo(X(p[0]), Y(p[1]), X(p[2]), Y(p[3]), X(cx), Y(cy));
      else path.lineTo(X(cx), Y(cy));
    }
  }
  return new ExtrudeGeometry(path.toShapes(), { depth, curveSegments: 6, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
}

/** A picture drawn once, for a texture. */
function drawn(size: number, draw: (pen: CanvasRenderingContext2D, random: () => number) => void, colour = true): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  let seed = 7;
  draw(canvas.getContext("2d")!, () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
  const texture = new CanvasTexture(canvas);
  if (colour) texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export async function createStage(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): Promise<Stage> {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, .05, 30);

  // ---- light: a dark gym, one long white lamp above, two tubes behind, white and cyan
  const studio = new Scene(), panel = (w: number, h: number, light: number, x: number, y: number, z: number, color = 0xffffff) => {
    const material = new MeshBasicMaterial({ color });
    material.color.multiplyScalar(light);
    const lamp = new Mesh(new PlaneGeometry(w, h), material);
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    studio.add(lamp);
  };
  studio.add(new Mesh(new SphereGeometry(10, 32, 16), new MeshBasicMaterial({ color: 0x0e1013, side: BackSide })));
  panel(9, 1.5, 9, 0, 6, 1.5);
  panel(1.2, 5, 5.5, 6, 2.6, 4.5);
  panel(.8, 6, 3, -6.5, 1, 2.5);
  panel(8, 4, .22, 0, -5, 1);
  panel(.5, 6, 9, 4.6, 1.4, -5.5, CYAN);
  panel(.5, 6, 6, -2.5, 1.4, -6.5, CYAN);
  const generator = new PMREMGenerator(renderer);
  await breathe();
  // Each step asks the graphics card for new programs: the page breathes between them.
  await renderer.compileAsync(studio, camera);
  await breathe();
  scene.environment = generator.fromScene(studio).texture;
  generator.dispose();
  await breathe();

  const sun = new DirectionalLight(0xffffff, 3.8);
  sun.position.set(1.5, 2.9, 1.15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 1024);
  sun.shadow.radius = 6;
  sun.shadow.bias = -.0003;
  sun.shadow.normalBias = .002;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1, bottom: -1, near: .5, far: 6 });
  scene.add(sun);
  const front = new DirectionalLight(0xf2f6ff, .55);
  front.position.set(3, .7, 1.4);
  scene.add(front);
  // The two tubes behind: they draw a cyan edge on what is black, and a pool on the floor.
  const neon = [new PointLight(CYAN, 1, 5, 1.4), new PointLight(CYAN, 1, 5, 1.4)];
  neon[0].position.set(.5, .75, -1.35);
  neon[1].position.set(-1.5, .7, -1.1);
  scene.add(...neon);

  // ---- materials
  const grain = drawn(256, (pen, random) => {
    const image = pen.createImageData(256, 256);
    for (let i = 0; i < image.data.length; i += 4) { const v = 150 + random() * 105; image.data.set([v, v, v, 255], i); }
    pen.putImageData(image, 0, 0);
  }, false);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  const cast = drawn(512, (pen, random) => {
    pen.fillStyle = "#dcdfe3";
    pen.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const x = random() * 512, y = random() * 512, r = 8 + random() * 60, blot = pen.createRadialGradient(x, y, 0, x, y, r), dark = random() < .55;
      blot.addColorStop(0, dark ? "rgb(150 155 162 / .10)" : "rgb(255 255 255 / .10)");
      blot.addColorStop(1, dark ? "rgb(150 155 162 / 0)" : "rgb(255 255 255 / 0)");
      pen.fillStyle = blot;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 500; i++) { pen.fillStyle = `rgb(60 64 70 / ${random() * .3})`; pen.fillRect(random() * 512, random() * 512, 1 + random() * 1.5, 1 + random() * 1.5); }
  });
  cast.wrapS = cast.wrapT = RepeatWrapping;
  cast.repeat.set(4, 4);
  const rough = grain.clone();
  rough.repeat.set(24, 5);
  const steel = new MeshStandardMaterial({ color: 0xd9dde3, metalness: 1, roughness: .2 });
  const satin = new MeshStandardMaterial({ color: 0xb9bec6, metalness: 1, roughness: .4 });
  const rubber = new MeshStandardMaterial({ color: 0x25282c, metalness: 0, roughness: .6, bumpMap: rough, bumpScale: .3 });
  const paint = new MeshStandardMaterial({ color: 0x8c9299, metalness: .3, roughness: .55 });
  const metal = new MeshStandardMaterial({ map: cast, metalness: .25, roughness: .46 });
  const shade = new MeshStandardMaterial({ color: 0x7b8087, metalness: .3, roughness: .5 });
  const light = new MeshStandardMaterial({ color: 0x0aa5bd, metalness: 0, roughness: .42, emissive: CYAN, emissiveIntensity: .2 });

  const solid = (geometry: BufferGeometry, material: Material, parent: Object3D, x = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.x = x;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rod = (radius: number, length: number) => new CylinderGeometry(radius, radius, length, 48).rotateZ(Math.PI / 2);

  // ---- floor: black rubber with flecks, which fades into the night
  const flecks = drawn(1024, (pen, random) => {
    pen.fillStyle = "#1c1e21";
    pen.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 3600; i++) {
      const x = random() * 1024, y = random() * 1024, size = .8 + random() ** 4 * 9, tint = random();
      pen.fillStyle = tint < .1 ? "#22a7bd" : tint < .16 ? "#0f6674" : tint < .4 ? "#c4c9cf" : tint < .7 ? "#6d737b" : "#3a3f45";
      pen.globalAlpha = .35 + random() * .65;
      pen.beginPath();
      for (let k = 0, turn = random() * 6; k < 5; k++) pen.lineTo(x + Math.cos(turn + k * 1.257) * size * (.4 + random() * .6), y + Math.sin(turn + k * 1.257) * size * (.4 + random() * .6));
      pen.fill();
    }
  });
  flecks.wrapS = flecks.wrapT = RepeatWrapping;
  flecks.repeat.set(9, 7);
  const fade = drawn(256, pen => {
    const pool = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [at, value] of [[0, 255], [.25, 235], [.5, 120], [.75, 30], [1, 0]]) pool.addColorStop(at, `rgb(${value} ${value} ${value})`);
    pen.fillStyle = pool;
    pen.fillRect(0, 0, 256, 256);
  }, false);
  const floor = new Mesh(new PlaneGeometry(6.4, 5), new MeshStandardMaterial({ map: flecks, alphaMap: fade, transparent: true, roughness: .62, metalness: 0, bumpMap: flecks, bumpScale: .5 }));
  floor.material.color.setScalar(1.4);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- the bar
  const bar = new Group();
  bar.position.y = .225;
  scene.add(bar);
  solid(rod(.014, COLLAR * 2), satin, bar);
  for (const side of [-1, 1]) {
    solid(rod(.025, SLEEVE), steel, bar, side * (COLLAR + SLEEVE / 2));
    solid(turned([[.012, -.016], [.039, -.016], [.039, .016], [.012, .016]], .004), steel, bar, side * COLLAR);
    solid(turned([[.0165, -.003], [.0262, -.003], [.0262, .005], [.0165, .005]], .0015), steel, bar, side * (COLLAR + SLEEVE));
    solid(rod(.0165, .004), shade, bar, side * (COLLAR + SLEEVE + .001));
    solid(rod(.0032, .0068), rubber, bar, side * (COLLAR + SLEEVE + .001));
  }

  // ---- plates
  const models = new Map<number, Group>();
  const LOGO = .262 / 1000;
  // The logo is the same on every plate: its relief is built once, .01 deep, and pressed to the depth each plate has.
  const DEEP = .01, logo = [relief(LETTERS, [1000, 267], LOGO, DEEP, .0012, 0, .1035), relief(FIGURE, [1000, 267], LOGO, DEEP, .0008, 0, .1035),
    ...BOLTS.map((bolt, i) => relief(bolt, [i ? 2322 : -322, 267], .00031, DEEP, .0012, i ? .122 : -.122, 0))];
  const plate = (weight: number): Group => {
    let model = models.get(weight);
    if (!model) {
      model = new Group();
      const [r, thickness] = SIZES[weight], t = thickness / 2;
      if (weight >= 10) {
        const face = t * .58, depth = t * .26;
        solid(turned([[.052, -face], [FACE, -face], [FACE + .006, -t], [r, -t], [r, t], [FACE + .006, t], [FACE, face], [.052, face]], .005), rubber, model);
        solid(turned([[HOLE, -t * .7], [.034, -t * .7], [.037, -t * .86], [.053, -t * .86], [.053, t * .86], [.037, t * .86], [.034, t * .7], [HOLE, t * .7]], .002), satin, model);
        const front = new Group();
        logo.forEach((shape, i) => { solid(shape, [metal, shade, light, light][i], front).scale.z = (depth + (i === 1 ? .0022 : 0)) / DEEP; });
        const [width, number] = WEIGHTS[weight];
        solid(relief(number, [width, 100], .00043, depth, .0012, 0, -.113), metal, front);
        for (const [inner, outer] of [[.0665, .0715], [.183, .1865]]) { const ring = solid(new RingGeometry(inner, outer, 96), paint, front); ring.castShadow = false; ring.position.z = .0006; }
        for (const side of [-1, 1]) {
          const copy = front.clone();
          copy.rotation.y = side * Math.PI / 2;
          copy.position.x = side * face;
          model.add(copy);
        }
      } else {
        solid(turned([[HOLE, -t], [.044, -t], [.05, -t * .6], [r * .8, -t * .6], [r * .86, -t], [r, -t], [r, t], [r * .86, t], [r * .8, t * .6], [.05, t * .6], [.044, t], [HOLE, t]], .003), satin, model);
        for (const side of [-1, 1]) {
          const ring = solid(new RingGeometry(r * .72, r * .775, 96), light, model, side * (t * .6 + .0006));
          ring.rotation.y = side * Math.PI / 2;
          ring.castShadow = false;
        }
      }
      models.set(weight, model);
    }
    return model.clone();
  };

  // A plate never leaves to make room for another: it changes where it is. Only plates in excess go, only missing ones come.
  interface Loaded { weight: number; pair: [Group, Group]; at: number; goal: number; speed: number; /** Its size against its true one, while it changes. */ size: number }
  let wanted: number[] = [], shown: Loaded[] = [], leaving: Loaded[] = [], frame = 0, last = 0, glow = 0, progress = 0, goalProgress = 0, stale = false;
  /** Far enough along the bar to be outside the picture: the wider the window, the further. */
  const away = () => Math.max(2.1, 2.3 * width / height);

  // ---- camera: from the face of the near plate to the whole bar
  let width = 0, height = 0;
  const from = new Vector3(), to = new Vector3(), target = new Vector3();
  const frameShot = () => {
    const aspect = width / height, tall = aspect < .9, k = progress * progress * (3 - 2 * progress);
    const mix = (a: number, b: number) => a + (b - a) * k;
    // Angle around the bar (0: from the front, 90: from its end), height of the eye, distance.
    const angle = mix(tall ? 75 : 71, tall ? 60 : 50) * Math.PI / 180, rise = mix(7, 13) * Math.PI / 180;
    // Upright, the whole plate stands just under the name of the app: as wide as the screen, .551 being its radius seen from 1 m away.
    const face = Math.max(1.9, 1.06 / Math.max(.4, aspect));
    const distance = mix(tall ? face : Math.max(1.12, 1.75 / aspect), tall ? 2.62 / Math.max(.4, aspect) : Math.max(2.95, 4.7 / aspect));
    from.set(.74, .225, 0);
    to.set(tall ? .2 : .1, .17, 0);
    target.lerpVectors(from, to, k);
    camera.position.set(target.x + Math.sin(angle) * Math.cos(rise) * distance, target.y + Math.sin(rise) * distance, target.z + Math.cos(angle) * Math.cos(rise) * distance);
    camera.lookAt(target);
    camera.aspect = aspect;
    camera.setViewOffset(width, height, mix(tall ? 0 : -.21 * width, tall ? 0 : -.05 * width), mix(tall ? .5 * height - .551 * height / face - .04 * width : 0, tall ? -.17 * height : -.22 * height), width, height);
  };

  const render = () => {
    stale = false;
    for (const { pair, at, size } of [...shown, ...leaving]) pair.forEach((g, i) => { g.position.x = i ? at : -at; g.scale.set(1, size, size); });
    light.emissiveIntensity = .2 + glow * 1.1;
    for (const lamp of neon) lamp.intensity = 1.9 + glow * 4;
    frameShot();
    renderer.render(scene, camera);
  };
  const step = (now: number) => {
    frame = 0;
    const seconds = Math.min(.05, last ? (now - last) / 1000 : .016), k = 1 - Math.exp(-seconds * 10);
    last = now;
    let moving = false;
    const ease = (value: number, goal: number) => { if (value !== goal) moving = true; return Math.abs(goal - value) < .0008 ? goal : value + (goal - value) * k; };
    for (const item of shown) { item.at = ease(item.at, item.goal); item.size = ease(item.size, 1); }
    if (leaving.length) {
      moving = true;
      for (const item of leaving) { item.speed += 20 * seconds; item.at += item.speed * seconds; }
      leaving = leaving.filter(item => item.at < away() || void item.pair.forEach(g => g.removeFromParent()));
      if (!leaving.length) enter(true);
    }
    // The camera follows the scroll with a little weight: a mouse wheel moves in jumps.
    if (Math.abs(goalProgress - progress) > .0004) { progress += (goalProgress - progress) * (1 - Math.exp(-seconds * 11)); moving = true; } else if (progress !== goalProgress) { progress = goalProgress; stale = true; }
    if (glow > .01) { glow *= Math.exp(-seconds * 3.2); moving = true; } else if (glow) { glow = 0; stale = true; }
    if (moving || stale) render();
    if (moving) frame = requestAnimationFrame(step); else last = 0;
  };
  const wake = () => { stale = true; if (!frame) frame = requestAnimationFrame(step); };

  const pairOf = (weight: number) => {
    const pair = [plate(weight), plate(weight)] as [Group, Group];
    pair.forEach((g, i) => { g.rotation.x = i ? 0 : -.5; bar.add(g); });
    return pair;
  };
  /** Puts on the bar the plates that are wanted and not there yet, the inner ones first. */
  const enter = (animated: boolean) => {
    wanted.slice(shown.length).forEach((weight, n) => shown.push({ weight, pair: pairOf(weight), at: away() + n * .5, goal: 0, speed: 0, size: 1 }));
    let edge = COLLAR + .016;
    for (const item of shown) {
      const thickness = SIZES[item.weight][1];
      item.goal = edge + thickness / 2;
      edge += thickness + .002;
      if (!animated) { item.at = item.goal; item.size = 1; }
    }
  };
  const load = (plates: number[], animated: boolean) => {
    if (plates.join() === wanted.join()) return;
    wanted = plates;
    leaving.push(...shown.splice(plates.length).map(item => ({ ...item, speed: 0 })));
    shown.forEach((item, i) => {
      const weight = plates[i];
      if (item.weight === weight) return;
      item.pair.forEach(g => g.removeFromParent());
      item.pair = pairOf(weight);
      item.size *= SIZES[item.weight][0] / SIZES[weight][0];
      item.weight = weight;
    });
    if (!animated) { for (const { pair } of leaving) pair.forEach(g => g.removeFromParent()); leaving = []; }
    if (!leaving.length) enter(animated);
    wake();
  };

  const place = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(width < 700 ? 1.75 : 2, devicePixelRatio || 1));
    renderer.setSize(width, height, false);
    render();
  };
  // One plate of each kind, so that every program is ready before the first picture.
  const samples = [plate(25), plate(2.5)];
  await breathe();
  bar.add(...samples);
  await renderer.compileAsync(scene, camera);
  bar.remove(...samples);
  await breathe();
  place();
  await breathe();
  new ResizeObserver(place).observe(canvas);
  canvas.addEventListener("webglcontextrestored", render);
  return { load, prepare: weight => { plate(weight); }, view: (value, animated) => { if (value === goalProgress) return; goalProgress = value; if (!animated) progress = value; wake(); }, flash: () => { glow = 1; wake(); } };
}
