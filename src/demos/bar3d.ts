// A 20 kg bar and its plates, in three dimensions and at their real size (metres). Nothing is drawn while nothing moves.
import {
  CanvasTexture, CylinderGeometry, DirectionalLight, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RingGeometry, Scene, ShadowMaterial, SphereGeometry, SRGBColorSpace,
  Vector2, WebGLRenderer, BackSide, type BufferGeometry, type Material,
} from "three";

export interface Bar {
  /** The plates of one side, from the collar outwards. */
  load: (plates: number[], animated: boolean) => void;
  /** Turns the bar a little, from -1 to 1. */
  turn: (amount: number, animated: boolean) => void;
}

/** Radius and thickness. Large plates all have the same radius, as in a gym with bumper plates. */
const SIZES: Record<number, [radius: number, thickness: number]> = {
  25: [.225, .07], 20: [.225, .058], 15: [.225, .047], 10: [.225, .037], 5: [.115, .028], 2.5: [.098, .022], 1.25: [.082, .017],
};
const CYAN = 0x06b6d4, SILVER = 0xd3d7de, NIGHT = "#09090b";
const COLLAR = .655, SLEEVE = .415, HOLE = .0255;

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
  return new LatheGeometry(dense, 72).rotateZ(-Math.PI / 2);
}

function lettering(weight: number): CanvasTexture {
  const size = 768, canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;
  pen.translate(size / 2, size / 2);
  pen.fillStyle = NIGHT;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const arc = (text: string, middle: number, font: string, spacing: number) => {
    pen.font = font;
    const widths = [...text].map(letter => pen.measureText(letter).width + spacing), radius = size * .345;
    let angle = middle - widths.reduce((a, b) => a + b, 0) / 2 / radius;
    [...text].forEach((letter, i) => {
      angle += widths[i] / 2 / radius;
      pen.save();
      pen.rotate(angle);
      pen.translate(0, -radius);
      pen.fillText(letter, 0, 0);
      pen.restore();
      angle += widths[i] / 2 / radius;
    });
  };
  arc(`${weight} KG`, 0, `900 ${size * .2}px "Anybody Variable", sans-serif`, 12);
  arc("TRACK", Math.PI, `900 ${size * .2}px "Anybody Variable", sans-serif`, 12);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const breathe = () => new Promise<void>(done => { requestAnimationFrame(() => setTimeout(done)); });

export async function createBar(canvas: HTMLCanvasElement, context: WebGL2RenderingContext): Promise<Bar> {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, .1, 20);

  // What the steel reflects: a dark room, long white lamps, and the cyan of the app from behind.
  const studio = new Scene(), panel = (w: number, h: number, light: number, x: number, y: number, z: number, color = 0xffffff) => {
    const material = new MeshBasicMaterial({ color });
    material.color.multiplyScalar(light);
    const lamp = new Mesh(new PlaneGeometry(w, h), material);
    lamp.position.set(x, y, z);
    lamp.lookAt(0, 0, 0);
    studio.add(lamp);
  };
  studio.add(new Mesh(new SphereGeometry(10, 32, 16), new MeshBasicMaterial({ color: 0x1b1c20, side: BackSide })));
  panel(9, 1.6, 9, 0, 6, 1.5);
  panel(1.4, 5, 6, 6, 1.6, 4);
  panel(1.2, 5, 4, -6.5, 1, 2.5);
  panel(3.5, 3, 2.6, 7.5, .4, .4);
  panel(9, 2.2, 7, 0, 1.4, -7, CYAN);
  // Each step asks the graphics card for new programs: the page breathes between them.
  const generator = new PMREMGenerator(renderer);
  await breathe();
  await renderer.compileAsync(studio, camera);
  await breathe();
  scene.environment = generator.fromScene(studio).texture;
  generator.dispose();
  await breathe();

  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(-.9, 2.6, 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 1024);
  sun.shadow.radius = 7;
  sun.shadow.bias = -.0004;
  sun.shadow.normalBias = .004;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1, bottom: -1, near: .5, far: 6 });
  scene.add(sun);
  const front = new DirectionalLight(0xffffff, 1.5);
  front.position.set(3, .9, 1.6);
  scene.add(front);
  // A pool of light on the floor, without which a shadow could not be seen at night.
  const spot = document.createElement("canvas"), light = spot.getContext("2d")!;
  spot.width = spot.height = 256;
  const pool = light.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, alpha] of [[0, .95], [.35, .62], [.7, .16], [1, 0]]) pool.addColorStop(at, `rgb(74 78 88 / ${alpha})`);
  light.fillStyle = pool;
  light.fillRect(0, 0, 256, 256);
  const lit = new CanvasTexture(spot);
  lit.colorSpace = SRGBColorSpace;
  const ground = (w: number, h: number, y: number, material: Material) => {
    const floor = new Mesh(new PlaneGeometry(w, h), material);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = y;
    floor.receiveShadow = true;
    scene.add(floor);
  };
  ground(4.6, 3, -.001, new MeshBasicMaterial({ map: lit, transparent: true, depthWrite: false, toneMapped: false }));
  ground(12, 8, 0, new ShadowMaterial({ color: 0x050506, opacity: .8 }));

  const steel = new MeshStandardMaterial({ color: 0xd9dde3, metalness: 1, roughness: .24 });
  const satin = new MeshStandardMaterial({ color: 0xc3c8d0, metalness: 1, roughness: .42 });
  const small = new MeshStandardMaterial({ color: CYAN, metalness: 0, roughness: .38 });
  const large = new MeshStandardMaterial({ color: SILVER, metalness: 0, roughness: .5 });
  const solid = (geometry: BufferGeometry, material: Material, parent: Group, x = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.x = x;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rod = (radius: number, length: number) => new CylinderGeometry(radius, radius, length, 40).rotateZ(Math.PI / 2);

  const bar = new Group();
  bar.position.y = .225;
  scene.add(bar);
  solid(rod(.014, COLLAR * 2), satin, bar);
  for (const side of [-1, 1]) {
    solid(rod(.025, SLEEVE), steel, bar, side * (COLLAR + SLEEVE / 2));
    solid(turned([[.012, -.016], [.039, -.016], [.039, .016], [.012, .016]], .004), steel, bar, side * COLLAR);
    solid(turned([[.002, -.004], [.0262, -.004], [.0262, .004], [.002, .004]], .002), satin, bar, side * (COLLAR + SLEEVE));
  }

  const models = new Map<number, Group>();
  const plate = (weight: number): Group => {
    let model = models.get(weight);
    if (!model) {
      model = new Group();
      const [r, thickness] = SIZES[weight], t = thickness / 2;
      if (weight >= 10) {
        solid(turned([[.048, -t * .62], [r * .85, -t * .62], [r * .88, -t], [r, -t], [r, t], [r * .88, t], [r * .85, t * .62], [.048, t * .62]], .006), large, model);
        solid(turned([[HOLE, -t * .8], [.05, -t * .8], [.05, t * .8], [HOLE, t * .8]], .003), steel, model);
        const face = new MeshStandardMaterial({ map: lettering(weight), transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 });
        for (const side of [-1, 1]) {
          const letters = new Mesh(new RingGeometry(.052, r * .845, 64), face);
          letters.rotation.y = side * Math.PI / 2;
          letters.position.x = side * (t * .62 + .0006);
          model.add(letters);
        }
      } else solid(turned([[HOLE, -t], [.044, -t], [.05, -t * .6], [r * .8, -t * .6], [r * .86, -t], [r, -t], [r, t], [r * .86, t], [r * .8, t * .6], [.05, t * .6], [.044, t], [HOLE, t]], .003), small, model);
      models.set(weight, model);
    }
    return model.clone();
  };

  interface Loaded { weight: number; pair: [Group, Group]; at: number; goal: number }
  let shown: Loaded[] = [], leaving: Loaded[] = [], angle = 0, goalAngle = 0, frame = 0, last = 0;
  const AWAY = COLLAR + SLEEVE + .75;

  const render = () => {
    for (const { pair, at } of [...shown, ...leaving]) pair.forEach((g, i) => { g.position.x = i ? at : -at; });
    bar.rotation.y = angle;
    renderer.render(scene, camera);
  };
  const step = (now: number) => {
    frame = 0;
    const k = 1 - Math.exp(-Math.min(.05, last ? (now - last) / 1000 : .016) * 13);
    last = now;
    let moving = false;
    const ease = (value: number, goal: number) => { if (Math.abs(goal - value) < .0008) return goal; moving = true; return value + (goal - value) * k; };
    for (const item of [...shown, ...leaving]) item.at = ease(item.at, item.goal);
    leaving = leaving.filter(item => item.at < AWAY - .12 || void item.pair.forEach(g => g.removeFromParent()));
    angle = ease(angle, goalAngle);
    render();
    if (moving) frame = requestAnimationFrame(step); else last = 0;
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(step); };

  const load = (plates: number[], animated: boolean) => {
    let same = 0;
    while (same < plates.length && shown[same]?.weight === plates[same]) same++;
    if (same === plates.length && same === shown.length) return;
    for (const item of shown.splice(same)) { item.goal = AWAY; leaving.push(item); }
    let edge = shown.reduce((x, { weight }) => x + SIZES[weight][1] + .002, COLLAR + .016);
    for (const weight of plates.slice(same)) {
      const goal = edge + SIZES[weight][1] / 2, pair = [plate(weight), plate(weight)] as [Group, Group];
      edge += SIZES[weight][1] + .002;
      pair.forEach((g, i) => { g.rotation.x = (i ? .5 : -.4) + weight * .05; bar.add(g); });
      shown.push({ weight, pair, at: animated ? AWAY : goal, goal });
    }
    if (!animated) { for (const { pair } of leaving) pair.forEach(g => g.removeFromParent()); leaving = []; render(); } else wake();
  };

  const place = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Seen from the front and from one end, low: the near plates loom, the bar runs away.
    const far = Math.max(2.35, 4.6 / camera.aspect);
    camera.position.set(1.5 * far / 2.35, .62 * far / 2.35, 1.75 * far / 2.35);
    camera.lookAt(.12, .2, 0);
    camera.updateProjectionMatrix();
    render();
  };
  // One plate of each kind, so that every program is ready before the first picture.
  const samples = [plate(25), plate(2.5)];
  bar.add(...samples);
  await renderer.compileAsync(scene, camera);
  bar.remove(...samples);
  await breathe();
  place();
  await breathe();
  new ResizeObserver(place).observe(canvas);
  canvas.addEventListener("webglcontextrestored", render);
  return { load, turn: (amount, animated) => { goalAngle = .1 - amount * .16; if (animated) wake(); else { angle = goalAngle; render(); } } };
}
