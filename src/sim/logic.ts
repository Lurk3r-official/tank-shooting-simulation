import { TANKS, PROJECTILES, ERAZ, type TankDef, type Proj } from "./tankData";

export const DH = { value: 0 };

export function simFlight(p: Proj, th: number) {
  let x = 0, y = 0;
  let vx = p.v * Math.cos(th), vy = p.v * Math.sin(th);
  let t = 0;
  const dt = 0.02;
  while (t < 150) {
    const v = Math.hypot(vx, vy);
    const a = (p.kd ?? 0) * v;
    vx -= a * vx * dt;
    vy -= (a * vy + 9.81) * dt;
    x += vx * dt;
    y += vy * dt;
    t += dt;
    if (y < DH.value && vy < 0 && t > dt) break;
  }
  return { x, v: Math.hypot(vx, vy), t, al: Math.atan2(-vy, vx) };
}

export function ball(p: Proj, rangeKm: number) {
  const R = p.g ? rangeKm * 1000 : 0;
  if (!p.g || R < 50) return { v: p.v, t: R / p.v, al: 0.03, th: 0 };
  let lo = 0, hi = 0.75, s;
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2;
    s = simFlight(p, m);
    if (s.x < R) lo = m; else hi = m;
  }
  s = simFlight(p, (lo + hi) / 2);
  return { ...s, th: (lo + hi) / 2 };
}

export interface EvalCtx {
  tank: TankDef;
  proj: Proj;
  rangeKm: number;
  angleDeg: number;
  zoneIdx: number;
  camera: number;
  eraOn: boolean;
  atgmPen: number;
}

export interface EvalResult {
  e: {
    t: TankDef; p: Proj; i: number;
    b: { v: number; t: number; al: number; th: number };
    R: number; ob: number; ea: boolean; pen: number; A: number;
    rico: boolean; sev: 0 | 1 | 2; d: number;
  };
}

export function evaluate(ctx: EvalCtx): EvalResult["e"] {
  const { tank: t, proj: p, zoneIdx: i, eraOn, atgmPen } = ctx;
  const R = p.g ? ctx.rangeKm * 1000 : 0;
  const b = ball(p, ctx.rangeKm);
  const o = (ctx.angleDeg * Math.PI) / 180;
  const al = ctx.camera === 0 ? 0 : p.g ? b.al : 0.03;
  const ob = Math.acos(Math.cos(o) * Math.cos(al));
  const ea = eraOn && ERAZ.includes(i);
  const vr = b.v / p.v;

  let pen =
    p.ty === "ke" ? (p.pn ?? 0) * Math.pow(vr, 1.5) :
    p.ty === "ap" ? (p.pn ?? 0) * Math.pow(vr, 1.3) :
    p.ty === "hc" ? (p.sl ? atgmPen : p.pn ?? 0) :
    9999;
  let A = 0, rico = false, sev: 0 | 1 | 2 = 2, d = 1;

  if (p.ty !== "mx") {
    A = ((p.ty === "hc" ? t.h : t.k)[i] ?? (i === 8 ? 45 : 35)) / Math.cos(ob);
    if (ea) {
      if (p.ty === "hc") pen *= p.tan ? 0.7 : 0.3;
      else A *= 1.2;
    }
    rico = ob >= (p.ty === "ke" ? 1.22 : p.ty === "ap" ? 1.26 : 1.36);
    sev = rico || pen < A ? 0 : (t.am.includes(i) || ((p.he ?? 0) > 1 && pen / A >= 3)) ? 2 : 1;
    d = rico ? 0 : Math.min(1, pen / A);
  }
  return { t, p, i, b, R, ob, ea, pen, A, rico, sev, d };
}

export interface CrewPos { n: string; u: number; y: number; }

export function crewPositions(t: TankDef): CrewPos[] {
  const x = t.x, l = t.l, w = t.tw, c = t.cap;
  const a: [string, number, number][] = [
    ["Komutan", c ? 1.5 : x + l * 0.6, c ? -0.5 : -w * 0.25],
    ["Nişancı", c ? 1.5 : x + l * 0.35, c ? 0.5 : -w * 0.22],
  ];
  if (t.cr >= 4) a.push(["Yükleyici", x + l * 0.6, w * 0.25]);
  if (t.cr >= 6) a.push(["Yükleyici 2", x + l * 0.45, w * 0.2], ["Telsizci", 1.3, 0.7]);
  a.push(["Sürücü", c ? 1.9 : 1, t.ef ? 0.8 : 0]);
  return a.map((q) => ({ n: q[0], u: q[1], y: q[2] }));
}

export function crewHitResult(e: ReturnType<typeof evaluate>, tgU: number, tgY: number): number[] {
  const c = crewPositions(e.t);
  if (e.i >= 8) return c.map(() => 0);
  const big = e.p.ty === "mx" || (e.p.ty === "ap" && (e.p.he ?? 0) > 5);
  const am = e.sev === 2 && e.t.am.includes(e.i) ? (e.t.vent ? 1 : 2) : 0;
  return c.map((q) => {
    const d = Math.hypot(q.u - tgU, q.y - tgY);
    const r = e.sev === 2 ? (big ? 9 : 4.5) : e.sev === 1 ? 2.3 : 0;
    return am === 2 || (big && e.sev === 2) || d < r * 0.5 ? 2 : (d < r || (am === 1 && c.indexOf(q) < c.length - 1)) ? 1 : 0;
  });
}

export function applyDamage(e: ReturnType<typeof evaluate>, st: number[], HP: number[], CS: number[]) {
  const w = W8_LOCAL[e.i];
  const a = e.rico ? 0 : e.i >= 8 && e.sev > 0 ? 100 : e.sev === 0 ? 6 : e.sev === 1 ? 55 : 100;
  const k = e.p.ty === "mx" || (e.p.he ?? 0) > 5 ? 1.5 : 1;
  const newHP = HP.map((h, s) => Math.max(0, h - a * w[s] * k));
  if (e.sev === 2 && e.t.am.includes(e.i)) newHP[5] = 0;
  const newCS = st.map((v, j) => Math.max(CS[j] || 0, v));
  const crewDmg = st.reduce((s, v) => s + (v === 2 ? 100 : v === 1 ? 40 : 0), 0) / st.length;
  newHP[4] = Math.max(0, newHP[4] - crewDmg);
  return { HP: newHP, CS: newCS };
}

const W8_LOCAL = [
  [0.7, 0.3, 0, 0, 0, 0.1], [0.3, 0.5, 0, 0, 0, 0.2], [0.1, 0.1, 0.3, 0.4, 0, 0.1],
  [0, 0, 0.9, 0.3, 0, 0.3], [0.1, 0.4, 0, 0, 0, 0.9], [0, 0, 0.3, 0.9, 0, 0.2],
  [0.2, 0.3, 0, 0.1, 0, 0.3], [0.2, 0.9, 0, 0, 0, 0.3],
  [1, 0, 0, 0, 0, 0], [0, 0, 1, 0.15, 0, 0],
];

export function tankStatusText(HP: number[], crewStates: number[], crewCount: number): string {
  const alive = crewStates.filter((s) => s < 2).length;
  const fk = HP[0] < 25 || HP[1] < 25 || alive < 2;
  const mb = HP[2] < 25 || HP[3] < 25 || crewStates[crewCount - 1] === 2;
  if (HP[4] <= 15 || (fk && mb)) return "Etkisiz (tam kayıp)";
  if (fk) return "Ateş gücü kaybı";
  if (mb) return "Hareket kaybı";
  if (HP.some((h) => h < 70)) return "Hasarlı, savaşa devam ediyor";
  return "Sağlam";
}

export { TANKS, PROJECTILES };
