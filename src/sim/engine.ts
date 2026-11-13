import { AMMO_SPECS } from "./specs";
import {
  airDensity, effectiveArmor, eraEffect, impactSpeedAtDistance,
  penetrationAtDistance, rawArmor, ricochetThreshold,
} from "./ballistics";
import { zoneLayers, type TankGeometry } from "./tankGeometry";
import type {
  ArmorZone, CrewMember, ImpactReport, InternalModule,
  AmmoType, TankModel, Vec2, WeatherState, CrewState,
} from "./types";

export interface TankRuntime {
  model: TankModel;
  crew: CrewMember[];
  modules: InternalModule[];
  eraSpent: Set<string>;
  apsAvailable: boolean;
  onFire: boolean;
}

export function createRuntime(model: TankModel, apsEnabled: boolean): TankRuntime {
  const spec = TANK_SPEC_REF[model];
  return {
    model,
    crew: spec.crew.map((c) => ({ ...c, radius: 11, state: "healthy" as CrewState })),
    modules: spec.modules.map((m) => ({ ...m, destroyed: false, onFire: false })),
    eraSpent: new Set(),
    apsAvailable: apsEnabled && spec.aps !== null,
    onFire: false,
  };
}

import { TANK_SPECS as TANK_SPEC_REF } from "./specs";

export interface ImpactContext {
  geo: TankGeometry;
  runtime: TankRuntime;
  weather: WeatherState;
  ammo: AmmoType;
  shooterTank: TankModel;
  hullAngle: number;
  flightTime: number;
}

export interface ImpactOutcome {
  report: ImpactReport;
  spallDir: Vec2;
  ricochetVel: Vec2 | null;
  spallHits: { crewId?: string; moduleId?: string }[];
}

export function resolveImpact(
  hitLocal: Vec2,
  velocity: Vec2,
  zone: ArmorZone,
  ctx: ImpactContext
): ImpactOutcome {
  const spec = AMMO_SPECS[ctx.ammo];
  const layers = zoneLayers(ctx.geo, zone);
  const speedMeters = Math.hypot(velocity.x, velocity.y);
  const realSpeed = impactSpeedAtDistance(ctx.ammo, ctx.flightTime > 0 ? ctx.flightTime * 300 : 500, ctx.weather);

  const vLen = speedMeters || 1;
  const vUnit = { x: velocity.x / vLen, y: velocity.y / vLen };

  // angle from velocity vs plate normal is computed by caller and passed via zone check;
  // here derive from hit geometry using velocity direction only (FCS-corrected, near-normal)
  const angleDeg = computeObliquity(hitLocal, zone, ctx);

  const report: ImpactReport = {
    ammo: ctx.ammo,
    ammoLabel: spec.label,
    shooterTank: ctx.shooterTank,
    targetTank: ctx.runtime.model,
    hullAngle: ctx.hullAngle,
    impactSpeed: realSpeed,
    impactAngleDeg: angleDeg,
    effectiveArmorMm: effectiveArmor(layers, angleDeg),
    rawArmorMm: rawArmor(layers),
    penetrationAtImpact: penetrationAtDistance(ctx.ammo, 1500, ctx.weather),
    zone,
    result: "partial",
    residualPenetration: 0,
    eraTriggered: false,
    apsIntercept: false,
    spallCount: 0,
    crewStatus: [],
    moduleDamage: [],
    cookOff: false,
    turretFlyOff: false,
    blowoffPanels: false,
    fire: false,
    travelTime: ctx.flightTime,
  };

  let pen = penetrationAtDistance(ctx.ammo, 1500, ctx.weather);

  // ERA interaction
  const plate = ctx.geo.plates.find((p) => p.zone === zone);
  if (plate?.eraBlocks) {
    const idx = plate.eraBlocks.findIndex((b) => !b.spent);
    if (idx >= 0) {
      const eff = eraEffect(spec.kind, pen);
      pen = eff.pen;
      plate.eraBlocks[idx].spent = true;
      report.eraTriggered = true;
    }
  }

  // HE shockwave: no penetration, but damages optics / strips ERA
  if (spec.kind === "he") {
    report.result = "shockwave";
    report.moduleDamage.push("Optik ve sensualer şok dalgasıyla tahrip oldu");
    for (const b of plate?.eraBlocks ?? []) b.spent = true;
    if (plate?.eraBlocks?.length) report.eraTriggered = true;
    // crew shaken
    for (const c of ctx.runtime.crew) {
      if (c.state === "healthy") c.state = "wounded";
    }
    report.crewStatus = crewSnapshot(ctx.runtime.crew);
    return { report, spallDir: { x: 0, y: 0 }, ricochetVel: null, spallHits: [] };
  }

  // Ricochet check
  const threshold = ricochetThreshold(spec.kind);
  if (angleDeg >= threshold || pen < report.effectiveArmorMm * 0.3) {
    if (angleDeg >= threshold) {
      report.result = "ricochet";
      const reflect = 2 * (vUnit.x * 1 + vUnit.y * 0);
      void reflect;
      return {
        report,
        spallDir: { x: 0, y: 0 },
        ricochetVel: { x: -vUnit.x * speedMeters * 0.7, y: vUnit.y * speedMeters * 0.7 },
        spallHits: [],
      };
    }
    report.result = "partial";
    return { report, spallDir: { x: 0, y: 0 }, ricochetVel: null, spallHits: [] };
  }

  if (pen >= report.effectiveArmorMm) {
    report.result = "penetrated";
    report.residualPenetration = pen - report.effectiveArmorMm;
  } else {
    report.result = "partial";
    return { report, spallDir: { x: 0, y: 0 }, ricochetVel: null, spallHits: [] };
  }

  // penetrated: spall cone hits crew & modules
  const spallDir = { x: vUnit.x, y: vUnit.y };
  const spallHits: { crewId?: string; moduleId?: string }[] = [];
  let spallCount = Math.min(Math.floor(8 + report.residualPenetration / 25), 45);
  report.spallCount = spallCount;

  for (const c of ctx.runtime.crew) {
    const d = Math.hypot(c.x - hitLocal.x, c.y - hitLocal.y);
    if (d < 55) {
      c.state = c.state === "healthy" ? "wounded" : "dead";
      spallHits.push({ crewId: c.id });
      spallCount--;
    }
    if (spallCount <= 0) break;
  }

  for (const m of ctx.runtime.modules) {
    const inX = hitLocal.x >= m.x - 35 && hitLocal.x <= m.x + m.w + 35;
    const inY = hitLocal.y >= m.y - 35 && hitLocal.y <= m.y + m.h + 35;
    if (inX && inY) {
      spallHits.push({ moduleId: m.id });
      if (m.kind === "ammo") {
        m.destroyed = true;
        report.cookOff = true;
        report.moduleDamage.push(`${m.label} — COOK-OFF!`);
        if (TANK_SPEC_REF[ctx.runtime.model].turretFlyOff) {
          report.turretFlyOff = true;
        } else {
          report.blowoffPanels = true;
        }
      } else if (m.kind === "fuel") {
        m.onFire = true;
        ctx.runtime.onFire = true;
        report.fire = true;
        report.moduleDamage.push(`${m.label} — yangın!`);
      } else if (m.kind === "engine") {
        m.destroyed = true;
        report.moduleDamage.push(`${m.label} — tahrip, hareket kabiliyeti yok`);
      } else {
        m.destroyed = true;
        report.moduleDamage.push(`${m.label} — devre dışı`);
      }
    }
  }

  if (report.cookOff) {
    for (const c of ctx.runtime.crew) {
      if (TANK_SPEC_REF[ctx.runtime.model].turretFlyOff) c.state = "dead";
      else if (c.state === "healthy") c.state = "wounded";
    }
  }

  report.crewStatus = crewSnapshot(ctx.runtime.crew);
  return { report, spallDir, ricochetVel: null, spallHits };
}

function crewSnapshot(crew: CrewMember[]) {
  return crew.map((c) => ({ role: c.roleTr, state: c.state }));
}

function computeObliquity(hitLocal: Vec2, zone: ArmorZone, ctx: ImpactContext): number {
  // Base obliquity from hull angle + zone modifier (simplified face-normal model)
  const base = ctx.hullAngle;
  const zoneMod: Partial<Record<ArmorZone, number>> = {
    glacis: 15,
    upperFront: 10,
    turretFront: 12,
    turretSide: 60,
    hullSide: 75,
    hullRear: 160,
    turretRear: 155,
    top: 80,
  };
  let angle = Math.abs(base + (zoneMod[zone] ?? 0));
  // normalize to 0-90 relative to plate normal
  if (angle > 180) angle -= 180;
  if (angle > 90) angle = 180 - angle;
  void hitLocal;
  return angle;
}
