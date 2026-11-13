import type { ArmorLayer, ArmorPlate, ArmorZone, TankModel, Vec2 } from "./types";

export interface OutlinePoint {
  p: Vec2;
  zone: ArmorZone;
}

export interface TankGeometry {
  hullOutline: OutlinePoint[]; // side view local mm, nose at -x
  turretOutline: OutlinePoint[]; // turret local coords relative to pivot
  turretPivot: Vec2;
  barrelLength: number; // mm-ish local units
  topOutline: Vec2[]; // top view hull outline (x = length, y = width)
  turretTop: Vec2[]; // top view turret outline relative to pivot
  plates: ArmorPlate[];
}

function L(material: ArmorLayer["material"], thickness: number): ArmorLayer {
  return { material, thickness };
}

function rect(x: number, y: number, w: number, h: number): Vec2[] {
  return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
}

export function tankGeometry(model: TankModel): TankGeometry {
  if (model === "t90m") {
    const glacisLayers: ArmorLayer[] = [L("steel", 45), L("composite", 130), L("steel", 20)];
    const turretLayers: ArmorLayer[] = [L("steel", 60), L("composite", 180), L("steel", 30)];
    const sideLayers: ArmorLayer[] = [L("steel", 30), L("rubber", 8), L("steel", 20)];
    const rearLayers: ArmorLayer[] = [L("steel", 25)];

    return {
      hullOutline: [
        { p: { x: -200, y: 60 }, zone: "upperFront" },
        { p: { x: -100, y: 100 }, zone: "glacis" },
        { p: { x: 180, y: 100 }, zone: "hullRear" },
        { p: { x: 200, y: 40 }, zone: "hullRear" },
        { p: { x: 200, y: -60 }, zone: "hullRear" },
        { p: { x: -180, y: -60 }, zone: "hullSide" },
        { p: { x: -200, y: 20 }, zone: "upperFront" },
      ],
      turretOutline: [
        { p: { x: -70, y: -70 }, zone: "turretSide" },
        { p: { x: 60, y: -55 }, zone: "turretFront" },
        { p: { x: 100, y: -25 }, zone: "turretFront" },
        { p: { x: 100, y: 25 }, zone: "turretFront" },
        { p: { x: 60, y: 55 }, zone: "turretFront" },
        { p: { x: -70, y: 70 }, zone: "turretSide" },
        { p: { x: -90, y: 30 }, zone: "turretRear" },
        { p: { x: -90, y: -30 }, zone: "turretRear" },
      ],
      turretPivot: { x: -10, y: 0 },
      barrelLength: 230,
      topOutline: [
        { x: -200, y: -110 }, { x: -120, y: -110 }, { x: -100, y: -100 },
        { x: 180, y: -100 }, { x: 200, y: -60 }, { x: 200, y: 60 },
        { x: 180, y: 100 }, { x: -100, y: 100 }, { x: -120, y: 110 }, { x: -200, y: 110 },
      ],
      turretTop: [
        { x: -90, y: -75 }, { x: 100, y: -60 }, { x: 110, y: -20 },
        { x: 110, y: 20 }, { x: 100, y: 60 }, { x: -90, y: 75 }, { x: -100, y: 0 },
      ],
      plates: [
        {
          zone: "glacis", layers: glacisLayers,
          eraBlocks: [
            { x: -170, y: 68, w: 34, h: 18, spent: false },
            { x: -128, y: 80, w: 34, h: 18, spent: false },
            { x: -86, y: 92, w: 34, h: 18, spent: false },
          ],
        },
        {
          zone: "turretFront", layers: turretLayers,
          eraBlocks: [
            { x: 62, y: -48, w: 22, h: 62, spent: false },
            { x: 62, y: 16, w: 22, h: 62, spent: false },
          ],
        },
        { zone: "hullSide", layers: sideLayers },
        { zone: "turretSide", layers: sideLayers },
        { zone: "hullRear", layers: rearLayers },
        { zone: "turretRear", layers: rearLayers },
      ],
    };
  }

  if (model === "m1a2") {
    const hullLayers: ArmorLayer[] = [L("steel", 40), L("chobham", 160), L("du", 25), L("steel", 15)];
    const turretLayers: ArmorLayer[] = [L("steel", 55), L("chobham", 220), L("du", 40), L("steel", 20)];
    const sideLayers: ArmorLayer[] = [L("steel", 35), L("rubber", 10), L("steel", 25)];

    return {
      hullOutline: [
        { p: { x: -220, y: 80 }, zone: "upperFront" },
        { p: { x: -120, y: 100 }, zone: "glacis" },
        { p: { x: 200, y: 100 }, zone: "hullRear" },
        { p: { x: 220, y: 50 }, zone: "hullRear" },
        { p: { x: 220, y: -60 }, zone: "hullRear" },
        { p: { x: -200, y: -60 }, zone: "hullSide" },
        { p: { x: -220, y: 20 }, zone: "upperFront" },
      ],
      turretOutline: [
        { p: { x: -100, y: -65 }, zone: "turretSide" },
        { p: { x: 40, y: -75 }, zone: "turretFront" },
        { p: { x: 120, y: -40 }, zone: "turretFront" },
        { p: { x: 120, y: 40 }, zone: "turretFront" },
        { p: { x: 40, y: 75 }, zone: "turretFront" },
        { p: { x: -100, y: 65 }, zone: "turretSide" },
        { p: { x: -120, y: 0 }, zone: "turretRear" },
      ],
      turretPivot: { x: -20, y: 0 },
      barrelLength: 250,
      topOutline: [
        { x: -220, y: -120 }, { x: -140, y: -120 }, { x: -120, y: -105 },
        { x: 200, y: -105 }, { x: 220, y: -55 }, { x: 220, y: 55 },
        { x: 200, y: 105 }, { x: -120, y: 105 }, { x: -140, y: 120 }, { x: -220, y: 120 },
      ],
      turretTop: [
        { x: -120, y: -70 }, { x: 40, y: -80 }, { x: 125, y: -45 },
        { x: 125, y: 45 }, { x: 40, y: 80 }, { x: -120, y: 70 },
      ],
      plates: [
        { zone: "glacis", layers: hullLayers },
        { zone: "turretFront", layers: turretLayers },
        { zone: "hullSide", layers: sideLayers },
        { zone: "turretSide", layers: sideLayers },
        { zone: "hullRear", layers: [L("steel", 30)] },
        { zone: "turretRear", layers: [L("steel", 30)] },
      ],
    };
  }

  // leopard2a7v
  const hullLayers: ArmorLayer[] = [L("steel", 45), L("chobham", 150), L("steel", 20)];
  const turretLayers: ArmorLayer[] = [L("steel", 55), L("chobham", 200), L("steel", 25)];
  const sideLayers: ArmorLayer[] = [L("steel", 32), L("rubber", 10), L("steel", 22)];

  return {
    hullOutline: [
      { p: { x: -210, y: 85 }, zone: "upperFront" },
      { p: { x: -110, y: 100 }, zone: "glacis" },
      { p: { x: 190, y: 100 }, zone: "hullRear" },
      { p: { x: 210, y: 55 }, zone: "hullRear" },
      { p: { x: 210, y: -60 }, zone: "hullRear" },
      { p: { x: -190, y: -60 }, zone: "hullSide" },
      { p: { x: -210, y: 25 }, zone: "upperFront" },
    ],
    turretOutline: [
      { p: { x: -95, y: -68 }, zone: "turretSide" },
      { p: { x: 45, y: -78 }, zone: "turretFront" },
      { p: { x: 130, y: -45 }, zone: "turretFront" },
      { p: { x: 130, y: 45 }, zone: "turretFront" },
      { p: { x: 45, y: 78 }, zone: "turretFront" },
      { p: { x: -95, y: 68 }, zone: "turretSide" },
      { p: { x: -115, y: 0 }, zone: "turretRear" },
    ],
    turretPivot: { x: -15, y: 0 },
    barrelLength: 260,
    topOutline: [
      { x: -210, y: -115 }, { x: -130, y: -115 }, { x: -110, y: -102 },
      { x: 190, y: -102 }, { x: 210, y: -58 }, { x: 210, y: 58 },
      { x: 190, y: 102 }, { x: -110, y: 102 }, { x: -130, y: 115 }, { x: -210, y: 115 },
    ],
    turretTop: [
      { x: -115, y: -72 }, { x: 45, y: -82 }, { x: 135, y: -48 },
      { x: 135, y: 48 }, { x: 45, y: 82 }, { x: -115, y: 72 },
    ],
    plates: [
      { zone: "glacis", layers: hullLayers },
      { zone: "turretFront", layers: turretLayers },
      { zone: "hullSide", layers: sideLayers },
      { zone: "turretSide", layers: sideLayers },
      { zone: "hullRear", layers: [L("steel", 28)] },
      { zone: "turretRear", layers: [L("steel", 28)] },
    ],
  };
}

export function zoneLayers(geo: TankGeometry, zone: ArmorZone): ArmorLayer[] {
  const p = geo.plates.find((q) => q.zone === zone);
  if (p) return p.layers;
  if (zone === "top") return [L("steel", 30)];
  if (zone === "upperFront") return [L("steel", 40), L("composite", 60)];
  return [L("steel", 40)];
}

export { rect };
