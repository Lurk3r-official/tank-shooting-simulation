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

function genericGeometry(
  model: TankModel,
  hullLen: number, hullW: number, turretW: number, turretLen: number, barrelLen: number,
  glacisLayers: ArmorLayer[], turretLayers: ArmorLayer[], sideLayers: ArmorLayer[],
  eraZones: ArmorZone[] = [],
): TankGeometry {
  const hL = hullLen / 2, hW = hullW / 2, tW = turretW / 2;
  const plates: ArmorPlate[] = [
    { zone: "glacis", layers: glacisLayers, eraBlocks: eraZones.includes("glacis") ? [{ x: -hL + 30, y: 70, w: 34, h: 18, spent: false }, { x: -hL + 72, y: 82, w: 34, h: 18, spent: false }] : undefined },
    { zone: "turretFront", layers: turretLayers, eraBlocks: eraZones.includes("turretFront") ? [{ x: 40, y: -48, w: 22, h: 62, spent: false }, { x: 40, y: 16, w: 22, h: 62, spent: false }] : undefined },
    { zone: "hullSide", layers: sideLayers },
    { zone: "turretSide", layers: sideLayers },
    { zone: "hullRear", layers: [L("steel", 30)] },
    { zone: "turretRear", layers: [L("steel", 28)] },
  ];

  return {
    hullOutline: [
      { p: { x: -hL, y: 80 }, zone: "upperFront" },
      { p: { x: -hL + 80, y: 100 }, zone: "glacis" },
      { p: { x: hL - 20, y: 100 }, zone: "hullRear" },
      { p: { x: hL, y: 50 }, zone: "hullRear" },
      { p: { x: hL, y: -60 }, zone: "hullRear" },
      { p: { x: -hL + 20, y: -60 }, zone: "hullSide" },
      { p: { x: -hL, y: 20 }, zone: "upperFront" },
    ],
    turretOutline: [
      { p: { x: -turretLen / 2, y: -tW * 0.9 }, zone: "turretSide" },
      { p: { x: turretLen / 2 - 30, y: -tW * 0.75 }, zone: "turretFront" },
      { p: { x: turretLen / 2, y: -tW * 0.4 }, zone: "turretFront" },
      { p: { x: turretLen / 2, y: tW * 0.4 }, zone: "turretFront" },
      { p: { x: turretLen / 2 - 30, y: tW * 0.75 }, zone: "turretFront" },
      { p: { x: -turretLen / 2, y: tW * 0.9 }, zone: "turretSide" },
      { p: { x: -turretLen / 2 - 20, y: 0 }, zone: "turretRear" },
    ],
    turretPivot: { x: -15, y: 0 },
    barrelLength: barrelLen,
    topOutline: [
      { x: -hL, y: -hW }, { x: -hL + 60, y: -hW }, { x: -hL + 80, y: -hW + 10 },
      { x: hL - 20, y: -hW + 5 }, { x: hL, y: -hW + 40 }, { x: hL, y: hW - 40 },
      { x: hL - 20, y: hW - 5 }, { x: -hL + 80, y: hW - 10 }, { x: -hL + 60, y: hW }, { x: -hL, y: hW },
    ],
    turretTop: [
      { x: -turretLen / 2 - 5, y: -tW * 0.8 }, { x: turretLen / 2 - 20, y: -tW * 0.7 },
      { x: turretLen / 2, y: -tW * 0.3 }, { x: turretLen / 2, y: tW * 0.3 },
      { x: turretLen / 2 - 20, y: tW * 0.7 }, { x: -turretLen / 2 - 5, y: tW * 0.8 },
    ],
    plates,
  };

  // New tanks: use generic geometry
  if (model === "type10") {
    return genericGeometry(model, 380, 210, 170, 220, 250,
      [L("steel", 40), L("composite", 120), L("steel", 20)],
      [L("steel", 50), L("composite", 160), L("steel", 25)],
      [L("steel", 28), L("rubber", 8), L("steel", 18)]);
  }
  if (model === "ztz99a") {
    return genericGeometry(model, 400, 220, 180, 240, 255,
      [L("steel", 45), L("composite", 140), L("steel", 20)],
      [L("steel", 55), L("composite", 180), L("steel", 25)],
      [L("steel", 30), L("rubber", 8), L("steel", 20)],
      ["glacis", "turretFront"]);
  }
  if (model === "leclerc") {
    return genericGeometry(model, 400, 220, 180, 240, 260,
      [L("steel", 42), L("composite", 130), L("steel", 20)],
      [L("steel", 52), L("composite", 170), L("steel", 25)],
      [L("steel", 30), L("rubber", 10), L("steel", 20)]);
  }
  if (model === "ariete") {
    return genericGeometry(model, 390, 210, 165, 220, 245,
      [L("steel", 40), L("composite", 110), L("steel", 18)],
      [L("steel", 48), L("composite", 150), L("steel", 22)],
      [L("steel", 28), L("rubber", 8), L("steel", 18)]);
  }

  return genericGeometry(model, 380, 210, 165, 220, 250,
    [L("steel", 40), L("composite", 120)],
    [L("steel", 50), L("composite", 160)],
    [L("steel", 30), L("rubber", 8), L("steel", 20)]);
}

export function zoneLayers(geo: TankGeometry, zone: ArmorZone): ArmorLayer[] {
  const p = geo.plates.find((q) => q.zone === zone);
  if (p) return p.layers;
  if (zone === "top") return [L("steel", 30)];
  if (zone === "upperFront") return [L("steel", 40), L("composite", 60)];
  return [L("steel", 40)];
}

export { rect };
