import { useEffect, useRef, useState, useCallback } from "react";
import { AMMO_SPECS, TANK_SPECS } from "../sim/specs";
import { tankGeometry, type TankGeometry } from "../sim/tankGeometry";
import { airDensity, dragCoefficient, frontalArea, solveElevation, timeOfFlight, windDriftMeters, ricochetThreshold } from "../sim/ballistics";
import { createRuntime, resolveImpact, type TankRuntime } from "../sim/engine";
import type { AmmoType, EnvState, ImpactReport, TankModel, Vec2, ViewMode } from "../sim/types";
import { supabase } from "../lib/supabase";
import { sfx } from "../lib/audio";

interface Props {
  env: EnvState;
  ammo: AmmoType;
  shooterTank: TankModel;
  targetTank: TankModel;
  apsEnabled: boolean;
  eraEnabled: boolean;
  fcsEnabled: boolean;
  view: ViewMode;
  onReport: (r: ImpactReport) => void;
}

interface Spall { x: number; y: number; vx: number; vy: number; life: number; hitCrew?: string; hitModule?: string; }
interface Flash { x: number; y: number; t: number; max: number; color: string; }
interface FloatText { x: number; y: number; text: string; life: number; color: string; }

const COLORS = {
  bg: "#0b0d10", grid: "#161a21", ground: "#111417",
  hull: "#2f3a2c", hullEdge: "#66795c", turret: "#37452f",
  crew: "#4ade80", crewW: "#facc15", crewD: "#ef4444",
  ammoM: "#c0392b", engineM: "#8e44ad", fuelM: "#d97706",
  otherM: "#3b6ea5", era: "#a8642e", eraSpent: "#3a2a1a",
  fcs: "#22d3ee", preview: "rgba(34, 211, 238, 0.5)",
};

interface FlightState {
  active: boolean;
  x: number; y: number; vx: number; vy: number;
  startX: number; startY: number;
  simTime: number; realToF: number;
  slowMo: boolean; zoom: number;
  interceptFlash: Flash | null; eraFlash: Flash | null; muzzleFlash: number;
  spalls: Spall[]; floats: FloatText[];
  report: ImpactReport | null;
  turretFlyY: number; turretFlyVy: number;
  blowoffBlast: number;
  resolved: boolean;
  penetrationFrac: number;
  shooterRecoil: number;
  blowoffSoundPlayed: boolean;
  targetTankModel: TankModel;
  shooterModel: TankModel;
}

export default function SimCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<TankRuntime | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const aimRef = useRef<Vec2 | null>(null);
  const [destroyed, setDestroyed] = useState(false);

  const emptyFlight = useCallback((): FlightState => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, startX: 0, startY: 0,
    simTime: 0, realToF: 0, slowMo: false, zoom: 1,
    interceptFlash: null, eraFlash: null, muzzleFlash: 0,
    spalls: [], floats: [], report: null,
    turretFlyY: 0, turretFlyVy: 0, blowoffBlast: 0,
    resolved: false, penetrationFrac: 0, shooterRecoil: 0, blowoffSoundPlayed: false,
    targetTankModel: propsRef.current.targetTank,
    shooterModel: propsRef.current.shooterTank,
  }), []);

  const flightRef = useRef<FlightState>(emptyFlight());

  const resetTarget = useCallback(() => {
    runtimeRef.current = createRuntime(propsRef.current.targetTank, propsRef.current.apsEnabled);
    setDestroyed(false);
  }, []);

  useEffect(() => { resetTarget(); }, [props.targetTank, props.apsEnabled, resetTarget]);

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const x = (e.clientX - rect.left) * (canvas.width / rect.width) / dpr;
    const y = (e.clientY - rect.top) * (canvas.height / rect.height) / dpr;
    aimRef.current = { x, y };
    fire();
  }, []);

  const fire = useCallback(() => {
    const fs = flightRef.current;
    if (fs.active) return;
    sfx.fire();
    const p = propsRef.current;
    if (!runtimeRef.current || runtimeRef.current.model !== p.targetTank) resetTarget();

    const geo = tankGeometry(p.targetTank);
    const spec = AMMO_SPECS[p.ammo];
    const tof = timeOfFlight(p.env, p.ammo);

    // muzzle position: shooter tank on left
    const muzzle = shooterMuzzleWorld(p.shooterTank, p.view);
    // aim point: convert aimRef to world (or default to target center)
    const target = aimRef.current ?? worldToScreen(geo.turretPivot, p.view);

    fs.active = true;
    fs.startX = muzzle.x; fs.startY = muzzle.y;
    fs.x = muzzle.x; fs.y = muzzle.y;
    fs.simTime = 0;
    fs.realToF = tof;
    fs.slowMo = false;
    fs.zoom = 1;
    fs.spalls = [];
    fs.floats = [];
    fs.interceptFlash = null;
    fs.eraFlash = null;
    fs.report = null;
    fs.resolved = false;
    fs.turretFlyY = 0;
    fs.turretFlyVy = 0;
    fs.blowoffBlast = 0;
    fs.shooterRecoil = 0;
    fs.targetTankModel = p.targetTank;
    fs.shooterModel = p.shooterTank;
    fs.muzzleFlash = 0.12;

    // FCS: solve elevation automatically if on
    let elevation = p.env.gunElevation;
    if (p.fcsEnabled) {
      elevation = solveElevation(p.env, p.ammo);
    }
    const rad = (elevation * Math.PI) / 180;
    const speed = spec.muzzleVelocity * PX_PER_M; // px/s (visually compressed)
    const dir = { x: Math.cos(rad), y: -Math.sin(rad) * 0.2 };
    const len = Math.hypot(dir.x, dir.y) || 1;
    fs.vx = (dir.x / len) * speed;
    fs.vy = (dir.y / len) * speed;
  }, [resetTarget]);

  // fire event from parent
  useEffect(() => {
    const h = () => fire();
    window.addEventListener("tank-sim-fire", h);
    return () => window.removeEventListener("tank-sim-fire", h);
  }, [fire]);

  const saveShot = useCallback(async (report: ImpactReport) => {
    const p = propsRef.current;
    try {
      await supabase.from("shot_reports").insert({
        shooter_tank: p.shooterTank,
        target_tank: p.targetTank,
        ammo: report.ammo,
        ammo_label: report.ammoLabel,
        distance: p.env.distance,
        elevation: p.env.gunElevation,
        wind_speed: p.env.weather.windSpeed,
        temperature: p.env.weather.temperature,
        humidity: p.env.weather.humidity,
        altitude: p.env.weather.altitude,
        impact_speed: report.impactSpeed,
        impact_angle: report.impactAngleDeg,
        effective_armor: report.effectiveArmorMm,
        penetration: report.penetrationAtImpact,
        result: report.result,
        era_triggered: report.eraTriggered,
        aps_intercept: report.apsIntercept,
        cook_off: report.cookOff,
        crew_status: report.crewStatus,
        module_damage: report.moduleDamage,
        travel_time: report.travelTime,
      });
    } catch { /* non-blocking */ }
  }, []);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) { raf = requestAnimationFrame(frame); return; }

      const p = propsRef.current;
      const dpr = window.devicePixelRatio || 1;
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, W, H);

      const geo = tankGeometry(p.targetTank);
      const fs = flightRef.current;
      const rt = runtimeRef.current;

      // zoom for slow-mo cinematic
      const zoom = fs.slowMo ? 2.2 : fs.zoom;
      const zoomCX = fs.slowMo && fs.x ? fs.x : W / 2;
      const zoomCY = fs.slowMo && fs.y ? fs.y : H / 2;

      ctx.save();
      if (fs.slowMo || zoom > 1.01) {
        ctx.translate(W / 2, H / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-zoomCX, -zoomCY);
      }

      drawGrid(ctx, W, H);
      drawGround(ctx, W, H);

      // shooter tank (left)
      drawShooterTank(ctx, p.shooterTank, p.view, fs);
      // target tank (right)
      if (rt) drawTargetTank(ctx, geo, rt, p.view, p.env.hullAngle, fs, destroyed);

      // trajectory preview (before fire, dashed)
      if (!fs.active) {
        drawTrajectoryPreview(ctx, p, geo);
      }

      // flight
      if (fs.active) stepFlight(ctx, fs, p, geo, rt, dt, saveShot, setDestroyed);
      else drawSpallsFloatsFlashes(ctx, fs, dt);

      ctx.restore();
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [destroyed, saveShot]);

  return (
    <div className="relative w-full h-full">
      <canvas
        ref={canvasRef}
        width={960}
        height={560}
        className="w-full h-full rounded-lg cursor-crosshair border border-neutral-800"
        onClick={handleClick}
      />
      <div className="absolute top-3 left-3 text-xs text-neutral-300 bg-neutral-900/80 backdrop-blur px-3 py-1.5 rounded-lg pointer-events-none">
        {props.view === "side" ? "Yandan Kesit" : "Üstten Görünüm"} — {TANK_SPECS[props.targetTank].name}
        {destroyed && <span className="text-red-400 font-bold ml-2">ARAÇ YOK EDİLDİ</span>}
      </div>
      {!props.fcsEnabled && (
        <div className="absolute top-3 right-3 text-[10px] text-amber-400 bg-amber-950/60 px-2 py-1 rounded pointer-events-none">
          FCS Kapalı — Manuel Nişan
        </div>
      )}
    </div>
  );
}

const PX_PER_M = 0.9;

function shooterMuzzleWorld(model: TankModel, view: ViewMode): Vec2 {
  const geo = tankGeometry(model);
  void view;
  // shooter is positioned on the left side of the screen
  return { x: 120, y: 300 - 30 };
}

function worldToScreen(local: Vec2, view: ViewMode): Vec2 {
  void view;
  return { x: 700 + local.x * 0.35, y: 300 + local.y * 0.35 };
}

function drawGrid(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 40) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
  for (let gy = 0; gy < H; gy += 40) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
}

function drawGround(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, H - 60, W, 60);
  ctx.strokeStyle = "#2a2f36";
  ctx.beginPath(); ctx.moveTo(0, H - 60); ctx.lineTo(W, H - 60); ctx.stroke();
}

function drawShooterTank(ctx: CanvasRenderingContext2D, model: TankModel, view: ViewMode, fs: FlightState) {
  void view;
  const geo = tankGeometry(model);
  const bx = 60, by = 270; // left side placement
  const s = 0.35;
  ctx.save();
  ctx.translate(bx, by);
  ctx.scale(s, s);

  // recoil offset
  ctx.translate(-fs.shooterRecoil * 20, 0);

  // hull
  ctx.beginPath();
  geo.hullOutline.forEach((o, i) => i === 0 ? ctx.moveTo(o.p.x, o.p.y) : ctx.lineTo(o.p.x, o.p.y));
  ctx.closePath();
  ctx.fillStyle = COLORS.hull; ctx.fill();
  ctx.strokeStyle = COLORS.hullEdge; ctx.lineWidth = 3; ctx.stroke();

  // turret
  ctx.beginPath();
  geo.turretOutline.forEach((o, i) => {
    const px = o.p.x + geo.turretPivot.x;
    const py = o.p.y + geo.turretPivot.y;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = COLORS.turret; ctx.fill();
  ctx.stroke();

  // barrel pointing right
  ctx.strokeStyle = COLORS.hullEdge;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(geo.turretPivot.x + 80, geo.turretPivot.y);
  ctx.lineTo(geo.turretPivot.x + 80 + geo.barrelLength, geo.turretPivot.y);
  ctx.stroke();

  // muzzle flash
  if (fs.muzzleFlash > 0) {
    const fx = geo.turretPivot.x + 80 + geo.barrelLength;
    const fy = geo.turretPivot.y;
    const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, 80);
    grad.addColorStop(0, `rgba(255, 220, 120, ${fs.muzzleFlash * 5})`);
    grad.addColorStop(0.5, `rgba(251, 146, 60, ${fs.muzzleFlash * 3})`);
    grad.addColorStop(1, "rgba(251, 146, 60, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(fx, fy, 80, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#6b7d63";
  ctx.font = "11px monospace";
  ctx.textAlign = "center";
  ctx.fillText(TANK_SPECS[model].name, bx + 40, by - 60);
}

function drawTargetTank(
  ctx: CanvasRenderingContext2D,
  geo: TankGeometry,
  rt: TankRuntime,
  view: ViewMode,
  hullAngle: number,
  fs: FlightState,
  destroyed: boolean
) {
  const bx = 700, by = 300; // right side placement
  const s = 0.35;
  ctx.save();
  ctx.translate(bx, by);
  if (view === "top") {
    // top view: rotate whole tank by hull angle
    ctx.rotate((hullAngle * Math.PI) / 180);
  }
  ctx.scale(s, s);
  void destroyed;

  // hull
  ctx.beginPath();
  const hullSrc = view === "side" ? geo.hullOutline.map((o) => o.p) : geo.topOutline;
  hullSrc.forEach((q, i) => i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y));
  ctx.closePath();
  ctx.fillStyle = COLORS.hull; ctx.fill();
  ctx.strokeStyle = COLORS.hullEdge; ctx.lineWidth = 3; ctx.stroke();

  // ERA blocks on glacis/turret
  for (const plate of geo.plates) {
    if (!plate.eraBlocks) continue;
    for (const b of plate.eraBlocks) {
      ctx.fillStyle = b.spent ? COLORS.eraSpent : COLORS.era;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = "#c2793e";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
  }

  // turret
  ctx.save();
  ctx.translate(geo.turretPivot.x, geo.turretPivot.y + fs.turretFlyY);
  if (fs.turretFlyVy !== 0) {
    ctx.rotate(fs.turretFlyY * -0.01); // tumble effect
  }
  ctx.beginPath();
  const turretSrc = view === "side" ? geo.turretOutline.map((o) => o.p) : geo.turretTop;
  turretSrc.forEach((q, i) => i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y));
  ctx.closePath();
  ctx.fillStyle = rt.onFire ? "#5a3020" : COLORS.turret;
  ctx.fill();
  ctx.strokeStyle = COLORS.hullEdge; ctx.stroke();
  // barrel
  ctx.strokeStyle = COLORS.hullEdge;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(80, 0); ctx.lineTo(80 + geo.barrelLength, 0); ctx.stroke();
  ctx.restore();

  // modules
  for (const m of rt.modules) {
    const color =
      m.kind === "ammo" ? COLORS.ammoM :
      m.kind === "engine" ? COLORS.engineM :
      m.kind === "fuel" ? COLORS.fuelM :
      COLORS.otherM;
    ctx.fillStyle = m.destroyed ? "#1a1a1a" : color;
    ctx.globalAlpha = m.destroyed ? 0.35 : 0.85;
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = m.onFire ? "#f97316" : "#000";
    ctx.lineWidth = 1;
    ctx.strokeRect(m.x, m.y, m.w, m.h);
    if (m.onFire) {
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.arc(m.x + m.w / 2, m.y + m.h / 2, 8, 0, Math.PI * 2); ctx.fill();
    }
  }

  // crew with labels
  for (const c of rt.crew) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
    ctx.fillStyle = c.state === "healthy" ? COLORS.crew : c.state === "wounded" ? COLORS.crewW : COLORS.crewD;
    ctx.fill();
    ctx.strokeStyle = "#000"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(c.roleTr, c.x, c.y - 15);
  }

  // blow-off panels blast
  if (fs.blowoffBlast > 0) {
    ctx.globalAlpha = fs.blowoffBlast;
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    const bustle = geo.plates.find((q) => q.zone === "turretRear");
    const cx = (bustle?.eraBlocks?.[0]?.x ?? 100) + geo.turretPivot.x;
    const cy = geo.turretPivot.y;
    ctx.arc(cx + 60, cy, 40 * (1 + (1 - fs.blowoffBlast) * 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawTrajectoryPreview(ctx: CanvasRenderingContext2D, p: Props, geo: TankGeometry) {
  const spec = AMMO_SPECS[p.ammo];
  const tof = timeOfFlight(p.env, p.ammo);
  const elevation = p.fcsEnabled ? solveElevation(p.env, p.ammo) : p.env.gunElevation;
  const muzzle = shooterMuzzleWorld(p.shooterTank, p.view);
  const rad = (elevation * Math.PI) / 180;

  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = COLORS.preview;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(muzzle.x, muzzle.y);

  const steps = 50;
  for (let i = 1; i <= steps; i++) {
    const t = (tof * i) / steps;
    const px = muzzle.x + (spec.muzzleVelocity * PX_PER_M * Math.cos(rad) * t);
    let py = muzzle.y - (spec.muzzleVelocity * PX_PER_M * Math.sin(rad) * t) + 0.5 * 9.81 * t * t * PX_PER_M * 20;
    // wind drift (side drift in top view, vertical exaggeration in side)
    const drift = windDriftMeters(p.env, p.ammo) * (i / steps) * PX_PER_M;
    py += drift * 0.5;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // predicted impact marker
  const drop = solveElevation(p.env, p.ammo);
  void drop; void geo;
  ctx.fillStyle = COLORS.fcs;
  ctx.beginPath();
  const endX = muzzle.x + spec.muzzleVelocity * PX_PER_M * Math.cos(rad) * tof;
  const endY = muzzle.y - spec.muzzleVelocity * PX_PER_M * Math.sin(rad) * tof + 0.5 * 9.81 * tof * tof * PX_PER_M * 20;
  ctx.arc(endX, endY, 4, 0, Math.PI * 2);
  ctx.fill();
}

function stepFlight(
  ctx: CanvasRenderingContext2D,
  fs: FlightState,
  p: Props,
  geo: TankGeometry,
  rt: TankRuntime | null,
  dt: number,
  saveShot: (r: ImpactReport) => void,
  setDestroyed: (v: boolean) => void
) {
  if (!rt) return;
  const spec = AMMO_SPECS[p.ammo];
  const simDt = fs.slowMo ? dt * 0.25 : dt;

  // physical step in world (compressed to canvas)
  const rho = airDensity(p.env.weather);
  const a = frontalArea(p.ammo);
  const cd = dragCoefficient(spec.kind);
  const v = Math.hypot(fs.vx, fs.vy) || 1;
  const fd = 0.5 * rho * v * v * cd * a * 0.001; // scaled to px world
  fs.vx -= (fs.vx / v) * (fd / spec.mass) * simDt;
  fs.vy -= (fs.vy / v) * (fd / spec.mass) * simDt;
  // exaggerated gravity for visual arc
  fs.vy += 9.81 * PX_PER_M * 18 * simDt;

  fs.x += fs.vx * simDt;
  fs.y += fs.vy * simDt;
  fs.simTime += simDt;

  // shooter recoil decay
  fs.shooterRecoil = Math.max(fs.shooterRecoil - simDt * 5, 0);
  fs.muzzleFlash = Math.max(fs.muzzleFlash - simDt, 0);

  // proximity slow-mo trigger
  const targetCenter = { x: 700, y: 300 };
  const distToTarget = Math.hypot(fs.x - targetCenter.x, fs.y - targetCenter.y);
  if (!fs.slowMo && distToTarget < 200 && distToTarget > 20) {
    fs.slowMo = true;
  }

  // APS check
  if (rt.apsAvailable && p.apsEnabled && TANK_SPECS[rt.model].aps && distToTarget < 60 && !fs.resolved) {
    fs.resolved = true;
    fs.interceptFlash = { x: fs.x, y: fs.y, t: 1.2, max: 1.2, color: "96, 165, 250" };
    sfx.aps();
    fs.active = false;
    setTimeout(() => { fs.slowMo = false; }, 1600);
    const report: ImpactReport = {
      ammo: p.ammo, ammoLabel: spec.label,
      shooterTank: p.shooterTank, targetTank: rt.model,
      hullAngle: p.env.hullAngle,
      impactSpeed: spec.muzzleVelocity, impactAngleDeg: 0,
      effectiveArmorMm: 0, rawArmorMm: 0,
      penetrationAtImpact: 0, zone: null,
      result: "intercepted", residualPenetration: 0,
      eraTriggered: false, apsIntercept: true,
      spallCount: 0,
      crewStatus: rt.crew.map((c) => ({ role: c.roleTr, state: c.state })),
      moduleDamage: [], cookOff: false, turretFlyOff: false,
      blowoffPanels: false, fire: false, travelTime: fs.realToF,
    };
    p.onReport(report);
    saveShot(report);
    return;
  }

  // collision with target polygons
  const targetPos = { x: 700, y: 300 };
  const s = 0.35;
  const localHit = { x: (fs.x - targetPos.x) / s, y: (fs.y - targetPos.y) / s };
  const hullPts = geo.hullOutline.map((o) => o.p);
  const turretPts = geo.turretOutline.map((o) => ({ x: o.p.x + geo.turretPivot.x, y: o.p.y + geo.turretPivot.y }));

  let hit = false;
  if (fs.turretFlyY === 0) hit = pointInPoly(localHit, turretPts);
  if (!hit) hit = pointInPoly(localHit, hullPts);

  if (hit && !fs.resolved) {
    fs.resolved = true;
    const zone: import("../sim/types").ArmorZone = localHit.y > 40 ? "glacis" : localHit.y > geo.turretPivot.y ? "turretFront" : "hullSide";
    const result = resolveImpact(localHit, { x: fs.vx, y: fs.vy }, zone, {
      geo, runtime: rt, weather: p.env.weather, ammo: p.ammo,
      shooterTank: p.shooterTank, hullAngle: p.env.hullAngle,
      flightTime: fs.realToF,
    });

    if (result.report.result === "ricochet" && result.ricochetVel) {
      fs.vx = result.ricochetVel.x * PX_PER_M;
      fs.vy = result.ricochetVel.y * PX_PER_M;
      fs.resolved = false;
      fs.floats.push({ x: fs.x, y: fs.y, text: "SEKME!", life: 1.5, color: "#fbbf24" });
      sfx.ricochet();
      fs.slowMo = false;
      return;
    }

    fs.active = false;
    setTimeout(() => { fs.slowMo = false; }, 2400);

    if (result.report.result === "penetrated") {
      fs.spalls = spawnSpalls(localHit, result.spallDir, Math.min(result.report.spallCount, 40));
      for (const h of result.spallHits) {
        const sp = fs.spalls[fs.spalls.length - 1];
        if (sp) { if (h.crewId) sp.hitCrew = h.crewId; if (h.moduleId) sp.hitModule = h.moduleId; }
      }
      sfx.penetration();
      fs.floats.push({ x: fs.x, y: fs.y, text: "PENETRASYON", life: 2, color: "#ef4444" });
    } else {
      sfx.blocked();
      fs.floats.push({ x: fs.x, y: fs.y, text: "ZIRH DİRENDİ", life: 2, color: "#4ade80" });
    }

    if (result.report.eraTriggered) {
      fs.eraFlash = { x: fs.x, y: fs.y, t: 0.8, max: 0.8, color: "251, 146, 60" };
      fs.floats.push({ x: fs.x, y: fs.y - 20, text: "ERA TETİKLENDİ", life: 1.5, color: "#fb923c" });
    }

    if (result.report.cookOff) {
      sfx.cookOff();
      if (result.report.turretFlyOff) {
        fs.turretFlyVy = -200;
        fs.floats.push({ x: fs.x, y: fs.y - 40, text: "TARET FIRLADI!", life: 3, color: "#ef4444" });
      } else {
        fs.blowoffBlast = 1;
        fs.floats.push({ x: fs.x, y: fs.y - 40, text: "BLOW-OFF PANELLER AÇILDI", life: 3, color: "#fb923c" });
      }
      setDestroyed(true);
    }

    if (result.report.fire) {
      rt.onFire = true;
    }

    p.onReport(result.report);
    saveShot(result.report);
    return;
  }

  // turret fly-off physics
  if (fs.turretFlyVy !== 0) {
    fs.turretFlyVy += 300 * simDt;
    fs.turretFlyY += fs.turretFlyVy * simDt;
    if (fs.turretFlyY > 0) { fs.turretFlyY = 0; fs.turretFlyVy = 0; }
  }
  if (fs.blowoffBlast > 0) fs.blowoffBlast = Math.max(fs.blowoffBlast - simDt * 0.8, 0);
  if (fs.blowoffBlast > 0.4 && !fs.blowoffSoundPlayed) { fs.blowoffSoundPlayed = true; sfx.cookOff(); }

  // draw projectile
  ctx.save();
  const grad = ctx.createRadialGradient(fs.x, fs.y, 0, fs.x, fs.y, 12);
  grad.addColorStop(0, spec.color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(fs.x, fs.y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function spawnSpalls(point: Vec2, dir: Vec2, count: number): Spall[] {
  const base = Math.atan2(dir.y, dir.x);
  const out: Spall[] = [];
  for (let i = 0; i < count; i++) {
    const spread = (Math.random() - 0.5) * (Math.PI / 2.5);
    const ang = base + spread;
    const speed = 200 + Math.random() * 400;
    out.push({ x: point.x, y: point.y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, life: 1 });
  }
  return out;
}

function drawSpallsFloatsFlashes(ctx: CanvasRenderingContext2D, fs: FlightState, dt: number) {
  for (const sp of fs.spalls) {
    sp.x += sp.vx * dt * 0.5;
    sp.y += sp.vy * dt * 0.5;
    sp.life -= dt * 0.7;
    if (sp.life > 0) {
      ctx.fillStyle = `rgba(251, 146, 60, ${sp.life})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2); ctx.fill();
      if (sp.hitCrew || sp.hitModule) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${sp.life})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x + sp.vx * 0.1, sp.y + sp.vy * 0.1); ctx.stroke();
      }
    }
  }
  fs.spalls = fs.spalls.filter((s) => s.life > 0);

  for (const f of [fs.interceptFlash, fs.eraFlash]) {
    if (f && f.t > 0) {
      f.t -= dt;
      const alpha = f.t / f.max;
      ctx.strokeStyle = `rgba(${f.color}, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 20 * (1 + (1 - alpha) * 3), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(${f.color}, ${alpha * 0.3})`;
      ctx.fill();
    }
  }
  if (fs.interceptFlash && fs.interceptFlash.t <= 0) fs.interceptFlash = null;
  if (fs.eraFlash && fs.eraFlash.t <= 0) fs.eraFlash = null;

  for (const t of fs.floats) {
    t.life -= dt;
    t.y -= dt * 15;
    if (t.life > 0) {
      ctx.fillStyle = t.color;
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.globalAlpha = Math.min(t.life, 1);
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    }
  }
  fs.floats = fs.floats.filter((t) => t.life > 0);
}

function pointInPoly(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const hit = yi > p.y !== yj > p.y && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 0.000001) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

export { ricochetThreshold };
