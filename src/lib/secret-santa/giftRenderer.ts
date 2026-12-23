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
}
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
uniform mat4 uModel, uRoom; uniform vec3 uView; uniform vec2 uSoft; uniform float uBow;
varying vec3 vNor, vPos, vEye; varying vec2 vUv;
void main() {
  vec3 p = aPos; vec3 n = aNor;
  float r = length(p.xz);
  p *= uBow;
  float a = uSoft.x * r; float c = cos(a), s = sin(a);
  p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
  p.y += uSoft.y * r * r;
  vec4 m = uModel * vec4(p, 1.0);
  vec4 q = uRoom * m;
  vNor = mat3(uRoom[0].xyz, uRoom[1].xyz, uRoom[2].xyz) * (mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * n);
  vPos = p; vEye = q.xyz; vUv = aUv;
  float w = 1.0 - q.z / ${CAMERA.toFixed(1)};
  gl_Position = vec4(q.x / uView.x, (q.y - uView.y * w) / uView.z, -q.z * 0.3, w);
}`;

const FRAG = `
precision highp float;
varying vec3 vNor, vPos, vEye; varying vec2 vUv;
uniform int uMat; uniform sampler2D uTex; uniform vec2 uTile; uniform vec3 uCam;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 N = normalize(vNor); if (!gl_FrontFacing && uMat == 3) N = -N;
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
    col = mix(vec3(0.17, 0.01, 0.04), vec3(0.64, 0.06, 0.14), smoothstep(-0.1, 1.05, depth)) * side;
  } else if (uMat == 3 || uMat == 1) {
    // Velours : ombre douce, reflet rasant, grain, et une couture le long des bords.
    float wrap = clamp(nd * 0.62 + 0.38, 0.0, 1.0);
    vec3 deep = vec3(0.30, 0.012, 0.055), body = vec3(0.80, 0.055, 0.145), sheen = vec3(1.0, 0.46, 0.50);
    col = mix(deep, body, smoothstep(0.0, 0.85, wrap));
    col += sheen * (pow(1.0 - nv, 3.0) * 0.30 * wrap + pow(max(nd, 0.0), 6.0) * 0.13);
    col *= 0.965 + 0.07 * hash(floor(vPos.xz * 420.0) + floor(vPos.y * 420.0));
    if (uMat == 3) {
      bool tail = vUv.x > 1.5; float s = tail ? vUv.x - 2.0 : vUv.x; float e = abs(vUv.y - 0.5);
      if (tail && s > 0.80 + 0.40 * e) discard;
      float line = smoothstep(0.022, 0.008, abs(e - 0.425)) * step(0.35, fract(s * (tail ? 15.0 : 26.0)));
      col = mix(col, col * 1.35 + 0.05, line * 0.7);
      // Creux près du cœur du nœud.
      col *= mix(0.45, 1.0, smoothstep(0.05, 0.26, length(vPos.xz)));
    }
  } else {
    vec3 paper = texture2D(uTex, vUv / uTile + 0.5).rgb;
    float lit = 0.70 + 0.40 * nd;
    col = mix(paper * vec3(0.62, 0.40, 0.46), paper, clamp(lit, 0.0, 1.0));
    col *= clamp(lit + 0.24, 0.45, 1.06);
    vec3 h = normalize(L + V);
    col += pow(max(dot(N, h), 0.0), 28.0) * 0.16;
  }
  // Ombres portées simples : couvercle sur la boîte, nœud sur le couvercle.
  if (uCam.y < 90.0 && uMat != 2) col *= mix(0.55, 1.0, smoothstep(0.0, 0.16, ${(H / 2 - 0.05).toFixed(3)} - vPos.y));
  if (uCam.y > 95.0 && uMat != 3 && vPos.y > ${(LH / 2 - 0.02).toFixed(3)}) col *= mix(0.42, 1.0, smoothstep(0.05, 0.52, length(vPos.xz)));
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

class GiftRenderer {
  canvas = document.createElement("canvas");
  gl: WebGLRenderingContext;
  private parts: Record<string, [number, number]>;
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
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    ([["aPos", 3, 0], ["aNor", 3, 12], ["aUv", 2, 24]] as const).forEach(([name, size, offset]) => {
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset);
    });
    for (const name of ["uModel", "uRoom", "uView", "uSoft", "uBow", "uMat", "uTex", "uTile", "uCam"]) this.u[name] = gl.getUniformLocation(prog, name);
    gl.enable(gl.DEPTH_TEST);
    // Tous les motifs d'un coup : aucun paquet n'apparaît d'abord uni.
    PAPERS.forEach((p) => this.paper(p));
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

  draw(target: HTMLCanvasElement, p: GiftPaper, pose: GiftPose, view: GiftView) {
    const gl = this.gl;
    const { width: w, height: h } = target;
    if (this.canvas.width < w) this.canvas.width = w;
    if (this.canvas.height < h) this.canvas.height = h;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { tex, aspect } = this.paper(p);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(this.u.uTile, p.scale, p.scale * aspect);
    gl.uniform3f(this.u.uView, view.x, (view.top - view.bottom) / 2, (view.top + view.bottom) / 2);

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
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, from * 2);
    };
    // Position de l'œil dans le repère de la boîte.
    const cam: V3 = [spin[2] * CAMERA, spin[6] * CAMERA - pose.y, spin[10] * CAMERA];
    draw("box", base, 0, cam);
    draw("boxRibbon", base, 1, cam);
    if (pose.lid > 0.001 || pose.lidY > 0.02) draw("hole", base, 2, cam);

    const k = pose.lid;
    const lift = LID_Y + pose.lidY + 1.02 * k + 0.25 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
    const lid = [move(0.34 * k, lift, -0.55 * k), turnZ(-0.42 * k + pose.lidTilt), turnX(0.31 * k)].reduce(mul, base);
    const above: V3 = [0, 99, 0];
    draw("lid", lid, 0, above);
    draw("lidRibbon", lid, 1, above);
    const top = mul(lid, move(0, LH / 2 + 0.075, 0));
    draw("bow", top, 3, above, true);
    draw("knot", mul(top, move(0, 0.045, 0)), 1, above, true);

    const ctx = target.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, w, h);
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
