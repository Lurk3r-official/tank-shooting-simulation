import { tankGeometry, type TankGeometry } from "./tankGeometry";
import { MATERIAL_RHA } from "./specs";
import { effectiveArmor } from "./ballistics";
import type { ArmorLayer, ArmorZone, LayerMaterial, TankModel } from "./types";

export interface ArmorLayerChoice {
  material: Exclude<LayerMaterial, "era" | "air">;
  thickness: number; // mm
}

export interface ZoneDesign {
  angleDeg: number; // plate slope from vertical, 0-80
  layers: ArmorLayerChoice[];
}

export type CustomTankDesign = {
  name: string;
  baseModel: TankModel;
  zones: Partial<Record<ArmorZone, ZoneDesign>>;
};

export const DESIGNER_ZONES: { zone: ArmorZone; label: string }[] = [
  { zone: "glacis", label: "Gövde Ön (Glacis)" },
  { zone: "turretFront", label: "Taret Ön" },
  { zone: "hullSide", label: "Gövde Yan" },
  { zone: "turretSide", label: "Taret Yan" },
  { zone: "hullRear", label: "Gövde Arka" },
  { zone: "turretRear", label: "Taret Arka" },
];

export const MATERIAL_DENSITY: Record<ArmorLayerChoice["material"], number> = {
  steel: 7.85, composite: 2.6, chobham: 2.9, du: 18.7, rubber: 1.2,
};

export const LAYER_LIMITS = { min: 10, max: 300, count: 5, angleMax: 80 };

export function defaultZoneDesign(base: TankModel, zone: ArmorZone): ZoneDesign {
  const geo = tankGeometry(base);
  const plate = geo.plates.find((p) => p.zone === zone);
  const layers: ArmorLayerChoice[] = (plate?.layers ?? [{ material: "steel", thickness: 40 }])
    .filter((l) => l.material !== "era" && l.material !== "air")
    .map((l) => ({ material: l.material as ArmorLayerChoice["material"], thickness: l.thickness }));
  return { angleDeg: zone === "glacis" ? 30 : zone === "turretFront" ? 20 : 0, layers: layers.length ? layers : [{ material: "steel", thickness: 40 }] };
}

export function defaultDesign(base: TankModel, name: string): CustomTankDesign {
  const zones: CustomTankDesign["zones"] = {};
  for (const { zone } of DESIGNER_ZONES) zones[zone] = defaultZoneDesign(base, zone);
  return { name, baseModel: base, zones };
}

export function designLayers(design: CustomTankDesign, zone: ArmorZone): ArmorLayer[] {
  const z = design.zones[zone];
  if (z) return z.layers.map((l) => ({ material: l.material, thickness: l.thickness }));
  return defaultZoneDesign(design.baseModel, zone).layers;
}

export function zoneEffectiveArmor(design: CustomTankDesign, zone: ArmorZone): number {
  const z = design.zones[zone];
  const angle = z?.angleDeg ?? 0;
  return Math.round(effectiveArmor(designLayers(design, zone), angle));
}

export function zoneRawArmor(design: CustomTankDesign, zone: ArmorZone): number {
  return designLayers(design, zone).reduce((s, l) => s + l.thickness, 0);
}

/** Relative mass index vs the base tank's default design (100 = stock). */
export function designWeightIndex(design: CustomTankDesign): number {
  const stock = defaultDesign(design.baseModel, "x");
  const total = (d: CustomTankDesign) =>
    DESIGNER_ZONES.reduce((sum, { zone }) => {
      const z = d.zones[zone];
      if (!z) return sum;
      return sum + z.layers.reduce((s, l) => s + l.thickness * MATERIAL_DENSITY[l.material], 0);
    }, 0);
  const base = total(stock);
  return base > 0 ? Math.round((total(design) / base) * 100) : 100;
}

export function zoneAngles(design: CustomTankDesign): Partial<Record<ArmorZone, number>> {
  const out: Partial<Record<ArmorZone, number>> = {};
  for (const { zone } of DESIGNER_ZONES) {
    const a = design.zones[zone]?.angleDeg;
    if (a !== undefined) out[zone] = a;
  }
  return out;
}

export function customGeometry(design: CustomTankDesign): TankGeometry {
  const base = tankGeometry(design.baseModel);
  return {
    ...base,
    plates: base.plates.map((p) => {
      const z = design.zones[p.zone];
      return z ? { ...p, layers: z.layers.map((l) => ({ material: l.material, thickness: l.thickness })) } : p;
    }),
  };
}
