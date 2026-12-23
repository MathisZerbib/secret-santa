import { PAPERS, type GiftPaper } from "./papers";

/**
 * Rendu WebGL des paquets cadeaux. Un seul contexte est partagé par tous les paquets de la page
 * (les navigateurs en limitent le nombre) : on dessine hors écran, puis on copie dans chaque <canvas>.
 * Unité : la largeur de la boîte vaut 1. Axe y vers le haut, z vers nous.
 */
export interface GiftPose {
  /** Rotation et inclinaison, en radians. */
  ry: number;
  rx: number;
  y: number;
  /** Écrasement vertical, 0 au repos. */
  squash: number;
  /** Couvercle : 0 posé, 1 envolé. */
  lid: number;
  lidY: number;
  lidTilt: number;
  bow: number;
  /** Souplesse du nœud : retard en rotation et affaissement. */
  twist: number;
  flex: number;
  /** Ruban tiré : 0 nœud entier, 1 boucles entièrement défaites. */
  untie?: number;
  /** Lumière qui sort de la boîte, de 0 à 1. */
  glow?: number;
  /** Couvercle projeté : bascule vers l'arrière et dérive latérale. */
  lidTurn?: number;
  lidX?: number;
  /** Couvercle parti, on ne le dessine plus. */
  lidOff?: boolean;
}
/** Un paquet dans une scène : centre et largeur en pixels CSS. */
export interface GiftSprite { paper: GiftPaper; pose: GiftPose; x: number; y: number; size: number }
/** Ruban libre : points en pixels, profondeur z et vrille en radians. */
export interface GiftRibbon { points: Array<{ x: number; y: number; z: number; roll: number }>; width: number; x: number; y: number; size: number }
/** Zone dessinée autour du centre du paquet, en largeurs de boîte. */
export interface GiftView { x: number; top: number; bottom: number }

const H = 0.74;
const LW = 1.07;
const LH = 0.2;
const R = 0.17;
const CAMERA = 5.5;
const LID_Y = H / 2 - LH * 0.28;

type V3 = [number, number, number];
class Mesh {
  v: number[] = [];
  i: number[] = [];
  /** Grille de points (position, normale, uv), n × m carreaux. */
  grid(n: number, m: number, at: (a: number, b: number) => [V3, V3, number, number]) {
    const base = this.v.length / 8;
    for (let a = 0; a <= n; a++) for (let b = 0; b <= m; b++) { const [p, q, s, t] = at(a / n, b / m); this.v.push(...p, ...q, s, t); }
    for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const k = base + a * (m + 1) + b; this.i.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); }
  }
  /** Boîte aux arêtes adoucies. */
  box(hx: number, hy: number, hz: number, r: number, n = 10) {
    const faces: Array<[V3, V3, V3]> = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]]];
    const h = [hx, hy, hz];
    // Carreaux serrés près des arêtes, là où la surface tourne.
    const ease = (t: number) => { const c = t * 2 - 1; return Math.sign(c) * (1 - Math.pow(1 - Math.abs(c), 2.6)); };
    for (const [u, v, w] of faces) this.grid(n, n, (a, b) => {
      const p = [0, 1, 2].map((k) => (u[k] * ease(a) + v[k] * ease(b) + w[k]) * h[k]);
      const inner = p.map((c, k) => Math.max(-h[k] + r, Math.min(h[k] - r, c)));
      const d = p.map((c, k) => c - inner[k]);
      const l = Math.hypot(...d) || 1;
      const q = d.map((c) => c / l) as V3;
      const pos = inner.map((c, k) => c + q[k] * r) as V3;
      const dot = (e: V3) => e[0] * p[0] + e[1] * p[1] + e[2] * p[2];
      return [pos, q, dot(u), dot(v)];
    });
  }
  /** Ruban le long d'un chemin du plan (x, y), tourné de `yaw`. s suit le ruban, t sa largeur. */
  ribbon(path: (t: number) => [number, number], width: (t: number) => number, yaw: number, puff: number, n: number, tag = 0) {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const point = (a: number, b: number): V3 => {
      const e = 1e-3;
      const [x, y] = path(a);
      const [x0, y0] = path(Math.max(0, a - e));
      const [x1, y1] = path(Math.min(1, a + e));
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const k = puff * (1 - (b * 2 - 1) ** 2);
      const [px, py, pz] = [x - ((y1 - y0) / l) * k, y + ((x1 - x0) / l) * k, (b - 0.5) * width(a)];
      return [px * c + pz * s, py, -px * s + pz * c];
    };
    this.grid(n, 8, (a, b) => {
      const e = 4e-3;
      const [p, q, r2, t2] = [point(Math.max(0, a - e), b), point(Math.min(1, a + e), b), point(a, Math.max(0, b - e)), point(a, Math.min(1, b + e))];
      const [ux, uy, uz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const [vx, vy, vz] = [t2[0] - r2[0], t2[1] - r2[1], t2[2] - r2[2]];
      const nrm: V3 = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux];
      const l = Math.hypot(...nrm) || 1;
      return [point(a, b), nrm.map((g) => g / l) as V3, a + tag, b];
    });
  }
}

const VERT = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
uniform mat4 uModel, uRoom; uniform vec3 uView; uniform vec2 uSoft; uniform float uBow, uShift, uUntie;
varying vec3 vNor, vPos, vEye; varying vec2 vUv;
void main() {
  vec3 p = aPos; vec3 n = aNor;
  float r = length(p.xz);
  // Les boucles rentrent dans le cœur du nœud, les pans retombent.
  if (aUv.x > 1.5) p.y -= uUntie * r * 0.25; else p *= 1.0 - uUntie * 0.9;
  p *= uBow;
  float a = uSoft.x * r; float c = cos(a), s = sin(a);
  p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
  p.y += uSoft.y * r * r;
  vec4 m = uModel * vec4(p, 1.0);
  vec4 q = uRoom * m;
  vNor = mat3(uRoom[0].xyz, uRoom[1].xyz, uRoom[2].xyz) * (mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * n);
  vPos = p; vEye = q.xyz; vUv = aUv;
  float w = 1.0 - q.z / ${CAMERA.toFixed(1)};
  gl_Position = vec4((q.x - uShift * w) / uView.x, (q.y - uView.y * w) / uView.z, -q.z * 0.3, w);
}`;

const FRAG = `
precision highp float;
varying vec3 vNor, vPos, vEye; varying vec2 vUv;
uniform int uMat; uniform sampler2D uTex; uniform vec2 uTile; uniform vec3 uCam; uniform float uGlow; uniform vec3 uDeep, uBody, uSheen, uShade;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 N = normalize(vNor); if (!gl_FrontFacing && uMat == 3) N = -N;
  if (uMat == 4 && N.z < 0.0) N = -N;
  vec3 V = normalize(vec3(0.0, 0.0, ${CAMERA.toFixed(1)}) - vEye);
  vec3 L = normalize(vec3(-0.5, 0.75, 0.62));
  float nd = dot(N, L); float nv = max(dot(N, V), 0.0);
  vec3 col;
  if (uMat == 2) {
    // Intérieur de la boîte : on suit le regard jusqu'à la paroi.
    vec3 d = normalize(vPos - uCam);
    vec3 half_ = vec3(0.485, ${(H / 2).toFixed(3)}, 0.485);
    vec3 t = (sign(d) * half_ - vPos) / d;
    float k = min(t.x, min(t.y, t.z));
    vec3 hit = vPos + d * k;
    float depth = (hit.y + half_.y) / (2.0 * half_.y);
    float side = t.x < t.z ? 0.82 : 1.0;
    col = mix(uDeep * 0.56, uBody * 0.8, smoothstep(-0.1, 1.05, depth)) * side;
    col = mix(col, mix(vec3(1.0, 0.95, 0.76), vec3(0.98, 0.70, 0.22), depth) * (0.4 + 0.6 * side), uGlow);
  } else if (uMat == 3 || uMat == 1 || uMat == 4) {
    // Velours : ombre douce, reflet rasant, grain, et une couture le long des bords.
    float wrap = clamp(nd * 0.62 + 0.38, 0.0, 1.0);
    col = mix(uDeep, uBody, smoothstep(0.0, 0.85, wrap));
    col += uSheen * (pow(1.0 - nv, 3.0) * 0.30 * wrap + pow(max(nd, 0.0), 6.0) * 0.13);
    col *= 0.965 + 0.07 * hash(floor(vPos.xz * 420.0) + floor(vPos.y * 420.0));
    if (uMat >= 3) {
      bool tail = vUv.x > 1.5; float s = tail ? vUv.x - 2.0 : vUv.x; float e = abs(vUv.y - 0.5);
      if (tail && s > 0.80 + 0.40 * e) discard;
      float line = smoothstep(0.022, 0.008, abs(e - 0.425)) * step(0.35, fract(s * (tail ? 15.0 : 26.0)));
      col = mix(col, col * 1.35 + 0.05, line * 0.7);
      // Creux près du cœur du nœud.
      if (uMat == 3) col *= mix(0.45, 1.0, smoothstep(0.05, 0.26, length(vPos.xz)));
    }
  } else {
    vec3 paper = texture2D(uTex, vUv / uTile + 0.5).rgb;
    float lit = 0.70 + 0.40 * nd;
    col = mix(paper * uShade, paper, clamp(lit, 0.0, 1.0));
    col *= clamp(lit + 0.24, 0.45, 1.06);
    vec3 h = normalize(L + V);
    col += pow(max(dot(N, h), 0.0), 28.0) * 0.16;
  }
  // Ombres portées simples : couvercle sur la boîte, nœud sur le couvercle.
  if (uCam.y < 90.0 && uMat != 2) col *= mix(0.55, 1.0, smoothstep(0.0, 0.16, ${(H / 2 - 0.05).toFixed(3)} - vPos.y));
  if (uCam.y > 95.0 && uMat != 3 && vPos.y > ${(LH / 2 - 0.02).toFixed(3)}) col *= mix(0.42, 1.0, smoothstep(0.05, 0.52, length(vPos.xz)));
  // Lumière qui fuit entre la boîte et le couvercle.
  if (uCam.y < 90.0 && uMat != 2) col += vec3(1.0, 0.62, 0.22) * uGlow * 0.75 * smoothstep(0.24, 0.0, ${(H / 2).toFixed(3)} - vPos.y);
  if (uCam.y > 95.0 && uMat != 3) col += vec3(1.0, 0.62, 0.22) * uGlow * 0.7 * smoothstep(0.02, -0.11, vPos.y);
  gl_FragColor = vec4(col, 1.0);
}`;

// Matrices en colonnes, comme WebGL les attend.
type M4 = number[];
const mul = (a: M4, b: M4): M4 => Array.from({ length: 16 }, (_, k) => { const [c, r] = [k >> 2, k & 3]; return a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; });
const move = (x: number, y: number, z: number): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const stretch = (x: number, y: number, z: number): M4 => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const turnX = (a: number): M4 => { const [c, s] = [Math.cos(a), Math.sin(a)]; return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const turnY = (a: number): M4 => { const [c, s] = [Math.cos(a), Math.sin(a)]; return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const turnZ = (a: number): M4 => { const [c, s] = [Math.cos(a), Math.sin(a)]; return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };

function build() {
  const m = new Mesh();
  const parts: Record<string, [number, number]> = {};
  const part = (name: string, fill: () => void) => { const from = m.i.length; fill(); parts[name] = [from, m.i.length - from]; };
  const e = 0.011;
  part("box", () => m.box(0.5, H / 2, 0.5, 0.018));
  part("boxRibbon", () => { m.box(R / 2, H / 2 - 0.003, 0.5 + e, 0.01, 6); m.box(0.5 + e, H / 2 - 0.003, R / 2, 0.01, 6); });
  part("hole", () => m.grid(1, 1, (a, b) => [[(a - 0.5) * 0.97, H / 2 + 0.001, (0.5 - b) * 0.97], [0, 1, 0], a, b]));
  part("lid", () => m.box(LW / 2, LH / 2, LW / 2, 0.024));
  part("lidRibbon", () => { m.box(R / 2, LH / 2 + e, LW / 2 + e, 0.02, 8); m.box(LW / 2 + e, LH / 2 + e, R / 2, 0.02, 8); });
  part("knot", () => m.box(0.115, 0.1, 0.125, 0.085, 12));
  part("bow", () => {
    const loop = (L: number, h: number, tilt: number, w: number, yaw: number) => {
      const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
      m.ribbon((t) => {
        const k = Math.sin(Math.PI * t);
        const x = L * Math.pow(k, 0.85);
        const y = h * Math.sin(2 * Math.PI * t) * Math.pow(k, 0.5) + 0.02;
        return [x * c - y * s, x * s + y * c];
      }, (t) => w * (0.36 + 0.64 * Math.pow(Math.sin(Math.PI * t), 0.75)), yaw, 0.02, 34);
    };
    for (const yaw of [0, Math.PI]) loop(0.55, 0.17, 0.26, 0.31, yaw);
    for (const yaw of [Math.PI / 2, -Math.PI / 2]) loop(0.42, 0.145, 0.52, 0.26, yaw);
    for (const yaw of [0.72, Math.PI - 0.72, Math.PI + 0.72, -0.72])
      m.ribbon((t) => [0.62 * t, 0.012 + 0.055 * Math.abs(Math.sin(t * Math.PI * 1.7)) * (1 - 0.35 * t) - 0.075 * (1 - Math.min(1, t * 6))], (t) => 0.1 + 0.12 * t, yaw, 0.008, 22, 2);
  });
  return { v: new Float32Array(m.v), i: new Uint16Array(m.i), parts };
}

export class GiftRenderer {
  canvas = document.createElement("canvas");
  gl: WebGLRenderingContext;
  private parts: Record<string, [number, number]>;
  /** Sommets des paquets, et ceux du ruban libre recalculés à chaque image. */
  private fixed: [WebGLBuffer, WebGLBuffer];
  private loose: [WebGLBuffer, WebGLBuffer];
  private attribs: Array<[number, number, number]>;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private papers = new Map<string, { tex: WebGLTexture; aspect: number; ready: boolean }>();
  /** Papiers arrivés après coup : les paquets immobiles doivent se redessiner. */
  onPaper = new Set<() => void>();

  constructor() {
    const gl = this.canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw new Error("WebGL indisponible");
    this.gl = gl;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? "programme");
    gl.useProgram(prog);
    const { v, i, parts } = build();
    this.parts = parts;
    this.fixed = [gl.createBuffer()!, gl.createBuffer()!];
    this.loose = [gl.createBuffer()!, gl.createBuffer()!];
    this.attribs = ([["aPos", 3, 0], ["aNor", 3, 12], ["aUv", 2, 24]] as const).map(([name, size, offset]) => [gl.getAttribLocation(prog, name), size, offset]);
    this.attribs.forEach(([loc]) => gl.enableVertexAttribArray(loc));
    this.use(this.fixed);
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    for (const name of ["uModel", "uRoom", "uView", "uSoft", "uBow", "uShift", "uUntie", "uGlow", "uMat", "uTex", "uTile", "uCam", "uDeep", "uBody", "uSheen", "uShade"]) this.u[name] = gl.getUniformLocation(prog, name);
    gl.enable(gl.DEPTH_TEST);
    // Tous les motifs d'un coup : aucun paquet n'apparaît d'abord uni.
    PAPERS.forEach((p) => this.paper(p));
  }

  private use([vertices, indices]: [WebGLBuffer, WebGLBuffer]) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    this.attribs.forEach(([loc, size, offset]) => gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset));
  }

  private paper(p: GiftPaper) {
    const known = this.papers.get(p.id);
    if (known) return known;
    const gl = this.gl;
    const entry = { tex: gl.createTexture()!, aspect: 1, ready: false };
    this.papers.set(p.id, entry);
    const rgb = [1, 3, 5].map((k) => parseInt(p.base.slice(k, k + 2), 16));
    gl.bindTexture(gl.TEXTURE_2D, entry.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(rgb));
    const img = new Image();
    img.onload = () => {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 256;
      tile.getContext("2d")!.drawImage(img, 0, 0, 256, 256);
      entry.aspect = img.naturalHeight / img.naturalWidth || 1;
      gl.bindTexture(gl.TEXTURE_2D, entry.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, tile);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      entry.ready = true;
      this.onPaper.forEach((f) => f());
    };
    img.src = p.image.slice(5, -2); // url("…")
    return entry;
  }

  ready(p: GiftPaper) { return this.paper(p).ready; }

  /** Un paquet seul, dans sa propre zone. */
  draw(target: HTMLCanvasElement, p: GiftPaper, pose: GiftPose, view: GiftView) {
    this.begin(target);
    this.gift(p, pose, view, 0);
    this.copy(target);
  }

  /** Une scène entière : plusieurs paquets et un ruban, dans un canvas de w × h pixels CSS. */
  paint(target: HTMLCanvasElement, w: number, h: number, gifts: GiftSprite[], ribbon?: GiftRibbon | null) {
    const gl = this.gl;
    this.begin(target);
    const frame = (g: { x: number; y: number; size: number }): [GiftView, number] => [{ x: w / 2 / g.size, top: g.y / g.size, bottom: (h - g.y) / g.size }, (w / 2 - g.x) / g.size];
    gifts.forEach((g, i) => {
      if (g.size < 1) return;
      if (i) gl.clear(gl.DEPTH_BUFFER_BIT); // du fond vers l'avant
      this.gift(g.paper, g.pose, ...frame(g));
    });
    if (ribbon) this.ribbon(ribbon, ...frame(ribbon));
    this.copy(target);
  }

  /** Où tombe un point de la boîte (repère de la boîte), en largeurs de boîte autour du centre, y vers le bas. */
  static project(pose: GiftPose, [x, y, z]: V3): { x: number; y: number; z: number } {
    const m = mul(turnX(pose.rx), turnY(pose.ry));
    const at = (k: number) => m[k] * x + m[k + 4] * (y + pose.y) + m[k + 8] * z;
    const w = 1 - at(2) / CAMERA;
    return { x: at(0) / w, y: -at(1) / w, z: at(2) };
  }

  private begin(target: HTMLCanvasElement) {
    const gl = this.gl;
    const { width: w, height: h } = target;
    if (this.canvas.width < w) this.canvas.width = w;
    if (this.canvas.height < h) this.canvas.height = h;
    gl.viewport(0, 0, w, h);
    // Seule la zone utile est effacée : le canvas partagé garde la taille du plus grand.
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  private copy(target: HTMLCanvasElement) {
    const { width: w, height: h } = target;
    const ctx = target.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
  }

  private frame(view: GiftView, shift: number) {
    this.gl.uniform3f(this.u.uView, view.x, (view.top - view.bottom) / 2, (view.top + view.bottom) / 2);
    this.gl.uniform1f(this.u.uShift, shift);
  }

  private ribbon(r: GiftRibbon, view: GiftView, shift: number) {
    const gl = this.gl;
    const n = r.points.length - 1;
    const pts = r.points.map((p) => { const w = 1 - p.z / CAMERA; return [((p.x - r.x) / r.size) * w, (-(p.y - r.y) / r.size) * w, p.z] as V3; });
    const m = new Mesh();
    m.grid(n, 4, (a, b) => {
      const k = Math.round(a * n);
      const [p, q] = [pts[Math.max(0, k - 1)], pts[Math.min(n, k + 1)]];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [tx, ty] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      const [c, s] = [Math.cos(r.points[k].roll), Math.sin(r.points[k].roll)];
      const side: V3 = [-ty * c, tx * c, s];
      const bulge = (b * 2 - 1) * 0.45;
      const front: V3 = [ty * s, -tx * s, c];
      const o = (b - 0.5) * r.width * Math.min(1, 0.6 + k * 0.14);
      return [pts[k].map((v, d) => v + side[d] * o) as V3, front.map((v, d) => v + side[d] * bulge) as V3, 2 + a * 0.79, b]; // sous 0.8 : pas d'encoche
    });
    this.use(this.loose);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(m.i), gl.DYNAMIC_DRAW);
    this.frame(view, shift);
    const still = move(0, 0, 0);
    gl.uniformMatrix4fv(this.u.uRoom, false, still);
    gl.uniformMatrix4fv(this.u.uModel, false, still);
    gl.uniform1i(this.u.uMat, 4);
    gl.uniform3f(this.u.uCam, 0, 92, 0);
    gl.uniform2f(this.u.uSoft, 0, 0);
    gl.uniform1f(this.u.uBow, 1);
    gl.uniform1f(this.u.uUntie, 0);
    gl.uniform1f(this.u.uGlow, 0);
    gl.drawElements(gl.TRIANGLES, m.i.length, gl.UNSIGNED_SHORT, 0);
    this.use(this.fixed);
  }

  /** Velours du ruban, et ombre du papier. Vaut aussi pour le ruban libre, dessiné après son paquet. */
  private velvet(p: GiftPaper) {
    const c = p.ribbon && [1, 3, 5].map((k) => parseInt(p.ribbon!.slice(k, k + 2), 16) / 255);
    const set = (name: string, v: number[]) => this.gl.uniform3f(this.u[name], v[0], v[1], v[2]);
    set("uDeep", c ? c.map((v) => v * 0.36) : [0.3, 0.012, 0.055]);
    set("uBody", c || [0.8, 0.055, 0.145]);
    set("uSheen", c ? c.map((v) => v + (1 - v) * 0.45) : [1, 0.46, 0.5]);
    set("uShade", p.mood === "fete" ? [0.5, 0.47, 0.62] : [0.62, 0.4, 0.46]);
  }

  private gift(p: GiftPaper, pose: GiftPose, view: GiftView, shift: number) {
    const gl = this.gl;
    const { tex, aspect } = this.paper(p);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(this.u.uTile, p.scale, p.scale * aspect);
    this.velvet(p);
    this.frame(view, shift);
    gl.uniform1f(this.u.uGlow, pose.glow ?? 0);

    const wide = 1 + pose.squash * 0.5;
    const spin = mul(turnX(pose.rx), turnY(pose.ry));
    // L'écrasement part du sol, sinon la boîte s'enfonce.
    const base = mul(move(0, pose.y - (H / 2) * pose.squash, 0), stretch(wide, 1 - pose.squash, wide));
    gl.uniformMatrix4fv(this.u.uRoom, false, spin);
    const draw = (name: string, model: M4, mat: number, cam: V3, soft = false) => {
      const [from, count] = this.parts[name];
      gl.uniformMatrix4fv(this.u.uModel, false, model);
      gl.uniform1i(this.u.uMat, mat);
      gl.uniform3f(this.u.uCam, ...cam);
      gl.uniform2f(this.u.uSoft, soft ? pose.twist : 0, soft ? pose.flex : 0);
      gl.uniform1f(this.u.uBow, soft ? pose.bow : 1);
      gl.uniform1f(this.u.uUntie, soft && mat === 3 ? pose.untie ?? 0 : 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2);
    };
    // Position de l'œil dans le repère de la boîte.
    const cam: V3 = [spin[2] * CAMERA, spin[6] * CAMERA - pose.y, spin[10] * CAMERA];
    draw("box", base, 0, cam);
    draw("boxRibbon", base, 1, cam);
    if (pose.lid > 0.001 || pose.lidY > 0.02) draw("hole", base, 2, cam);

    if (pose.lidOff) return;
    // En s'envolant, le couvercle quitte la lumière.
    if (pose.lidX) gl.uniform1f(this.u.uGlow, (pose.glow ?? 0) * Math.max(0, 0.5 - pose.lidX * 2));
    const k = pose.lid;
    const lift = LID_Y + pose.lidY + 1.02 * k + 0.25 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
    const lid = [move(0.34 * k + (pose.lidX ?? 0), lift, -0.55 * k), turnZ(-0.42 * k + pose.lidTilt), turnX(0.31 * k + (pose.lidTurn ?? 0))].reduce(mul, base);
    const above: V3 = [0, 99, 0];
    draw("lid", lid, 0, above);
    draw("lidRibbon", lid, 1, above);
    const top = mul(lid, move(0, LH / 2 + 0.075, 0));
    if (pose.bow < 0.002) return;
    draw("bow", top, 3, above, true);
    draw("knot", mul(top, move(0, 0.045, 0)), 1, above, true);
  }
}

let shared: GiftRenderer | null | undefined;
/** Renvoie null si l'appareil n'a pas WebGL. */
export function giftRenderer(): GiftRenderer | null {
  if (shared && shared.gl.isContextLost()) shared = undefined;
  if (shared === undefined) {
    try { shared = new GiftRenderer(); } catch (e) { console.warn("Paquet 3D", e); shared = null; }
  }
  return shared;
}
