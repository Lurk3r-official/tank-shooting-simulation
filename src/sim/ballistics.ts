import { AMMO_SPECS, MATERIAL_RHA } from "./specs";
import type {
  AmmoType, ArmorLayer, EnvState, WeatherState,
} from "./types";

const G = 9.81;

export function airDensity(w: WeatherState): number {
  const tK = w.temperature + 273.15;
  const p = 101325 * Math.exp(-w.altitude / 8500);
  const vaporP = (w.humidity / 100) * 610 * Math.exp((17.27 * w.temperature) / (237.7 + w.temperature));
  const dryP = Math.max(p - vaporP, 1);
  return (dryP * 0.0289644 + vaporP * 0.018016) / (8.31446 * tK);
}

export function dragCoefficient(kind: "apfsds" | "heat" | "he"): number {  return kind === "apfsds" ? 0.22 : kind === "heat" ? 0.30 : 0.38;
}

export function frontalArea(ammoId: AmmoType): number {
  const s = AMMO_SPECS[ammoId];
  const r = s.diameter / 2000;
  return Math.PI * r * r;
}

/** Real-world penetration (mm RHA) after flying `distanceM` meters. */
export function penetrationAtDistance(ammoId: AmmoType, distanceM: number, weather: WeatherState): number {
  const spec = AMMO_SPECS[ammoId];
  if (spec.kind === "heat") return spec.penetration;
  if (spec.kind === "he") return spec.penetration;
  const rho = airDensity(weather);
  const a = frontalArea(ammoId);
  const cd = dragCoefficient(spec.kind);
  const v0 = spec.muzzleVelocity;

  let v = v0;
  let travelled = 0;
  const step = 25;
  while (travelled < distanceM) {
    const s = Math.min(step, distanceM - travelled);
    const fd = 0.5 * rho * v * v * cd * a;
    const decel = fd / spec.mass;
    const dt = s / Math.max(v, 1);
    v = Math.max(v - decel * dt, 200);
    travelled += s;
  }
  return spec.penetration * Math.pow((v * v) / (v0 * v0), 0.7);
}

export function impactSpeedAtDistance(ammoId: AmmoType, distanceM: number, weather: WeatherState): number {
  const spec = AMMO_SPECS[ammoId];
  const rho = airDensity(weather);
  const a = frontalArea(ammoId);
  const cd = dragCoefficient(spec.kind);
  let v = spec.muzzleVelocity;
  let travelled = 0;
  while (travelled < distanceM) {
    const s = Math.min(25, distanceM - travelled);
    const fd = 0.5 * rho * v * v * cd * a;
    v = Math.max(v - (fd / spec.mass) * (s / Math.max(v, 1)), 150);
    travelled += s;
  }
  return v;
}

export function timeOfFlight(env: EnvState, ammoId: AmmoType): number {
  const spec = AMMO_SPECS[ammoId];
  const rho = airDensity(env.weather);
  const a = frontalArea(ammoId);
  const cd = dragCoefficient(spec.kind);
  let v = spec.muzzleVelocity;
  let t = 0;
  let travelled = 0;
  while (travelled < env.distance && v > 150) {
    const step = 10;
    v -= ((0.5 * rho * v * v * cd * a) / spec.mass) * (step / v);
    travelled += step;
    t += step / v;
  }
  return t;
}

export function effectiveArmor(layers: ArmorLayer[], angleDeg: number): number {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.max(Math.cos(rad), 0.02);
  let total = 0;
  for (const l of layers) {
    if (l.material === "era" || l.material === "air") continue;
    total += (l.thickness * (MATERIAL_RHA[l.material] ?? 1)) / cos;
  }
  return total;
}

export function rawArmor(layers: ArmorLayer[]): number {
  return layers.reduce((s, l) => s + l.thickness, 0);
}

export function ricochetThreshold(kind: "apfsds" | "heat" | "he"): number {
  return kind === "apfsds" ? 72 : kind === "heat" ? 65 : 55;
}

/** ERA vs. warhead interaction: returns remaining penetration fraction. */
export function eraEffect(kind: "apfsds" | "heat" | "he", penetration: number): { pen: number; detonates: boolean } {
  if (kind === "heat") return { pen: penetration * 0.25, detonates: true };
  if (kind === "he") return { pen: 0, detonates: true };
  return { pen: penetration * 0.6, detonates: true };
}

/** FCS: solve required elevation (deg) to hit point at `distanceM` given drop. */
export function solveElevation(env: EnvState, ammoId: AmmoType): number {
  const spec = AMMO_SPECS[ammoId];
  const tof = timeOfFlight(env, ammoId);
  const drop = 0.5 * G * tof * tof; // meters at target
  const angularCorrection = Math.atan2(drop, env.distance) * (180 / Math.PI);
  // HEAT/HE fly flatter at lower v, APFSDS nearly flat
  void spec;
  return angularCorrection;
}

/** Windage correction (m of lateral drift at target) for FCS display. */
export function windDriftMeters(env: EnvState, ammoId: AmmoType): number {
  const tof = timeOfFlight(env, ammoId);
  return env.weather.windSpeed * tof * 0.45;
}
