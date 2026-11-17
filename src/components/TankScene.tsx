import { useEffect, useMemo, useRef, useState } from "react";
import { TANKS, PROJECTILES, ZN, TZ, FX, SN, type Det, type TankDef, type Proj } from "../sim/tankData";
import { evaluate, crewPositions, crewHitResult, applyDamage, tankStatusText, ball, simFlight } from "../sim/logic";
import { supabase } from "../lib/supabase";
import { sfx } from "../lib/audio";

export interface UnifiedShotEvent {
  ammoLabel: string;
  targetTank: string;
  impactSpeed: number;
  impactAngleDeg: number;
  effectiveArmorMm: number;
  penetration: number;
  result: string;
  eraTriggered: boolean;
  apsIntercept: boolean;
  cookOff: boolean;
  crewStatus: { role: string; state: string }[];
  moduleDamage: string[];
  distanceM: number;
}

interface Props {
  onShot?: (e: UnifiedShotEvent) => void;
}

type Camera = 0 | 1 | 2 | 3;

interface Anim {
  t0: number; d: number;
  f: (q: number) => void;
  e?: () => void;
}

const NS = "http://www.w3.org/2000/svg";

function classOf(det: Det): string {
  const base = det[0] === "g" ? "g" : det[0] === "o" ? "o" : det[7];
  return det[0] === "g" ? (det[7] ?? "g") : base;
}

export default function TankScene({ onShot }: Props) {
  const [tankIdx, setTankIdx] = useState(1);
  const [projIdx, setProjIdx] = useState(5);
  const [camera, setCamera] = useState<Camera>(1);
  const [era, setEra] = useState(true);
  const [aps, setAps] = useState(true);
  const [angle, setAngle] = useState(0);
  const [rangeKm, setRangeKm] = useState(2);
  const [atgmPen, setAtgmPen] = useState(700);
  const [wind, setWind] = useState(0);
  const [fog, setFog] = useState(0);
  const [dh, setDh] = useState(0);
  const [burst, setBurst] = useState(1);

  const [HP, setHP] = useState<number[]>([100, 100, 100, 100, 100, 100]);
  const [CS, setCS] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState("Sağlam");
  const [resultCard, setResultCard] = useState<{ ok: boolean; title: string; txt: string; crew: string } | null>(null);
  const [meters, setMeters] = useState({ v: 0, mj: "0", pen: "—", armor: "—" });
  const [flightInfo, setFlightInfo] = useState("");

  const svgRef = useRef<SVGSVGElement>(null);
  const targetRef = useRef<{ X: number; Y: number; i: number; u: number; y: number }>({ X: 190, Y: 100, i: 2, u: 3, y: 0 });
  const VWRef = useRef({ s: 26, ox: 0, cy: 105, cx: 190, gy: 170 });
  const animsRef = useRef<Anim[]>([]);
  const rafRef = useRef(0);
  const DHRef = useRef(0);

  const tank = TANKS[tankIdx];
  const proj = PROJECTILES[projIdx];
  const crew = useMemo(() => crewPositions(tank), [tank]);

  useEffect(() => {
    setCS(crew.map(() => 0));
    setHP([100, 100, 100, 100, 100, 100]);
    setStatusText("Sağlam");
  }, [tank]);

  // --- animation engine ---
  const anim = (d: number, f: (q: number) => void, e?: () => void) => {
    animsRef.current.push({ t0: performance.now(), d, f, e });
    if (!rafRef.current) {
      const tick = (t: number) => {
        const list = animsRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const a = list[i];
          const q = Math.max(0, Math.min((t - a.t0) / a.d, 1));
          a.f(q);
          if (q >= 1) { list.splice(i, 1); a.e?.(); }
        }
        rafRef.current = list.length ? requestAnimationFrame(tick) : 0;
      };
      rafRef.current = requestAnimationFrame(tick);
    }
  };

  // --- projection helpers ---
  const computeView = (t: TankDef, v: Camera) => {
    const s = v < 2 ? 26 : 46;
    const u0 = Math.min(0, t.x - t.g);
    const u1 = Math.max(t.L, t.x + t.l, t.ext ?? 0);
    const ox = (380 - (u1 - u0) * s) / 2 - u0 * s;
    return { s, ox, cy: 105, cx: 190, gy: v === 1 ? 170 : 195 };
  };

  const proj2 = (u: number, y: number, z: number, v: Camera, s: number, ox: number, cy: number, cx: number, gy: number): [number, number] => {
    if (v < 2) return v === 1 ? [ox + u * s, gy - z * s] : [ox + u * s, cy + y * s];
    return [cx + y * s, gy - z * s];
  };

  const renderScene = () => {
    const t = tank;
    const v = camera;
    const { s, ox, cy, cx, gy } = computeView(t, v);
    VWRef.current = { s, ox, cy, cx, gy };
    const H = t.H, W2 = t.W / 2, tw = t.tw / 2, th = t.th;
    const x = t.x, l = t.l, gd = t.gd;
    const hw = W2 - 0.6;
    const gz = H + th * 0.5;
    const nf = t.nf ?? 1, fl = t.fl ?? 0, s0 = t.s0 ?? 0.9, s1 = t.s1 ?? 0.5;

    const m = (u: number, y: number, z: number) => proj2(u, y, z, v, s, ox, cy, cx, gy);
    const bx = (a: number, b: number, c: number, d: number, e: number, f: number, k: string, r?: number) => {
      const p = m(a, c, e), q = m(b, d, f);
      return `<rect class="${k}" x="${Math.min(p[0], q[0]).toFixed(1)}" y="${Math.min(p[1], q[1]).toFixed(1)}" width="${Math.abs(q[0] - p[0]).toFixed(1)}" height="${Math.abs(q[1] - p[1]).toFixed(1)}"${r ? ` rx="${r}"` : ""}/>`;
    };
    const pl = (a: [number, number, number][], k: string, id?: string) =>
      `<polygon ${id ? `id="${id}"` : ""} class="${k}" points="${a.map((q) => m(q[0], q[1], q[2]).map((x2) => x2.toFixed(1)).join(",")).join(" ")}"/>`;
    const ci = (a: number, b: number, c: number, r: number, k: string) => {
      const p = m(a, b, c);
      return `<circle class="${k}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${(r * s).toFixed(1)}"/>`;
    };
    const dl = (arr: Det[] | undefined, pv: number) => {
      let o = "";
      (arr ?? []).forEach((q) => {
        const k = q[0], a0 = q[1], a1 = q[2], b0 = q[3], b1 = q[4], c0 = q[5], c1 = q[6], cl = q[7], mr = q[8], n = q[9] ?? 1, ax = q[10];
        const uc = (a0 + a1) / 2;
        if (v === 2 && uc >= pv) return;
        if (v === 3 && uc < pv) return;
        const it = (y0: number, y1: number) => {
          if (k === "g") {
            for (let i = 0; i < n; i++) {
              const f0 = i / n, f1 = f0 + 0.5 / n;
              let A0 = a0, A1 = a1, B0 = y0, B1 = y1, C0 = c0, C1 = c1;
              if (ax === "u") { A0 = a0 + (a1 - a0) * f0; A1 = a0 + (a1 - a0) * f1; }
              else if (ax === "y") { B0 = y0 + (y1 - y0) * f0; B1 = y0 + (y1 - y0) * f1; }
              else { C0 = c0 + (c1 - c0) * f0; C1 = c0 + (c1 - c0) * f1; }
              o += bx(A0, A1, B0, B1, C0, C1, cl);
            }
          } else if (k === "o" && v === 0) {
            o += ci((a0 + a1) / 2, (y0 + y1) / 2, 0, Math.min(a1 - a0, y1 - y0) / 2, cl);
          } else {
            o += bx(a0, a1, y0, y1, c0, c1, cl, 1);
          }
        };
        it(b0, b1);
        if (mr) it(-b1, -b0);
      });
      return o;
    };

    let h = "", g = "";
    if (v === 0) {
      h = bx(0, t.L, -W2, -hw, 0, 0, "c tkb", 3) + bx(0, t.L, hw, W2, 0, 0, "c tkb", 3)
        + pl([[0, -hw * nf, 0], [fl, -hw, 0], [t.L, -hw, 0], [t.L, hw, 0], [fl, hw, 0], [0, hw * nf, 0]], "a", "hp");
      if (t.sk) h += bx(s0, t.L - s1, -W2, -hw - 0.05, 0, 0, "b") + bx(s0, t.L - s1, hw + 0.05, W2, 0, 0, "b");
      h += dl(t.hd, t.L / 2);
      g = bx(x - t.g, x, -gd / 2, gd / 2, 0, 0, "c gb") + bx(x - t.g * 0.78, x - t.g * 0.12, -gd * 0.65, gd * 0.65, 0, 0, "b gb")
        + bx(x - t.g * 0.42, x - t.g * 0.3, -gd * 0.85, gd * 0.85, 0, 0, "b gb")
        + pl((t.tp ?? [[0, 0.4], [t.l, 0.4], [t.l, 1], [0, 1]]).map((q) => [x + q[0], -q[1], 0] as [number, number, number])
          .concat((t.tp ?? []).slice().reverse().map((q) => [x + q[0], q[1], 0] as [number, number, number])), "b", "tp")
        + dl(t.td, x + l / 2)
        + ci(x + l * 0.5, 0, 0, Math.min(tw, l / 2) * 0.75, "r");
      if (aps) g += bx(x + 0.8, x + 1.4, -tw - 0.4, -tw, 0, 0, "g") + bx(x + 0.8, x + 1.4, tw, tw + 0.4, 0, 0, "g");
    } else if (v === 1) {
      h = bx(0, t.L, 0, 0, 0, 0.85, "c tkb", 8)
        + pl((t.hp ?? [[0, 0.7], [1.2, H], [t.L - 0.1, H], [t.L, H - 0.35], [t.L, 0.7]]).map((q) => [q[0], 0, q[1]] as [number, number, number]), "a", "hp");
      for (let i = 0; i < t.w; i++) h += ci(0.8 + (i * (t.L - 1.6)) / (t.w - 1), 0, 0.42, t.wr ?? 0.4, "d");
      if (t.sk) h += bx(s0, t.L - s1, 0, 0, 0.35, 1.25, "b");
      h += dl(t.hd, t.L / 2);
      g = bx(x - t.g, x, 0, 0, gz, gz + gd * 1.3, "c gb") + bx(x - t.g * 0.78, x - t.g * 0.12, 0, 0, gz - 0.03, gz + gd * 1.3 + 0.03, "b gb")
        + bx(x - t.g * 0.42, x - t.g * 0.3, 0, 0, gz - 0.06, gz + gd * 1.3 + 0.06, "b gb")
        + pl((t.sp ?? [[0, 0.5], [t.l, 0.5]]).map((q) => [x + q[0], 0, H + q[1]] as [number, number, number])
          .concat([[x + l, 0, H], [x, 0, H]]), "b", "tp")
        + dl(t.td, x + l / 2);
      if (aps) g += bx(x + 0.8, x + 1.4, 0, 0, H + th, H + th + 0.35, "g");
    } else {
      const fr = v === 2;
      h = bx(0, 0, -W2, -hw, 0, 0.85, "c tkb", 3) + bx(0, 0, hw, W2, 0, 0.85, "c tkb", 3)
        + pl([[0, -hw, 0.6], [0, -hw, H], [0, hw, H], [0, hw, 0.6]], "a", "hp");
      if (t.sk) h += bx(0, 0, -W2, -W2 + 0.12, 0.4, 1.3, "b") + bx(0, 0, W2 - 0.12, W2, 0.4, 1.3, "b");
      h += dl(t.hd, t.L / 2);
      const bw2 = (t.tp ?? [[0, 1]])[(t.tp?.length ?? 1) - 1][1];
      g = fr
        ? pl([[0, -tw, H], [0, -tw * 0.9, H + th], [0, tw * 0.9, H + th], [0, tw, H]], "b", "tp")
        : pl([[0, -bw2, H], [0, -bw2, H + th * 0.85], [0, bw2, H + th * 0.85], [0, bw2, H]], "b", "tp");
      h += dl(t.hd, t.L / 2);
      g += dl(t.td, x + l / 2);
      if (fr) g += ci(0, 0, gz + gd * 0.65, gd * 0.75, "c gb") + ci(0, 0, gz + gd * 0.65, gd * 0.4, "d");
      if (aps) g += bx(0, 0, -tw * 0.9 - 0.3, -tw * 0.9 + 0.3, H + th, H + th + 0.35, "g")
        + bx(0, 0, tw * 0.9 - 0.3, tw * 0.9 + 0.3, H + th, H + th + 0.35, "g");
    }

    const hg = document.getElementById("hg");
    const tgp = document.getElementById("tgp");
    if (hg) hg.innerHTML = h;
    if (tgp) tgp.innerHTML = g;
    const gl = document.getElementById("gl");
    if (gl) { gl.setAttribute("y1", String(gy)); gl.setAttribute("y2", String(gy)); gl.style.opacity = v ? "1" : "0"; }
    document.getElementById("sc")?.classList.toggle("era", era);

    const pv = m(x + l * 0.5, 0, H + th * 0.5);
    PXRef.current = pv[0]; PYRef.current = pv[1];
    drawCrewDots();
    updateMeters();
  };

  const PXRef = useRef(0);
  const PYRef = useRef(0);

  const drawCrewDots = () => {
    const cdg = document.getElementById("cdg");
    if (!cdg) return;
    if (camera !== 0) { cdg.innerHTML = ""; return; }
    const t = tank;
    const { s, ox, cy } = VWRef.current;
    let h = "";
    crew.forEach((q, i) => {
      const px = ox + q.u * s, py = cy + q.y * s;
      h += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="${["#639922", "#EF9F27", "#E24B4A"][CS[i] ?? 0]}" stroke="#27500A" stroke-width=".5"/>`;
    });
    void t;
    cdg.innerHTML = h;
  };

  const zn = (u: number, y: number, z: number): number => {
    const t = tank, v = camera;
    const H = t.H, x = t.x, l = t.l, tw = t.tw / 2, gz = H + t.th * 0.5 + t.gd * 0.65;
    const tol = Math.max(t.gd * 0.6, 0.3), W2 = t.W / 2, rr = Math.min(tw, l / 2) * 0.75;
    if (v === 0) {
      if (u < x && u >= x - t.g && Math.abs(y) <= tol) return 8;
      if (z > H + 0.02) return Math.abs(Math.hypot(u - (x + l * 0.5), y) - rr) < 0.2 ? 7 : 6;
      if (Math.abs(y) > W2 - 0.6) return 9;
      return u < t.L * 0.25 ? 2 : u > t.L * 0.62 ? 5 : 3;
    }
    if (v === 1) {
      if (u < x && u >= x - t.g && Math.abs(z - gz) <= tol) return 8;
      if (z > H + 0.02 && u >= x - 0.1 && u <= x + l + 0.1) return z < H + 0.3 ? 7 : u < x + l * 0.7 ? 1 : 4;
      if (z < 0.85) return 9;
      return u < t.L * 0.1 ? 2 : u > t.L * 0.9 ? 5 : 3;
    }
    const f = v === 2;
    if (f && Math.hypot(y, z - gz) < tol) return 8;
    if (z > H + 0.02 && Math.abs(y) <= tw + 0.1) return z < H + 0.3 ? 7 : f ? (Math.abs(y) < (t.tp?.[0]?.[1] ?? 0.4) && Math.abs(z - gz) < 0.4 ? 0 : 1) : 4;
    if (z < 0.85 && Math.abs(y) > W2 - 0.6) return 9;
    return f ? 2 : 5;
  };

  const setT = (X: number, Y: number) => {
    const t = tank, { s, ox, cy, cx, gy } = VWRef.current;
    const H = t.H;
    let u: number, y: number, z: number;
    if (camera === 0) {
      u = (X - ox) / s; y = (Y - cy) / s;
      z = u >= t.x && u <= t.x + t.l && Math.abs(y) <= t.tw / 2 ? H + t.th : H;
    } else if (camera === 1) {
      u = (X - ox) / s; z = (gy - Y) / s; y = t.W / 2;
    } else {
      y = (X - cx) / s; z = (gy - Y) / s; u = 0;
    }
    const i = zn(u, y, z);
    targetRef.current = { X, Y, i, u, y };
    const mk = document.getElementById("mk");
    mk?.setAttribute("transform", `translate(${X.toFixed(1)},${Y.toFixed(1)})`);
    const zl = document.getElementById("zl");
    if (zl) zl.textContent = `Hedef bölge: ${ZN[i]}`;
    updateMeters();
  };

  const defT = () => {
    const t = tank, H = t.H, { s, ox, cy, cx, gy } = VWRef.current;
    const p = camera === 0
      ? [ox + (t.x + t.l * 0.5) * s, cy]
      : camera === 1
        ? [ox + (t.x + t.l * 0.45) * s, gy - (H + t.th * 0.5) * s]
        : [cx, gy - (H + t.th * 0.5) * s];
    setT(p[0], p[1]);
  };

  const updateMeters = () => {
    const p = proj, t = tank;
    const R = p.g ? rangeKm * 1000 : 0;
    DHRef.current = dh;
    const b = ball(p, rangeKm);
    const tg = targetRef.current;
    const ev = evaluate({
      tank: t, proj: p, rangeKm, angleDeg: angle,
      zoneIdx: tg.i, camera, eraOn: era, atgmPen,
    });
    const tot = (0.5 * p.m * b.v * b.v) / 1e6 + (p.he ?? 0) * 4.184;
    setMeters({
      v: Math.round(b.v),
      mj: (tot < 10 ? tot.toFixed(1) : String(Math.round(tot))),
      pen: p.ty !== "mx" ? `${Math.round(ev.pen)} mm` : "—",
      armor: p.ty !== "mx" ? `${Math.round(ev.A)} mm` : "—",
    });
    const dr = p.g ? wind * (b.t - R / p.v) : 0;
    setFlightInfo(
      (p.g && R ? `Atış açısı ${(b.th * 57.3).toFixed(1)}°, iniş açısı ${(b.al * 57.3).toFixed(1)}°, uçuş ${b.t.toFixed(1)} s. ` : "") +
      `Toplam eğim ${Math.round(ev.ob * 57.3)}°` + (dr ? `, rüzgar sapması ${Math.abs(dr).toFixed(1)} m` : "") + "."
    );
    drawTraj(ev, b);
  };

  const drawTraj = (ev: ReturnType<typeof evaluate>, b: { th: number; al: number; t: number }) => {
    const p = proj, R = Math.max(ev.R, 100), heightDiff = dh;
    const tj = document.getElementById("tj"), tt = document.getElementById("tt"), tv = document.getElementById("tv"), tl = document.getElementById("tl"), shr = document.getElementById("shr"), tc = document.getElementById("tc");
    if (!tj || !tt || !tv || !tl || !shr || !tc) return;

    let pts: [number, number][] = [[0, 0]];
    if (p.g && ev.R >= 50) {
      let x2 = 0, y2 = 0;
      let vx = p.v * Math.cos(b.th), vy = p.v * Math.sin(b.th);
      let tt2 = 0;
      const dt = 0.05;
      while (tt2 < 150) {
        const v = Math.hypot(vx, vy);
        const a = (p.kd ?? 0) * v;
        vx -= a * vx * dt; vy -= (a * vy + 9.81) * dt;
        x2 += vx * dt; y2 += vy * dt; tt2 += dt;
        pts.push([x2, y2]);
        if (y2 < heightDiff && vy < 0) break;
      }
    } else pts.push([R, heightDiff]);

    const ys = pts.map((q) => q[1]).concat([0, heightDiff]);
    const y0 = Math.max(...ys), y1 = Math.min(...ys);
    const sy = 108 / Math.max(y0 - y1, 10), sx = 280 / R;
    const X = (v2: number) => 30 + v2 * sx;
    const Y = (v2: number) => 20 + (y0 - v2) * sy;
    const yt = Y(heightDiff);
    const k = 44 / tank.L;
    const gz = tank.H + tank.th * 0.5;

    tj.setAttribute("d", "M" + pts.map((q) => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`).join("L"));
    tt.setAttribute("d", `M0 ${Y(0).toFixed(1)}H30L${X(R).toFixed(1)} ${yt.toFixed(1)}H380V150H0Z`);
    shr.setAttribute("y", (Y(0) - 8).toFixed(1));

    const shape = tank.hp ?? [[0, 0.7], [1.2, tank.H], [tank.L - 0.1, tank.H], [tank.L, tank.H - 0.35], [tank.L, 0.7]];
    const pp = (a: [number, number][]) => "M" + a.map((q) => `${(q[0] * k).toFixed(1)} ${(-q[1] * k).toFixed(1)}`).join("L") + "Z";
    tv.setAttribute("d",
      pp(shape) +
      pp((tank.sp ?? [[0, 0.5], [tank.l, 0.5]]).map((q) => [tank.x + q[0], tank.H + q[1]] as [number, number]).concat([[tank.x + tank.l, tank.H], [tank.x, tank.H]])) +
      `M${((tank.x - tank.g) * k).toFixed(1)} ${(-gz * k).toFixed(1)}H${(tank.x * k).toFixed(1)}`
    );
    tv.setAttribute("transform", `translate(${(X(R) - 4).toFixed(1)},${(yt - 1).toFixed(1)})`);
    tl.setAttribute("y", Math.max(12, Math.min(yt, Y(0)) - 14).toFixed(1));
    tl.textContent = heightDiff ? (heightDiff > 0 ? "▲ " : "▼ ") + Math.abs(heightDiff) + " m" : "";
    tc.textContent =
      (p.g ? `Menzil ${rangeKm.toFixed(1)} km` : "Güdümlü atış, menzil sabit değil") +
      ` · hedef ${heightDiff ? Math.abs(heightDiff) + " m " + (heightDiff > 0 ? "yukarıda" : "aşağıda") : "aynı seviyede"} · dikey ölçek abartılı`;
  };

  // re-render on state changes
  useEffect(() => { renderScene(); });
  useEffect(() => { defT(); }, [tankIdx, camera]);

  // --- fire sequence ---
  const resetFx = () => {
    ["pj", "fl", "fl2", "fr", "hole", "crk", "sw1", "sw2"].forEach((i) => {
      const el = document.getElementById(i);
      if (el) el.style.opacity = "0";
    });
    document.getElementById("tgp")?.setAttribute("transform", "");
    const tp = document.getElementById("tp");
    const hp = document.getElementById("hp");
    if (tp) tp.style.fill = "";
    if (hp) hp.style.fill = "";
    document.querySelectorAll<SVGElement>(".gb,.tkb").forEach((q) => (q.style.fill = ""));
    const deb = document.getElementById("deb");
    if (deb) deb.innerHTML = "";
    const cr = document.getElementById("cr");
    if (cr) cr.textContent = "";
  };

  const sw = (x: number, y: number, R: number) => {
    ["sw1", "sw2"].forEach((i) => {
      const el = document.getElementById(i);
      el?.setAttribute("cx", String(x));
      el?.setAttribute("cy", String(y));
    });
    anim(700, (q) => {
      const m2 = 1 - (1 - q) * (1 - q);
      const s1 = document.getElementById("sw1") as SVGElement | null, s2 = document.getElementById("sw2") as SVGElement | null;
      if (s1) {
        s1.setAttribute("r", String(R * m2));
        s1.style.opacity = String(0.8 * (1 - q));
        s1.style.strokeWidth = String(3 - 2.5 * q);
      }
      if (s2) {
        s2.setAttribute("r", String(R * 0.65 * m2));
        s2.style.opacity = String(0.6 * (1 - q));
      }
    });
  };

  const shake = (a: number) => {
    const sc = document.getElementById("sc");
    anim(450, (q) => {
      const m2 = a * (1 - q);
      if (sc) sc.style.transform = q >= 1 ? "" : `translate(${(Math.random() - 0.5) * 2 * m2}px,${(Math.random() - 0.5) * 2 * m2}px)`;
    });
  };

  const drawCross = (e: ReturnType<typeof evaluate>, rp: boolean) => {
    const p = proj, x = targetRef.current.X, y = targetRef.current.Y, sev = e.sev;
    const big = p.ty === "mx" || (p.ty === "ap" && (p.he ?? 0) > 5);
    const tz = TZ.includes(e.i);
    if (e.rico) sfx.ricochet(); else if (sev === 2) sfx.penetration(); else sfx.blocked();
    const pj = document.getElementById("pj");
    if (pj) pj.style.opacity = "0";
    shake(big ? 5 : 1.8);

    ["fl", "fl2", "hole"].forEach((i) => {
      const el = document.getElementById(i);
      el?.setAttribute("cx", String(x));
      el?.setAttribute("cy", String(y));
    });
    const hole = document.getElementById("hole");
    if (hole) {
      hole.setAttribute("r", String(sev ? 5 + 2 * sev : 3));
      hole.style.fill = sev ? "var(--sf)" : "var(--bd)";
      hole.style.opacity = "1";
    }
    if (sev) {
      let d = `M${x} ${y}`;
      for (let i = 0; i < 4; i++) d += `l${Math.round((Math.random() - 0.4) * 24)} ${Math.round((Math.random() - 0.5) * 24)}`;
      const crk = document.getElementById("crk");
      crk?.setAttribute("d", d);
      if (crk) crk.style.opacity = "1";
      if (e.i === 8) document.querySelectorAll<SVGElement>(".gb").forEach((q) => (q.style.fill = "var(--db)"));
      else if (e.i === 9) document.querySelectorAll<SVGElement>(".tkb").forEach((q) => (q.style.fill = "var(--db)"));
      else {
        const q = tz ? document.getElementById("tp") : document.getElementById("hp");
        if (q) q.style.fill = "var(--db)";
      }
    }
    // debris
    const deb = document.getElementById("deb");
    if (deb) {
      deb.innerHTML = "";
      const nDeb = big ? 14 : sev ? 9 : 5;
      const dvs = Array.from({ length: nDeb }, () => ({
        a: Math.random() * 6.28, d: (25 + Math.random() * 60) * (big ? 1 : 0.55), s: Math.random() * 360,
      }));
      dvs.forEach((o, i) => {
        const r = document.createElementNS(NS, "rect");
        r.setAttribute("width", "5"); r.setAttribute("height", "3");
        r.setAttribute("fill", i % 2 ? "#D85A30" : "#888780");
        deb.appendChild(r);
        anim(1000, (q) => {
          const m2 = 1 - (1 - q) * (1 - q);
          r.setAttribute("transform", `translate(${x + Math.cos(o.a) * o.d * m2},${y + Math.sin(o.a) * o.d * m2}) rotate(${o.s + q * 300})`);
          r.style.opacity = String(1 - q);
        });
      });
    }
    // flash
    const fl = document.getElementById("fl"), fl2 = document.getElementById("fl2");
    anim(480, (q) => {
      const m2 = 1 - (1 - q) * (1 - q);
      const r1 = 8 + (big ? 34 : 14) * m2;
      fl?.setAttribute("r", String(r1));
      if (fl) fl.style.opacity = String(1 - q);
      fl2?.setAttribute("r", String(r1 * 0.55));
      if (fl2) fl2.style.opacity = String(1 - q);
    });
    sw(x, y, p.w);

    // cook-off / turret fly-off
    const am = sev === 2 && tank.am.includes(e.i);
    const vt = am && tank.vent && !big;
    if (am) sfx.cookOff();
    let fx = x, fy = y;
    const fr = document.getElementById("fr"), tgp = document.getElementById("tgp");
    if (sev) {
      const bg = sev === 2, tb = bg && tz && !vt;
      if (tb) {
        fx = PXRef.current; fy = PYRef.current;
        if (hole) hole.style.opacity = "0";
        const crk = document.getElementById("crk");
        if (crk) crk.style.opacity = "0";
        anim(1200, (q) => {
          const m2 = 1 - (1 - q) * (1 - q), w2 = Math.sin(q * Math.PI);
          tgp?.setAttribute("transform",
            camera === 0
              ? `translate(${PXRef.current},${PYRef.current}) scale(${1 + 0.5 * w2}) rotate(${35 * m2}) translate(${-PXRef.current},${-PYRef.current})`
              : `translate(0,${-60 * w2 - 14 * m2}) rotate(${25 * m2} ${PXRef.current} ${PYRef.current})`
          );
        });
      }
      anim(1600, (q) => {
        const s2 = bg ? 1.3 : 0.7;
        fr?.setAttribute("transform", `translate(${fx},${fy}) scale(${s2},${s2 * (1 + 0.25 * Math.sin(q * 40))})`);
        if (fr) fr.style.opacity = "1";
      });
    }

    // crew + damage
    const st = crewHitResult(e, targetRef.current.u, targetRef.current.y);
    if (!rp) {
      setHP((prevHP) => {
        const { HP: nhp, CS: ncs } = applyDamage(e, st, prevHP, CS);
        setCS(ncs);
        setStatusText(tankStatusText(nhp, ncs, crew.length));
        return nhp;
      });
    }
    drawCrewDots();

    setTimeout(() => {
      const sevN = e.rico ? "Sekti" : ["Delinmedi", "Delindi", "Yıkıcı hasar"][e.sev];
      const resultStr = e.rico ? "ricochet" : e.sev === 2 ? "penetrated" : e.sev === 1 ? "partial" : "blocked";
      reportShot({
        ammoLabel: e.p.n, targetTank: tank.n, impactSpeed: e.b.v, impactAngleDeg: e.ob * 57.3,
        effectiveArmorMm: Math.round(e.A), penetration: Math.round(e.pen), result: resultStr,
        eraTriggered: e.ea, apsIntercept: false, cookOff: e.sev === 2 && tank.am.includes(e.i),
        crewStatus: crew.map((q, j) => ({ role: q.n, state: ["sağ", "yaralı", "ölü"][st[j]] })),
        moduleDamage: e.sev === 2 ? [FX[e.i][e.sev - 1]] : [],
        distanceM: e.p.g ? rangeKm * 1000 : 0,
      });
      setResultCard({
        ok: !sev,
        title: `${tank.n}, ${ZN[e.i]}: ${sevN}`,
        txt:
          (e.rico ? "Çok eğik açı: mermi sekti" : sev
            ? vt ? "Mühimmat tutuştu; patlama panelleri veya korumalı kutular kuleyi fırlamaktan kurtardı" : FX[e.i][sev - 1]
            : "Zırh delinmedi, iç hasar sınırlı") + (e.ea ? " ERA devredeydi." : ""),
        crew: "Mürettebat: " + crew.map((q, j) => `${q.n} ${["sağ", "yaralı", "ölü"][st[j]]}`).join(", "),
      });
      drawSection(e);
      setBusy(false);
    }, 1100);
  };

  const drawSection = (e: ReturnType<typeof evaluate>) => {
    const t = e.t, p = e.p;
    const xl = document.getElementById("xl");
    const xlg = document.getElementById("xlg");
    if (!xl || !xlg) return;
    const L2: [string, number, string, number][] = t.lc[1]
      ? [["#B4B2A9", 12, "Dış plaka", 1], [t.lc[0], t.lc[1], t.lc[2], 1.6], ["#5F5E5A", 14, "Arka plaka", 1], ["#888780", 8, "Spall liner", 0.5]]
      : [[t.lc[0], 100, t.lc[2], 1]];
    if (e.ea) L2.unshift(["#BA7517", 12, "ERA", 0.4]);
    const k = 60 / L2.reduce((a, l) => a + l[1], 0);
    let x2 = 50, h = "", lg = "";
    const LY: [number, number, number][] = [];
    L2.forEach((l) => {
      const w = l[1] * k;
      LY.push([x2, w, l[3]]);
      h += `<rect x="${x2}" y="12" width="${w}" height="106" fill="${l[0]}" opacity=".85"/>`;
      lg += `<span><u style="background:${l[0]}"></u>${l[2]}</span>`;
      x2 += w;
    });
    h += `<rect x="110" y="12" width="220" height="106" fill="var(--s2)"/><circle id="xh" cx="180" cy="90" r="7" fill="#639922"/>`;
    xl.innerHTML = h;
    xlg.innerHTML = lg;
    ["xb", "xc", "xm", "xsp", "xf"].forEach((i) => {
      const el = document.getElementById(i);
      if (el) el.style.opacity = "0";
    });
    const xt = document.getElementById("xt");
    if (xt) xt.textContent = "";

    const big = p.ty === "mx";
    const W0 = 60, vo = Math.min(e.ob, 1.05);
    const cs = Math.cos(vo), sn = Math.sin(vo), tn = sn / cs;
    const y0 = 65 - (tn * W0) / 2;
    const U0 = Math.min(80, (y0 + 24) / Math.max(sn, 0.01));
    const L0 = big ? 30 : p.ty === "ap" ? 26 : p.ty === "ke" ? 44 : 40;
    const pass = e.d >= 1 || big;
    const ue = pass ? W0 / cs + 36 : e.d * W0 / cs;
    const er = e.ea ? xl.firstChild as SVGRectElement | null : null;
    const tot = LY.reduce((a, l) => a + l[1] * l[2], 0);
    let fl2 = 0;
    const xb = document.getElementById("xb"), xc = document.getElementById("xc"), xm = document.getElementById("xm"), xf = document.getElementById("xf"), xsp = document.getElementById("xsp"), xcap = document.getElementById("xcap");

    const ero = (u: number) => {
      const x3 = u * cs;
      let a = 0;
      LY.forEach((l) => { a += l[2] * Math.max(0, Math.min(l[1], x3 - (l[0] - 50))); });
      return a / tot;
    };

    if (xb) { xb.setAttribute("stroke", p.c ?? "#888780"); xb.setAttribute("stroke-width", String(big ? 13 : p.ty === "ap" ? 7 : 2.4)); xb.style.opacity = "1"; }
    if (xc) { xc.setAttribute("x1", "50"); xc.setAttribute("y1", String(y0)); }
    if (xcap) xcap.textContent = big ? "Büyük enerji: tüm katmanlar aşıldı (model)" : `Delme ${Math.round(e.pen)} mm, etkin zırh ${Math.round(e.A)} mm (model): ${e.rico ? "sekti" : pass ? "delindi" : "delinmedi"}`;

    anim(3000, (q) => {
      const m2 = q * q * (3 - 2 * q);
      const u = -U0 + (ue + U0) * m2;
      const tx = 50 + u * cs, ty = y0 + u * sn;
      const r = ero(u);
      const len = big || p.ty === "ap" ? L0 : L0 * (1 - 0.72 * r);
      xb?.setAttribute("x1", String(tx - len * cs));
      xb?.setAttribute("y1", String(ty - len * sn));
      xb?.setAttribute("x2", String(tx));
      xb?.setAttribute("y2", String(ty));
      if (p.ty === "hc") xb?.setAttribute("stroke-width", String(2.6 * (1 - 0.55 * r)));
      if (u > 0) {
        xc?.setAttribute("x2", String(tx));
        xc?.setAttribute("y2", String(ty));
        if (xc) xc.style.opacity = "0.75";
        if (er) {
          er.setAttribute("transform", `translate(${-Math.min(8, u)},0)`);
          er.style.opacity = String(Math.max(0.2, 1 - u / 16));
        }
        if (!fl2 && e.ea) {
          fl2 = 1;
          xf?.setAttribute("cx", "52");
          xf?.setAttribute("cy", String(y0));
          anim(400, (z) => {
            xf?.setAttribute("r", String(6 + 14 * z));
            if (xf) xf.style.opacity = String(1 - z);
          });
        }
      }
    }, () => {
      const ex = 50 + ue * cs, ey = y0 + ue * sn;
      xf?.setAttribute("cx", String(ex));
      xf?.setAttribute("cy", String(ey));
      anim(500, (z) => {
        xf?.setAttribute("r", String((pass ? 26 : 9) * z + 4));
        if (xf) xf.style.opacity = String(1 - z);
      });
      const xh = document.getElementById("xh");
      if (pass && xh) xh.setAttribute("fill", "#E24B4A");
      if (pass && xsp) {
        xsp.setAttribute("transform", `translate(110,${y0 + tn * W0})`);
        const lines = xsp.querySelectorAll("line");
        anim(700, (z) => {
          lines.forEach((l, j) => {
            const a = (j - 4) * 0.28;
            l.setAttribute("x2", String(Math.cos(a) * 30 * z));
            l.setAttribute("y2", String(Math.sin(a) * 30 * z));
          });
          xsp.style.opacity = String(1 - z);
        });
      } else if (!pass && xm) {
        xm.setAttribute("x1", String(ex));
        xm.setAttribute("x2", String(ex));
        xm.style.opacity = "1";
      }
      const xt2 = document.getElementById("xt");
      if (xt2) {
        xt2.setAttribute("x", String(Math.max(40, Math.min(340, ex))));
        xt2.textContent = e.rico ? "Sekti" : pass ? "Geçti" : `Delinen kalınlık: %${Math.round(e.d * 100)}`;
      }
    });
  };

  const fire = () => {
    if (busy) return;
    sfx.fire();
    setBusy(true);
    setResultCard(null);
    resetFx();
    const e = evaluate({
      tank, proj, rangeKm, angleDeg: angle, zoneIdx: targetRef.current.i,
      camera, eraOn: era, atgmPen,
    });
    const p = proj;
    const x = targetRef.current.X, y = targetRef.current.Y;
    const dr = p.g ? Math.abs(wind * (e.b.t - (rangeKm * 1000) / p.v)) : 0;
    const apsOk = aps && !tank.aps ? false : aps && p.ty === "hc" && camera !== 0 && Math.random() < 0.8;
    const miss = !apsOk && Math.random() > Math.exp(-Math.pow(dr / 2, 2)) * (1 - (fog / 100) * 0.3);

    const pj = document.getElementById("pj");
    const trl = document.getElementById("trl");
    const mz = document.getElementById("mz");
    const sx = camera === 0 ? 10 : camera === 1 ? 10 : camera === 2 ? 380 : 10;
    const sy = camera === 0 ? 100 : camera === 1 ? 50 : camera === 2 ? 100 : 160;
    pj?.setAttribute("cx", String(sx));
    pj?.setAttribute("cy", String(sy));
    if (pj) pj.style.fill = p.c ?? "#888780";
    if (trl) { trl.setAttribute("x1", String(sx)); trl.setAttribute("y1", String(sy)); trl.setAttribute("x2", String(sx)); trl.setAttribute("y2", String(sy)); trl.style.stroke = p.c ?? "#FFD980"; trl.style.opacity = "0"; }
    if (mz) { mz.setAttribute("x1", String(sx)); mz.setAttribute("y1", String(sy)); mz.setAttribute("x2", String(sx + 20)); mz.setAttribute("y2", String(sy)); mz.style.opacity = "1"; anim(200, (q) => { if (mz) mz.style.opacity = String(1 - q); }); }

    const flightD = p.d * (apsOk ? 0.6 : 1);
    anim(flightD, (q) => {
      const m2 = q * q;
      const cx = sx + (x - sx) * q;
      const cy = sy + (y - sy) * q - (p.g ? 30 * Math.sin(q * Math.PI) : 0);
      pj?.setAttribute("cx", String(cx));
      pj?.setAttribute("cy", String(cy));
      pj?.setAttribute("r", String(apsOk ? 34 - 34 * 0.5 * m2 : p.rr + (34 - p.rr) * (1 - m2)));
      if (pj) pj.style.opacity = String(0.3 + 0.7 * m2);
      if (trl) { trl.setAttribute("x2", String(cx)); trl.setAttribute("y2", String(cy)); trl.style.opacity = String(0.8 * (1 - q * 0.5)); }
    }, () => {
      if (apsOk) {
        if (pj) pj.style.opacity = "0";
        const bx = x + 14, by = y - 14;
        ["fl", "fl2"].forEach((i) => {
          const el = document.getElementById(i);
          el?.setAttribute("cx", String(bx));
          el?.setAttribute("cy", String(by));
        });
        const fl = document.getElementById("fl"), fl2 = document.getElementById("fl2");
        anim(450, (q) => {
          fl?.setAttribute("r", String(6 + 16 * q));
          if (fl) fl.style.opacity = String(1 - q);
          fl2?.setAttribute("r", String(3 + 9 * q));
          if (fl2) fl2.style.opacity = String(1 - q);
        });
        sw(bx, by, 30);
        sfx.aps();
        reportShot({
          ammoLabel: p.n, targetTank: tank.n, impactSpeed: p.v, impactAngleDeg: angle,
          effectiveArmorMm: 0, penetration: 0, result: "intercepted",
          eraTriggered: false, apsIntercept: true, cookOff: false,
          crewStatus: crew.map((q) => ({ role: q.n, state: "sağ" })),
          moduleDamage: [], distanceM: p.g ? rangeKm * 1000 : 0,
        });
        setResultCard({ ok: true, title: "APS önledi", txt: "Aktif koruma mermiyi isabetten önce imha etti. Tank ve mürettebat sağlam.", crew: "" });
        setTimeout(() => setBusy(false), 600);
      } else if (miss) {
        anim(500, (q) => {
          pj?.setAttribute("cx", String(x + 50 * q));
          if (pj) pj.style.opacity = String(1 - q);
        });
        setResultCard({ ok: false, title: "Iskaladı", txt: `Rüzgar ve sis mermiyi ${dr.toFixed(1)} m saptırdı. Tank hasar almadı.`, crew: "" });
        setTimeout(() => setBusy(false), 700);
      } else {
        drawCross(e, false);
      }
    });
  };

  const reportShot = (ev2: UnifiedShotEvent) => {
    onShot?.(ev2);
    supabase.from("shot_reports").insert({
      shooter_tank: "vuran-kuvvet",
      target_tank: ev2.targetTank.toLowerCase().includes("t-90") ? "t90m" : ev2.targetTank.toLowerCase().includes("leopard") ? "leopard2a7v" : "m1a2",
      ammo: ev2.ammoLabel,
      ammo_label: ev2.ammoLabel,
      distance: ev2.distanceM,
      elevation: angle,
      wind_speed: wind,
      temperature: 15,
      humidity: 50,
      altitude: 100,
      impact_speed: ev2.impactSpeed,
      impact_angle: ev2.impactAngleDeg,
      effective_armor: ev2.effectiveArmorMm,
      penetration: ev2.penetration,
      result: ev2.result,
      era_triggered: ev2.eraTriggered,
      aps_intercept: ev2.apsIntercept,
      cook_off: ev2.cookOff,
      crew_status: ev2.crewStatus,
      module_damage: ev2.moduleDamage,
      travel_time: 0,
    }).then(null, () => { /* non-blocking */ });
  };

  const repair = () => {
    setHP([100, 100, 100, 100, 100, 100]);
    setCS(crew.map(() => 0));
    setStatusText("Sağlam");
    resetFx();
    drawCrewDots();
  };

  const replay = () => fire();

  const currentPen = () => {
    const p = proj;
    return p.ty !== "mx" ? `${Math.round(evaluate({
      tank, proj: p, rangeKm, angleDeg: angle, zoneIdx: targetRef.current.i,
      camera, eraOn: era, atgmPen,
    }).pen)} mm` : "—";
  };
  void currentPen;

  return (
    <div className="max-w-3xl mx-auto p-4 text-neutral-100">
      <h1 className="text-2xl font-black tracking-tight">Tank İsabet Simülatörü</h1>
      <p className="text-xs text-neutral-400 mt-1">Tank ve mühimmat seç, kamerayı değiştir, tankın üzerine dokunarak vuruş noktasını belirle.</p>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div>
          <label className="text-xs text-neutral-400 block mb-1">Tank</label>
          <select value={tankIdx} onChange={(e) => { setTankIdx(Number(e.target.value)); }} className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-sm">
            {TANKS.map((t, i) => <option key={t.n} value={i}>{t.n}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs text-neutral-400 block mb-1">Mermi / füze</label>
          <select value={projIdx} onChange={(e) => setProjIdx(Number(e.target.value))} className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-sm">
            {PROJECTILES.map((p, i) => <option key={p.n} value={i}>{p.n}</option>)}
          </select>
        </div>
      </div>

      {tank.desc && (
        <div className="mt-3 bg-neutral-900/70 border border-neutral-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-bold text-amber-400 text-sm">{tank.n}</span>
            <span className="text-neutral-500">|</span>
            <span className="text-neutral-400">{tank.desc.origin}</span>
            <span className="text-neutral-400">{tank.desc.year}</span>
            <span className="text-neutral-400">{tank.desc.mass}</span>
            <span className="text-neutral-400">{tank.desc.gun}</span>
          </div>
          <p className="text-xs text-neutral-300 leading-relaxed">{tank.desc.design}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wide mb-1">Guclu Yonler</div>
              <ul className="space-y-1">
                {tank.desc.strongPoints.map((s, i) => (
                  <li key={i} className="text-[11px] text-neutral-400 flex items-start gap-1.5">
                    <span className="text-emerald-500 mt-0.5">+</span> {s}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-bold text-red-400 uppercase tracking-wide mb-1">Zayif Noktalar</div>
              <ul className="space-y-1">
                {tank.desc.weakSpots.map((s, i) => (
                  <li key={i} className="text-[11px] text-neutral-400 flex items-start gap-1.5">
                    <span className="text-red-500 mt-0.5">!</span> {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-2 mt-3">
        {(["Üst", "Yan", "Ön", "Arka"] as const).map((lbl, i) => (
          <button
            key={lbl}
            onClick={() => setCamera(i as Camera)}
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${camera === i ? "bg-amber-600 text-black" : "bg-neutral-800 border border-neutral-700 text-neutral-300 hover:bg-neutral-700"}`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <svg ref={svgRef} id="sc" viewBox="0 0 380 210" className="w-full mt-3 bg-neutral-900 border border-neutral-800 rounded-xl" onClick={(ev) => {
        const rect = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
        const X = ((ev.clientX - rect.left) / rect.width) * 380;
        const Y = ((ev.clientY - rect.top) / rect.height) * 210;
        setT(X, Y);
      }}>
        <defs>
          <style>{`.a{fill:#525a4a;stroke:#2b3027;stroke-width:.6}.b{fill:#454c3f;stroke:#2b3027;stroke-width:.6}.c{fill:#2b3027}.d{fill:none;stroke:#2b3027;stroke-width:.8}.r{fill:none;stroke:#2b3027;stroke-width:.7;stroke-dasharray:2 3}.g{fill:#1d9e75}.era #tp,.era #hp{stroke:var(--ac);stroke-width:1.8;stroke-dasharray:3 2}`}</style>
        </defs>
        <line id="gl" x1={0} x2={380} y1={170} y2={170} stroke="#363d3f" />
        <g id="hg"></g><g id="cdg"></g><g id="tgp"></g>
        <g id="mk" style={{ pointerEvents: "none" }} transform="translate(190,100)">
          <circle r={8} fill="none" stroke="#f0a331" strokeWidth={1.5} />
          <path d="M-12 0H-5M5 0H12M0-12V-5M0 5V12" stroke="#f0a331" strokeWidth={1.5} />
        </g>
        <path id="crk" d="" fill="none" stroke="#f09595" strokeWidth={1} style={{ opacity: 0 }} />
        <circle id="hole" r={5} fill="#1b1f21" stroke="#f09595" strokeWidth={1} style={{ opacity: 0 }} />
        <g id="fr" style={{ opacity: 0 }}>
          <path d="M-9 0L-5-13L-1-5L3-19L7-7L10-12L12 0Z" fill="#EF9F27" />
          <path d="M-4 0L-2-7L2-11L6-4L7 0Z" fill="#FAC775" />
        </g>
        <circle id="pj" r={0} fill="#888780" stroke="#e8ecea" strokeWidth={0.6} style={{ opacity: 0 }} />
        <g id="deb"></g>
        <circle id="fl" r={0} fill="#EF9F27" style={{ opacity: 0 }} />
        <circle id="fl2" r={0} fill="#FAC775" style={{ opacity: 0 }} />
        <circle id="sw1" r={0} fill="none" stroke="#EF9F27" style={{ opacity: 0 }} />
        <circle id="sw2" r={0} fill="none" stroke="#BA7517" style={{ opacity: 0 }} />
        <line id="mz" x1={0} y1={0} x2={0} y2={0} stroke="#FFD980" strokeWidth={3} strokeLinecap="round" style={{ opacity: 0 }} />
        <line id="trl" x1={0} y1={0} x2={0} y2={0} stroke="#FFD980" strokeWidth={2} strokeLinecap="round" style={{ opacity: 0 }} />
      </svg>
      <div id="zl" className="text-xs text-neutral-400 mt-1">Hedef bölge: {ZN[targetRef.current.i]}</div>

      <div className="flex flex-wrap gap-4 mt-3 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={era} onChange={(e) => setEra(e.target.checked)} disabled={!tank.era} className="accent-amber-600" /> Reaktif zırh (ERA)</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={aps} onChange={(e) => setAps(e.target.checked)} disabled={!tank.aps} className="accent-amber-600" /> Aktif koruma (APS)</label>
      </div>

      {([
        ["Çarpma açısı", angle, setAngle, 0, 80, 5, "°"],
        ["Menzil", rangeKm, setRangeKm, 0, proj.rm ?? 25, 1, " km"],
        ["ATGM delme", atgmPen, setAtgmPen, 100, 1200, 50, " mm"],
        ["Rüzgar", wind, setWind, 0, 15, 1, " m/s"],
        ["Sis", fog, setFog, 0, 100, 10, "%"],
        ["Yükseklik farkı", dh, setDh, -50, 50, 10, " m"],
      ] as const).map(([lbl, val, setter, min, max, step, unit]) => {
        const hide = lbl === "Menzil" && !proj.g;
        const hide2 = lbl === "ATGM delme" && !proj.sl;
        if (hide || hide2) return null;
        return (
          <div key={lbl} className="flex items-center gap-3 mt-2 text-sm text-neutral-400">
            <span className="min-w-[92px]">{lbl}</span>
            <input type="range" min={min} max={max} step={step} value={val} onChange={(e) => setter(Number(e.target.value))} className="flex-1 accent-amber-600" />
            <b className="min-w-[56px] text-right text-neutral-100 font-semibold">{val}{unit}</b>
          </div>
        );
      })}

      <div className="flex gap-2 items-center mt-4 flex-wrap">
        <button onClick={fire} disabled={busy} className="bg-amber-600 text-black font-bold px-6 py-2 rounded-lg hover:bg-amber-500 disabled:opacity-40 transition-colors">Ateş et</button>
        <button onClick={repair} className="bg-neutral-800 border border-neutral-700 px-4 py-2 rounded-lg text-sm hover:bg-neutral-700 transition-colors">Tankı onar</button>
        <label className="flex items-center gap-2 text-sm">Atış
          <select value={burst} onChange={(e) => setBurst(Number(e.target.value))} className="bg-neutral-900 border border-neutral-700 rounded px-2 py-1.5 text-sm">
            {[1, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {busy && <span className="text-xs text-neutral-500">Atış devam ediyor...</span>}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-4">
        {[
          ["Çarpma hızı", `${meters.v} m/s`],
          ["Toplam enerji", `${meters.mj} MJ`],
          ["Delme (model)", meters.pen],
          ["Etkin zırh (model)", meters.armor],
        ].map(([k, v]) => (
          <div key={k} className="bg-neutral-900 border border-neutral-800 rounded-lg px-3 py-2">
            <div className="text-[10px] text-neutral-500 uppercase tracking-wide">{k}</div>
            <div className="text-lg font-bold">{v}</div>
          </div>
        ))}
      </div>
      <div className="text-xs text-neutral-400 mt-1">{flightInfo}</div>

      {resultCard && (
        <div className={`mt-3 rounded-lg border px-4 py-3 ${resultCard.ok ? "bg-emerald-950/40 border-emerald-900" : "bg-red-950/40 border-red-900"}`}>
          <div className={`font-bold ${resultCard.ok ? "text-emerald-300" : "text-red-300"}`}>{resultCard.title}</div>
          <div className="text-sm text-neutral-300 mt-0.5">{resultCard.txt}</div>
          {resultCard.crew && <div className="text-xs text-neutral-400 mt-1">{resultCard.crew}</div>}
        </div>
      )}

      <h2 className="text-sm font-bold mt-5 mb-2">Modüler hasar</h2>
      <div>
        {SN.map((n, i) => (
          <div key={n} className="flex items-center gap-2 text-xs mt-1">
            <span className="w-20 text-neutral-400">{n}</span>
            <div className="flex-1 h-2 bg-neutral-800 rounded">
              <div className="h-2 rounded" style={{ width: `${Math.round(HP[i])}%`, background: HP[i] > 60 ? "#639922" : HP[i] > 25 ? "#EF9F27" : "#E24B4A" }} />
            </div>
            <b className="w-7 text-right">{Math.round(HP[i])}</b>
          </div>
        ))}
      </div>
      <div className="font-bold text-sm mt-2">{statusText}</div>

      <h2 className="text-sm font-bold mt-5 mb-2">Yörünge ve yükseklik farkı</h2>
      <svg id="ts" viewBox="0 0 380 150" className="w-full bg-neutral-900 border border-neutral-800 rounded-xl">
        <path id="tt" d="" fill="#272c2e" />
        <path id="tj" d="" fill="none" stroke="#f0a331" strokeWidth={1.5} />
        <rect id="shr" x={22} y={0} width={16} height={8} rx={2} fill="#2b3027" />
        <path id="tv" d="" fill="#454c3f" stroke="#2b3027" strokeWidth={0.7} />
        <text id="tl" x={330} y={20} fontSize={11} fill="#9aa4a1"></text>
      </svg>
      <div id="tc" className="text-xs text-neutral-400 mt-1"></div>

      <h2 className="text-sm font-bold mt-5 mb-2">Zırh kesiti (yavaş çekim)</h2>
      <svg id="xs" viewBox="0 0 380 130" className="w-full bg-neutral-900 border border-neutral-800 rounded-xl">
        <g id="xl"></g>
        <line id="xm" x1={0} y1={12} x2={0} y2={118} stroke="#f09595" strokeWidth={1} strokeDasharray="3 3" style={{ opacity: 0 }} />
        <g id="xsp" style={{ opacity: 0 }}>
          {Array.from({ length: 9 }).map((_, i) => <line key={i} x1={0} y1={0} x2={0} y2={0} stroke="#EF9F27" strokeWidth={1.2} />)}
        </g>
        <line id="xc" x1={50} y1={0} x2={50} y2={0} stroke="#f09595" strokeWidth={3} style={{ opacity: 0 }} />
        <line id="xb" x1={0} y1={0} x2={0} y2={0} stroke="#888780" strokeLinecap="round" style={{ opacity: 0 }} />
        <circle id="xf" r={0} fill="#EF9F27" style={{ opacity: 0 }} />
        <text id="xt" x={50} y={9} textAnchor="middle" fontSize={10} fill="#9aa4a1"></text>
        <text x={10} y={127} fontSize={10} fill="#9aa4a1">dış</text>
        <text x={340} y={127} textAnchor="end" fontSize={10} fill="#9aa4a1">iç bölme</text>
      </svg>
      <div id="xlg" className="text-xs text-neutral-400 mt-1"></div>
      <div id="xcap" className="text-xs text-neutral-400 mt-1"></div>

      <p className="text-xs text-neutral-500 mt-4 leading-relaxed">
        Mermi ve füzeler ölçeksiz, tank çizimleri basitleştirilmiş siluetlerdir. Tüm sayılar yaklaşık halka açık tahminlere dayalı oyun modelidir;
        modern zırh değerleri gerçek veri değildir. Seçilen kamera atış yönüdür: mermi kameranın bulunduğu taraftan gelir.
      </p>
    </div>
  );
}
