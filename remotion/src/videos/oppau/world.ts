// Oppau Explosion (21 Sept 1921): dynamite used to loosen caked
// ammonium sulfate/nitrate fertilizer in a BASF silo; ~20,000 prior
// firings, tests said the half-and-half mix was safe, a drier process
// and nitrate-rich pockets likely made one spot sensitive. Two blasts
// at 07:32, a tenth detonated, crater 90 m wide, heard in Munich,
// 80% of Oppau destroyed, 561 died. Respectful memorial: no bodies,
// no one shown in the blast, mourners/candles/flowers, rebuilt town.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 162 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 165, el: 18 },
  11: { az: 162 }, 12: { az: 162 }, 13: { az: 165, el: 18 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private plant = new THREE.Group(); private silo = new THREE.Group();
  private lab = new THREE.Group(); private home = new THREE.Group();
  private town = new THREE.Group(); private crater = new THREE.Group();
  private munich = new THREE.Group(); private memorial = new THREE.Group();
  private gate = new THREE.Group();
  private pileMain: THREE.Group | null = null;
  private pocket: THREE.Mesh | null = null; private pocket2: THREE.Mesh | null = null;
  private jarGlow: THREE.Mesh | null = null; private flash: THREE.Mesh | null = null;
  private sparks: THREE.Mesh[] = []; private drops: THREE.Mesh[] = []; private puffs: THREE.Mesh[] = [];
  private smoke: THREE.Mesh[] = []; private craterSmoke: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = []; private flames: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const brickM = M("brickRed", "#a85a48"), brickD = M("brickDark", "#8c4a3e");
    const pileM = M("fertPile", "#e6ddc8"), pileD = M("fertPileDark", "#cfc2a4");
    const sackM = M("sack", "#c9b183"), grassM = M("grassPlain", "#6aab4f");
    const dirtM = M("dirtPlain", "#8a6a4a"), ashM = M("ash", "#6e6a66"), craterM = M("craterDark", "#4e463e");
    const amber = new THREE.MeshBasicMaterial({ color: "#ffb84a" });
    const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 0.9) });

    const house = (G: THREE.Group, x: number, z: number, h: number, col: string, roofCol: string, broken = false) => {
      const hg = new THREE.Group(); hg.position.set(x, 0, z);
      hg.add(bx(M("house" + col, col), -2.4, 0, -2.0, 2.4, h, 2.0));
      const rf = mesh(new THREE.ConeGeometry(3.5, 2.0, 4), lam("roof" + roofCol, () => ({ map: roofHD(roofCol, false) })), 0, h + 1.0, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.1, 1, 0.85);
      if (broken) { rf.rotation.z = 0.28; rf.position.y = h + 0.45; rf.position.x = 0.7; }
      hg.add(rf);
      for (const wx of [-1.25, 1.25]) for (const wy of [0.35, 0.68])
        hg.add(bx(broken && wy > 0.5 ? black : glassSolid, wx - 0.45, h * wy, 2.0, wx + 0.45, h * wy + 1.1, 2.12));
      hg.add(bx(wood, -0.5, 0, 2.0, 0.5, 1.9, 2.12));
      G.add(hg); return hg;
    };
    const tree = (G: THREE.Group, x: number, z: number, s = 1) => {
      const tg = new THREE.Group(); tg.position.set(x, 0, z); tg.scale.setScalar(s);
      tg.add(cyl(M("trunk", "#7a5236"), 0.16, 0.24, 1.8, 0, 0.9, 0, 8));
      tg.add(sph(M("leafA", "#5d9c48"), 1.25, 0, 2.7, 0, 1, 1.1, 1));
      tg.add(sph(M("leafB", "#6cae52"), 0.9, 0.75, 2.1, 0.3));
      tg.add(sph(M("leafC", "#4f8c42"), 0.85, -0.75, 2.2, -0.25));
      G.add(tg);
    };
    const chimney = (G: THREE.Group, x: number, z: number, h: number) => {
      G.add(cyl(brickD, 0.75, 1.05, h, x, h / 2, z, 14));
      G.add(cyl(cream, 0.82, 0.82, 0.7, x, h - 1.1, z, 14));
      G.add(cyl(black, 0.8, 0.8, 0.35, x, h + 0.1, z, 14));
    };
    const siloTower = (G: THREE.Group, x: number, z: number, h: number, r = 2.2) => {
      G.add(cyl(M("siloWall", "#d8cdb2"), r, r * 1.06, h, x, h / 2, z, 20));
      const cap = mesh(new THREE.ConeGeometry(r * 1.12, 1.5, 20), M("siloRoof", "#7d8c9a"), x, h + 0.75, z); G.add(cap);
      for (let i = 1; i < 4; i++) {
        const band = mesh(new THREE.TorusGeometry(r + 0.03, 0.07, 8, 28), steelD, x, (h / 4) * i, z);
        band.rotation.x = Math.PI / 2; G.add(band);
      }
      G.add(bx(steelD, x - 0.55, 0, z + r - 0.05, x + 0.55, 2.1, z + r + 0.12));
    };
    const pile = (G: THREE.Group, x: number, z: number, r: number, h: number) => {
      const pg = new THREE.Group(); pg.position.set(x, 0, z);
      const cone = mesh(new THREE.ConeGeometry(r, h, 26), pileM, 0, h / 2, 0); pg.add(cone);
      pg.add(sph(pileD, r * 0.55, -r * 0.45, h * 0.18, r * 0.3, 1.2, 0.55, 1));
      pg.add(sph(pileM, r * 0.45, r * 0.5, h * 0.14, r * 0.35, 1.15, 0.5, 1));
      // plaster cracks: dark thin angled strips on the face
      for (let i = 0; i < 6; i++) {
        const cr = bx(M("crack", "#8a7d63"), -0.05, 0, 0, 0.05, h * (0.35 + (i % 3) * 0.14), 0.06);
        cr.position.set(-r * 0.55 + i * r * 0.22, h * 0.42, r * (0.62 - Math.abs(i - 2.5) * 0.13));
        cr.rotation.z = (i % 2 ? 1 : -1) * 0.35; pg.add(cr);
      }
      G.add(pg); return pg;
    };
    const dynamite = (G: THREE.Group, x: number, y: number, z: number) => {
      const dg = new THREE.Group(); dg.position.set(x, y, z); dg.rotation.z = 0.5; dg.scale.setScalar(0.62);
      for (let i = 0; i < 3; i++) dg.add(cyl(red, 0.14, 0.14, 1.15, (i - 1) * 0.3, 0, 0, 10));
      dg.add(bx(black, -0.5, -0.14, -0.17, 0.5, 0.14, 0.17));
      const fuse = cyl(black, 0.035, 0.035, 1.1, 0.35, 0.85, 0, 6); fuse.rotation.z = -0.6; dg.add(fuse);
      const spark = sph(glowMat, 0.11, 0.68, 1.32, 0); spark.castShadow = false; dg.add(spark);
      this.sparks.push(spark);
      G.add(dg); return dg;
    };
    const sacks = (G: THREE.Group, x: number, z: number, n = 5) => {
      for (let i = 0; i < n; i++)
        G.add(sph(sackM, 0.62, x + (i % 3) * 1.05, 0.42 + Math.floor(i / 3) * 0.72, z + (i % 2) * 0.3, 1.05, 0.68, 0.85));
    };
    const ground = (G: THREE.Group, mat: THREE.Material, y = -0.02) => {
      const g = mesh(new THREE.PlaneGeometry(240, 140), mat, 0, y, -25);
      g.rotation.x = -Math.PI / 2; g.castShadow = false; G.add(g);
    };
    const flowers = (G: THREE.Group, cx: number, cz: number, n = 22) => {
      const cols = ["#e8762a", "#e8b93a", "#c25a7a", "#f7f2e4", "#b54a52"];
      for (let i = 0; i < n; i++) {
        const fx = cx + ((i * 53) % 70) / 10 - 3.5, fz = cz + ((i * 37) % 30) / 10 - 1.5;
        G.add(cyl(M("stem", "#4f8c42"), 0.03, 0.03, 0.5, fx, 0.25, fz, 6));
        G.add(sph(M("flower" + (i % 5), cols[i % 5]), 0.17, fx, 0.58, fz));
      }
    };

    // ---------- plant exterior + fields (shots 2, 14) ----------
    {
      const G = this.plant;
      ground(G, grassM);
      // field rows foreground sides
      for (let i = 0; i < 7; i++) {
        G.add(bx(M("fieldA", i % 2 ? "#7db85a" : "#c9b458"), -26 + i * 3.4, 0, 7, -23.4 + i * 3.4, 0.12, 15));
        G.add(bx(M("fieldB", i % 2 ? "#c9b458" : "#7db85a"), 8 + i * 3.4, 0, 7, 10.6 + i * 3.4, 0.12, 15));
      }
      G.add(bx(dirtM, -3.2, 0, 2, 3.2, 0.14, 14)); // yard path
      // factory hall + chimneys + silos behind
      G.add(bx(brickM, -11, 0, -13, 11, 6.2, -7));
      const hallRoof = mesh(new THREE.ConeGeometry(12.5, 3.0, 4), M("hallRoof", "#6e7f8c"), 0, 7.7, -10);
      hallRoof.rotation.y = Math.PI / 4; hallRoof.scale.set(1.15, 1, 0.42); G.add(hallRoof);
      for (let i = 0; i < 7; i++) G.add(bx(glassSolid, -9 + i * 3 - 0.8, 2.2, -7, -9 + i * 3 + 0.8, 5.0, -6.86));
      chimney(G, -8.5, -11, 13); chimney(G, 8.5, -11, 11.5);
      siloTower(G, -5.6, -6.6, 8.6, 2.1); siloTower(G, 5.6, -6.6, 8.6, 2.1);
      siloTower(G, 0, -7.4, 10, 2.5);
      // gate posts + fence (shot 14 gate closes)
      for (const gx of [-3.4, 3.4]) { G.add(bx(brickD, gx - 0.4, 0, 3.6, gx + 0.4, 3.1, 4.4)); G.add(sph(cream, 0.48, gx, 3.35, 4)); }
      const gate = this.gate; gate.position.set(-3.0, 0, 4.0);
      for (let i = 0; i < 6; i++) gate.add(bx(steelD, i * 1.0, 0.35, -0.06, i * 1.0 + 0.14, 2.35, 0.06));
      gate.add(bx(steelD, 0, 2.2, -0.07, 5.2, 2.42, 0.07)); gate.add(bx(steelD, 0, 0.5, -0.07, 5.2, 0.72, 0.07));
      G.add(gate);
      sacks(G, -6.8, 1.2, 6); sacks(G, 5.4, 1.2, 4);
      tree(G, -10.5, 0.5, 1.15); tree(G, 10.5, 0.5, 1.05); tree(G, -13, -4, 1.3); tree(G, 13, -4, 1.25);
      const b = new Batch();
      for (let i = 0; i < 8; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", -24 + i * 6.8, 0, -17 - (i % 3) * 3, 7 + (i % 4));
      b.build(G, false);
      R.add(G);
    }

    // ---------- silo interior: plaster pile (shots 1,3,4,5,7,8) ----------
    {
      const G = this.silo;
      G.add(bx(M("siloFloor", "#9a8f7a"), -18, -0.35, -9, 18, 0, 11));
      G.add(bx(M("siloWallIn", "#cbbfa2"), -18, 0, -9.4, 18, 13, -8.6));
      for (let i = 0; i < 6; i++) G.add(bx(M("siloRib", "#b3a384"), -15 + i * 6 - 0.35, 0, -8.62, -15 + i * 6 + 0.35, 13, -8.4));
      for (let i = 0; i < 4; i++) G.add(bx(glassSolid, -12 + i * 8 - 1.1, 8.6, -8.62, -12 + i * 8 + 1.1, 11.2, -8.48));
      this.pileMain = pile(G, 0, -2.8, 5.2, 6.6);
      // amber nitrate-rich pocket, revealed in shots 7-8
      const pocket = sph(amber, 1.15, 1.7, 2.5, 0.9, 1.25, 0.9, 0.7);
      pocket.castShadow = false; this.pocket = pocket; G.add(pocket);
      const pocket2 = sph(amber, 0.7, -2.2, 1.6, 1.1, 1.2, 0.85, 0.65);
      pocket2.castShadow = false; this.pocket2 = pocket2; G.add(pocket2);
      dynamite(G, -1.6, 2.9, 1.05); dynamite(G, 1.55, 2.0, 1.35); dynamite(G, 0.2, 4.05, 0.35);
      // pickaxes leaning + shovels
      for (const px of [-5.8, 5.9]) {
        const handle = cyl(wood, 0.07, 0.07, 2.6, px, 1.15, 2.4, 8); handle.rotation.z = px < 0 ? 0.5 : -0.5; G.add(handle);
        const head = bx(steel, px - 0.85, 2.25, 2.32, px + 0.85, 2.45, 2.48); head.rotation.z = px < 0 ? 0.25 : -0.25; G.add(head);
      }
      sacks(G, -7.6, 2.6, 6); sacks(G, 6.4, 2.6, 5);
      // moisture droplets (shot 4)
      for (let i = 0; i < 26; i++) {
        const drop = sph(new THREE.MeshBasicMaterial({ color: "#9fd4f2", transparent: true, opacity: 0.75 }),
          0.11 + ((i * 37) % 10) / 90, 0, 0, 0, 0.8, 1.35, 0.8);
        drop.castShadow = false; drop.layers.set(NOINK); this.drops.push(drop); G.add(drop);
      }
      // dust puffs for small loosening charges
      for (let i = 0; i < 16; i++) {
        const puff = sph(new THREE.MeshBasicMaterial({ color: "#e8dfca", transparent: true, opacity: 0.5 }),
          0.5, 0, 0, 0);
        puff.castShadow = false; puff.layers.set(NOINK); this.puffs.push(puff); G.add(puff);
      }
      R.add(G);
    }

    // ---------- lab + tally board (shot 6) ----------
    {
      const G = this.lab;
      G.add(bx(M("labFloor", "#b98d5f"), -18, -0.35, -8, 18, 0, 11));
      G.add(bx(M("labWall", "#e8dfc8"), -18, 0, -8.4, 18, 11, -7.8));
      G.add(bx(glassSolid, -13, 4.2, -7.85, -8, 8.6, -7.7));
      G.add(bx(white, -10.65, 4.2, -7.78, -10.35, 8.6, -7.66));
      // tally board: grid of small marks (twenty thousand firings, no text)
      G.add(bx(M("board", "#3e4a42"), -3.6, 3.4, -7.82, 3.6, 8.4, -7.64));
      G.add(bx(wood, -3.85, 3.2, -7.86, 3.85, 3.45, -7.6)); G.add(bx(wood, -3.85, 8.35, -7.86, 3.85, 8.6, -7.6));
      for (let r2 = 0; r2 < 6; r2++) for (let c2 = 0; c2 < 14; c2++)
        G.add(bx(cream, -3.25 + c2 * 0.5, 7.75 - r2 * 0.72, -7.62, -3.05 + c2 * 0.5, 8.05 - r2 * 0.72, -7.56));
      // bench with flasks, jars of pale mixture, balance
      G.add(bx(planks, -6.4, 1.85, -3.2, 6.4, 2.2, 0.6));
      for (const [lx, lz] of [[-5.9, -2.7], [5.9, -2.7], [-5.9, 0.1], [5.9, 0.1]] as const)
        G.add(bx(wood, lx - 0.22, 0, lz - 0.22, lx + 0.22, 1.85, lz + 0.22));
      const flaskCols = ["#7fb6c9", "#a8d4a0", "#e8c45a", "#c9a8d4"];
      for (let i = 0; i < 5; i++) {
        const fx = -5.2 + i * 1.7;
        G.add(cyl(M("flask" + i, flaskCols[i % 4]), 0.16, 0.52, 1.05, fx, 2.72, -1.6, 14));
        G.add(cyl(glassSolid, 0.15, 0.15, 0.7, fx, 3.55, -1.6, 10));
      }
      for (let i = 0; i < 3; i++) {
        G.add(cyl(glassSolid, 0.55, 0.55, 1.25, 3.4 + i * 1.45, 2.82, -1.5, 14));
        G.add(cyl(pileM, 0.48, 0.48, 0.8, 3.4 + i * 1.45, 2.62, -1.5, 12));
        G.add(cyl(red, 0.58, 0.58, 0.18, 3.4 + i * 1.45, 3.52, -1.5, 14));
      }
      // balance scale centre
      G.add(cyl(brassM(), 0.09, 0.13, 1.9, 0, 3.15, -0.6, 10));
      G.add(bx(brassM(), -1.5, 4.02, -0.68, 1.5, 4.14, -0.52));
      for (const sx of [-1.35, 1.35]) {
        G.add(cyl(black, 0.03, 0.03, 0.85, sx, 3.62, -0.6, 6));
        G.add(cyl(brassM(), 0.55, 0.38, 0.22, sx, 3.12, -0.6, 14));
      }
      G.add(sph(pileM, 0.42, -1.35, 3.32, -0.6, 1, 0.6, 1));
      G.add(sph(pileD, 0.42, 1.35, 3.32, -0.6, 1, 0.6, 1));
      sacks(G, -8.2, 1.6, 4); sacks(G, 7.2, 1.6, 4);
      R.add(G);
      function brassM() { return M("brass", "#b07a3a"); }
    }

    // ---------- home sugar jar (shot 9) ----------
    {
      const G = this.home;
      G.add(bx(M("homeFloor", "#b98d5f"), -18, -0.35, -8, 18, 0, 11));
      G.add(bx(M("homeWall", "#f2dfc0"), -18, 0, -8.4, 18, 11, -7.8));
      G.add(bx(glassSolid, -12, 4.0, -7.85, -7, 8.4, -7.7));
      G.add(bx(M("curtain", "#b54a52"), -12.7, 3.8, -7.75, -11.7, 8.7, -7.55));
      G.add(bx(M("curtain2", "#b54a52"), -7.3, 3.8, -7.75, -6.3, 8.7, -7.55));
      G.add(bx(wood, 6.4, 5.2, -7.82, 10.6, 8.0, -7.68));
      G.add(bx(M("picture", "#a8c9a0"), 6.7, 5.5, -7.7, 10.3, 7.7, -7.62));
      G.add(sph(M("picHill", "#6cae52"), 1.1, 8.5, 6.1, -7.58, 1.7, 0.7, 0.2));
      G.add(bx(planks, -4.8, 1.95, -2.8, 4.8, 2.3, 2.0));
      for (const [lx, lz] of [[-4.3, -2.3], [4.3, -2.3], [-4.3, 1.5], [4.3, 1.5]] as const)
        G.add(bx(wood, lx - 0.22, 0, lz - 0.22, lx + 0.22, 1.95, lz + 0.22));
      // giant sugar jar: glass, set-hard sugar block, lid ajar, spoon stuck
      const jar = new THREE.Group(); jar.position.set(0, 2.3, -0.4);
      const glass = twoTone(new THREE.MeshPhongMaterial({ color: "#cfe6f2", specular: "#ffffff", shininess: 90, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), 0.08);
      jar.add(cyl(glass, 1.35, 1.45, 3.1, 0, 1.55, 0, 24));
      jar.add(cyl(white, 1.28, 1.36, 2.15, 0, 1.12, 0, 22)); // set sugar
      jar.add(sph(white, 1.28, 0, 2.2, 0, 1, 0.32, 1));
      const lid = cyl(red, 1.42, 1.42, 0.34, 0.85, 3.35, 0, 24); lid.rotation.z = 0.32; jar.add(lid);
      const spoon = cyl(steel, 0.07, 0.07, 2.9, -0.55, 3.4, 0.25, 8); spoon.rotation.z = 0.42; jar.add(spoon);
      jar.add(sph(steel, 0.34, -1.18, 4.72, 0.25, 1, 1.35, 0.45));
      // amber energy glow inside, grows on "chemical energy"
      const eg = sph(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.4, 0.5), transparent: true, opacity: 0.85 }), 0.85, 0, 1.25, 0.55, 1.15, 0.95, 0.8);
      eg.castShadow = false; this.jarGlow = eg; jar.add(eg);
      G.add(jar);
      // small sugar cubes + teapot for scale
      for (let i = 0; i < 4; i++) G.add(bx(white, -3.4 + (i % 2) * 0.62, 2.3 + Math.floor(i / 2) * 0.58, 0.9, -2.85 + (i % 2) * 0.62, 2.85 + Math.floor(i / 2) * 0.58, 1.45));
      G.add(sph(M("teapot", "#4a7d8c"), 0.85, 3.3, 2.95, 0.7, 1.15, 0.85, 1));
      G.add(cyl(M("teapot2", "#3e6d7c"), 0.3, 0.42, 0.5, 3.3, 3.75, 0.7, 12));
      const rug = cyl(M("rug", "#b54a52"), 3.2, 3.2, 0.08, 0, 0.05, 2.6, 28); rug.scale.z = 0.66; G.add(rug);
      R.add(G);
    }

    // ---------- dawn town + distant plant (shot 10) ----------
    {
      const G = this.town;
      ground(G, grassM);
      G.add(bx(dirtM, -14, 0, 2.6, 14, 0.14, 6.2)); // street
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae"];
      for (const [hx, hh] of [[-13.5, 5.2], [-7.2, 4.6], [7.2, 5.0], [13.5, 5.6]] as const) house(G, hx, -4.8, hh, cols[Math.abs(hx) > 10 ? 1 : 3], hx < 0 ? "#a34a3a" : "#8f97a8");
      // clock tower centre-back, hands near 7:32
      const ct = new THREE.Group(); ct.position.set(0, 0, -11);
      ct.add(bx(brickM, -1.7, 0, -1.7, 1.7, 11.5, 1.7));
      const ctRoof = mesh(new THREE.ConeGeometry(2.6, 3.2, 4), M("ctRoof", "#5a6a7a"), 0, 13.1, 0);
      ctRoof.rotation.y = Math.PI / 4; ct.add(ctRoof);
      const face = cyl(cream, 1.35, 1.35, 0.22, 0, 9.6, 1.72, 24); face.rotation.x = Math.PI / 2; ct.add(face);
      const ring = mesh(new THREE.TorusGeometry(1.35, 0.12, 10, 28), steelD, 0, 9.6, 1.86); ct.add(ring);
      const hourH = bx(black, -0.09, 0, -0.04, 0.09, 0.78, 0.04); hourH.position.set(0, 9.6, 1.9); hourH.rotation.z = -3.85; ct.add(hourH);
      const minH = bx(black, -0.07, 0, -0.04, 0.07, 1.12, 0.04); minH.position.set(0, 9.6, 1.92); minH.rotation.z = -3.35; ct.add(minH);
      ct.add(sph(black, 0.16, 0, 9.6, 1.94));
      G.add(ct);
      // distant plant silhouettes behind town
      chimney(G, -9.5, -17, 13); chimney(G, 10.5, -17, 12);
      siloTower(G, 6.8, -15.5, 10, 2.5); siloTower(G, -6.8, -15.5, 10, 2.5);
      G.add(bx(brickD, -13, 0, -18.5, 13, 5.6, -14.5));
      // explosion flash + fireball + smoke column (animated, distant, no people near)
      const flash = sph(glowMat, 1, -5.5, 7.5, -16, 1, 1, 1); flash.castShadow = false; flash.visible = false;
      this.flash = flash; G.add(flash);
      for (let i = 0; i < 18; i++) {
        const sm = sph(new THREE.MeshBasicMaterial({ color: i % 3 ? "#5a5550" : "#7a7268", transparent: true, opacity: 0.82 }),
          1, 0, 0, -16);
        sm.castShadow = false; sm.visible = false; sm.layers.set(NOINK); this.smoke.push(sm); G.add(sm);
      }
      tree(G, -8.5, 1.2, 1.1); tree(G, 8.5, 1.2, 1.0);
      R.add(G);
    }

    // ---------- crater (shot 11) ----------
    {
      const G = this.crater;
      ground(G, ashM);
      const pit = cyl(craterM, 6.8, 4.6, 1.7, 0, -0.75, -3.5, 30); pit.castShadow = false; G.add(pit);
      const pitWater = cyl(M("pitWater", "#4a6a7a"), 4.4, 4.4, 0.24, 0, -1.35, -3.5, 26); G.add(pitWater);
      const rim = mesh(new THREE.TorusGeometry(6.9, 0.85, 12, 36), M("rim", "#7a6a56"), 0, 0.25, -3.5);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1.25, 0.82, 0.7); G.add(rim);
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2, rr = 8.6 + ((i * 37) % 40) / 10;
        const rub = sph(M("rubble" + (i % 3), ["#8a7d6e", "#6e6258", "#9a8a76"][i % 3]),
          0.34 + ((i * 29) % 10) / 16, Math.cos(a) * rr * 1.2, 0.2, -3.5 + Math.sin(a) * rr * 0.78, 1.25, 0.45, 1);
        rub.rotation.y = i * 1.7; G.add(rub);
      }
      // broken silo walls either side
      for (const sx of [-1, 1]) {
        const wall = bx(M("brokenWall", "#cbbfa2"), sx * 10.5 - 2.6, 0, -9.5, sx * 10.5 + 2.6, 5.2 - (sx > 0 ? 1.4 : 0), -8.7);
        wall.rotation.z = sx * 0.06; G.add(wall);
        const lean = bx(brickM, sx * 8.2 - 0.5, 0, -7.5, sx * 8.2 + 0.5, 6.4, -6.9);
        lean.rotation.z = sx * 0.22; G.add(lean);
      }
      chimney(G, -13.5, -13, 10);
      for (let i = 0; i < 12; i++) {
        const sm = sph(new THREE.MeshBasicMaterial({ color: "#6e6a66", transparent: true, opacity: 0.55 }), 1, 0, 0, -4);
        sm.castShadow = false; sm.layers.set(NOINK); this.craterSmoke.push(sm); G.add(sm);
      }
      R.add(G);
    }

    // ---------- heard in Munich + damaged town (shot 12) ----------
    {
      const G = this.munich;
      ground(G, grassM);
      for (let i = 0; i < 4; i++) {
        const hill = sph(M("hill" + (i % 3), ["#7d9c5a", "#8aa868", "#6e8f52"][i % 3]), 15, -34 + i * 22, -5.5, -30 - (i % 2) * 6, 1.35, 0.5, 0.7);
        hill.castShadow = false; G.add(hill);
      }
      // distant Munich skyline with twin spires
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8"];
      for (let i = 0; i < 7; i++) house(G, -19 + i * 6.2, -21 - (i % 2) * 2.5, 5 + (i % 3) * 1.4, cols[i % 4], i % 2 ? "#8f97a8" : "#a34a3a");
      for (const sx of [-2.2, 2.2]) {
        G.add(bx(cream, sx - 0.85, 0, -23.5, sx + 0.85, 10.5, -21.8));
        const spire = mesh(new THREE.ConeGeometry(1.15, 3.4, 12), M("spire", "#4e7d6a"), sx, 12.2, -22.65); G.add(spire);
        G.add(sph(cream, 0.62, sx, 10.7, -22.65));
      }
      // damaged Oppau houses foreground sides
      house(G, -8.6, -3.5, 5.0, "#e3c2a8", "#a34a3a", true);
      house(G, 8.6, -3.5, 5.4, "#d8cfae", "#8f97a8", true);
      house(G, -12.5, -6.5, 4.6, "#c9d4dc", "#a34a3a", true);
      house(G, 12.5, -6.5, 4.8, "#e8d9b8", "#8f97a8", false);
      for (let i = 0; i < 14; i++)
        G.add(sph(M("debris" + (i % 3), ["#8a7d6e", "#a89a86", "#6e6258"][i % 3]), 0.3 + ((i * 31) % 10) / 18,
          (i % 2 ? 1 : -1) * (5.5 + ((i * 61) % 50) / 10), 0.18, 0.6 + ((i * 37) % 40) / 10, 1.25, 0.42, 1));
      // sound rings travelling toward Munich
      for (let i = 0; i < 4; i++) {
        const ring = mesh(new THREE.TorusGeometry(1, 0.09, 8, 40),
          new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.7 }));
        ring.castShadow = false; ring.layers.set(NOINK); this.rings.push(ring); G.add(ring);
      }
      tree(G, -6.2, 1.0, 0.95); tree(G, 6.2, 1.0, 0.9);
      R.add(G);
    }

    // ---------- memorial + rebuilt town (shots 13, 15) ----------
    {
      const G = this.memorial;
      ground(G, grassM);
      G.add(bx(M("memPath", "#cbbfa2"), -2.6, 0, -4, 2.6, 0.14, 12));
      // obelisk memorial on stepped plinth, wreath, blank plaque (no text)
      G.add(bx(stone, -3.2, 0, -5.2, 3.2, 0.7, -1.4));
      G.add(bx(cream, -2.5, 0.7, -4.7, 2.5, 1.25, -1.9));
      const ob = cyl(M("obelisk", "#9a9284"), 0.55, 1.05, 6.4, 0, 4.45, -3.3, 4);
      ob.rotation.y = Math.PI / 4; G.add(ob);
      const obTip = mesh(new THREE.ConeGeometry(0.78, 1.15, 4), M("obeliskTip", "#8a8274"), 0, 8.2, -3.3);
      obTip.rotation.y = Math.PI / 4; G.add(obTip);
      G.add(bx(M("plaque", "#5a5148"), -0.85, 1.55, -2.28, 0.85, 2.75, -2.12));
      const wreath = mesh(new THREE.TorusGeometry(0.72, 0.24, 10, 24), M("wreath", "#4f8c42"), 0, 1.35, -1.55);
      wreath.rotation.x = 0.5; G.add(wreath);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        G.add(sph(M("wreathFlower" + (i % 3), ["#e8762a", "#f7f2e4", "#c25a7a"][i % 3]), 0.17,
          Math.cos(a) * 0.72, 1.35 + Math.sin(a) * 0.62, -1.38));
      }
      // candles in glass jars along the path
      for (let i = 0; i < 10; i++) {
        const cx = (i % 2 ? 1 : -1) * (1.7 + (i % 3) * 0.5), cz = 0.5 + Math.floor(i / 2) * 1.5;
        G.add(cyl(glassSolid, 0.2, 0.22, 0.55, cx, 0.28, cz, 10));
        const flame = sph(glowMat, 0.13, cx, 0.64, cz, 0.8, 1.4, 0.8);
        flame.castShadow = false; this.flames.push(flame); G.add(flame);
      }
      flowers(G, -4.6, 0.5, 20); flowers(G, 4.6, 0.5, 20); flowers(G, 0, -0.6, 16);
      // rebuilt town behind
      const cols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae", "#e8d9b8"];
      for (let i = 0; i < 6; i++) house(G, -16 + i * 6.4, -13.5 - (i % 2) * 2.2, 5.2 + (i % 3), cols[i], i % 2 ? "#8f97a8" : "#a34a3a");
      const ct = new THREE.Group(); ct.position.set(11.5, 0, -12);
      ct.add(bx(brickM, -1.5, 0, -1.5, 1.5, 10, 1.5));
      const ctRoof = mesh(new THREE.ConeGeometry(2.3, 2.9, 4), M("ctRoof2", "#5a6a7a"), 0, 11.45, 0);
      ctRoof.rotation.y = Math.PI / 4; ct.add(ctRoof);
      const face = cyl(cream, 1.15, 1.15, 0.2, 0, 8.4, 1.52, 24); face.rotation.x = Math.PI / 2; ct.add(face);
      G.add(ct);
      tree(G, -7.5, -2.5, 1.25); tree(G, 7.5, -2.5, 1.2); tree(G, -10.5, 2.5, 1.05); tree(G, 10.5, 2.5, 1.0);
      const b = new Batch();
      for (let i = 0; i < 8; i++) prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", -24 + i * 6.8, 0, -19 - (i % 3) * 3, 7 + (i % 4));
      b.build(G, false);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 1 && id !== 3 && id !== 4 && id !== 5 && id !== 6 && id !== 7 && id !== 8 && id !== 9;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.plant.visible = id === 2 || id === 14;
    this.silo.visible = id === 1 || id === 3 || id === 4 || id === 5 || id === 7 || id === 8;
    this.lab.visible = id === 6;
    this.home.visible = id === 9;
    this.town.visible = id === 10;
    this.crater.visible = id === 11;
    this.munich.visible = id === 12;
    this.memorial.visible = id === 13 || id === 15;
    if (this.pocket) this.pocket.visible = id === 7 || id === 8;
    if (this.pocket2) this.pocket2.visible = id === 7 || id === 8;
    // gate: open in setting, closed while stopped (14), reopening at changed process
    this.gate.visible = id === 14;
    this.gate.rotation.y = id === 14 ? -1.25 * (1 - smooth((tau - 56.8) / 1.2)) - 0.06 : -1.25;
    // sparks flicker on dynamite fuses
    this.sparks.forEach((sp, i) => {
      const on = (id === 1 && tau > 0.45) || id === 5;
      sp.visible = on;
      if (on) sp.scale.setScalar(0.8 + 0.45 * Math.abs(Math.sin(t * 17 + i * 2.4)));
    });
    // pile: compresses in shot 4, small loosening shudder in 1/5
    if (this.pileMain) {
      const squeeze = id === 4 ? smooth((tau - 13.9) / 1.3) : 0;
      const shudder = (id === 1 && tau > 1.1 && tau < 1.9) || (id === 5 && tau > 18.5 && tau < 19.3)
        ? Math.sin(t * 42) * 0.012 : 0;
      this.pileMain.scale.set(1 + squeeze * 0.05 + shudder, 1 - squeeze * 0.1, 1 + squeeze * 0.05);
      this.pileMain.position.y = shudder * 2;
    }
    if (this.pocket && (id === 7 || id === 8)) {
      const pulse = id === 8 ? smooth((tau - 30.25) / 1.4) : smooth((tau - 27.11) / 1.0) * 0.55;
      const sc = 0.75 + pulse * 0.55 + Math.sin(t * 3.2) * 0.05 * pulse;
      this.pocket.scale.set(sc * 1.25, sc * 0.9, sc * 0.7);
    }
    // moisture drops fall onto pile in shot 4
    this.drops.forEach((drop, i) => {
      drop.visible = id === 4;
      if (!drop.visible) return;
      const cyc = ((t * 0.55 + i / 26) % 1);
      drop.position.set(-4.2 + ((i * 53) % 84) / 10, 8.6 - cyc * 5.4, -0.6 + ((i * 37) % 36) / 10);
      (drop.material as THREE.MeshBasicMaterial).opacity = 0.8 * Math.sin(cyc * Math.PI);
    });
    // dust puffs when a small charge loosens the pile (shots 1, 5)
    this.puffs.forEach((puff, i) => {
      const t0 = id === 1 ? 1.12 : id === 5 ? 18.55 : -99;
      const u = (tau - t0) / 1.5;
      puff.visible = u >= 0 && u < 1;
      if (!puff.visible) return;
      const a = (i / 16) * Math.PI * 2;
      puff.position.set(Math.cos(a) * (0.8 + u * 2.6), 2.6 + u * 1.7 + Math.sin(i * 2.1) * 0.5, 1.4 + Math.sin(a) * (0.5 + u * 1.1));
      puff.scale.setScalar(0.55 + u * 1.7);
      (puff.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - u);
    });
    // sugar jar energy glow grows on "chemical energy"
    if (this.jarGlow) {
      const u = smooth((tau - 35.5) / 1.1);
      this.jarGlow.visible = id === 9 && u > 0.02;
      this.jarGlow.scale.setScalar(0.35 + u * 0.95 + Math.sin(t * 4) * 0.05 * u);
    }
    // dawn explosion: two flashes half a second apart, then smoke column (distant)
    if (this.flash) {
      const u1 = (tau - 39.14) / 0.55, u2 = (tau - 39.64) / 0.9;
      const u = u2 >= 0 ? u2 : u1;
      this.flash.visible = id === 10 && u >= 0 && u < 1;
      if (this.flash.visible) {
        const big = u2 >= 0 ? 9.0 : 5.0;
        this.flash.scale.set(big * (0.35 + u * 1.15), big * (0.3 + u * 0.95), big * 0.5);
        this.flash.position.y = 7.2 + u * 3.6;
      }
    }
    this.smoke.forEach((sm, i) => {
      const u = (tau - 39.5) / 1.35;
      sm.visible = id === 10 && u > 0;
      if (!sm.visible) return;
      const cyc = Math.min(1, u * 0.75 + (i / 18) * 0.45);
      sm.position.set(-5.5 + Math.sin(i * 2.7) * (1.2 + cyc * 3.4) + cyc * 2.2, 7.5 + cyc * 9.5 + (i % 4) * 0.7, -16 + Math.cos(i * 1.9) * 1.4);
      sm.scale.setScalar(0.9 + cyc * 2.7);
      (sm.material as THREE.MeshBasicMaterial).opacity = 0.82 * Math.min(1, u * 2) * (1 - cyc * 0.35);
    });
    this.craterSmoke.forEach((sm, i) => {
      sm.visible = id === 11;
      if (!sm.visible) return;
      const cyc = ((t * 0.11 + i / 12) % 1);
      sm.position.set(Math.sin(i * 2.3 + t * 0.4) * 2.6 + cyc * 3.5, 1.2 + cyc * 7.5, -4.5 + Math.cos(i * 1.7) * 1.6);
      sm.scale.setScalar(0.8 + cyc * 2.0);
      (sm.material as THREE.MeshBasicMaterial).opacity = 0.38 * Math.sin(cyc * Math.PI);
    });
    // sound rings expand toward Munich
    this.rings.forEach((ring, i) => {
      ring.visible = id === 12;
      if (!ring.visible) return;
      const cyc = ((t * 0.34 + i / 4) % 1);
      ring.position.set(0, 4.6 + cyc * 1.6, 2 - cyc * 21);
      const rr = 1.6 + cyc * 8.5;
      ring.scale.set(rr, rr * 0.72, 1);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - cyc);
    });
    // candle flames flicker at the memorial
    this.flames.forEach((fl, i) => {
      fl.visible = id === 13 || id === 15;
      if (fl.visible) fl.scale.set(0.8, 1.4 + Math.sin(t * 9 + i * 2.6) * 0.28, 0.8);
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
