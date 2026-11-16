import type { AmmoType, LayerMaterial, TankModel } from "./types";

export interface AmmoSpec {
  id: AmmoType;
  label: string;
  short: string;
  muzzleVelocity: number;
  penetration: number; // mm RHA at muzzle
  mass: number; // kg
  diameter: number; // mm
  kind: "apfsds" | "heat" | "he";
  color: string;
  description: string;
}

export const AMMO_SPECS: Record<AmmoType, AmmoSpec> = {
  m829a4: {
    id: "m829a4", label: "M829A4 APFSDS", short: "M829A4",
    muzzleVelocity: 1670, penetration: 800, mass: 22.3, diameter: 22,
    kind: "apfsds", color: "#f59e0b",
    description: "ABD uzun tungsten/DU penetratör. Kinetik enerji odaklı, en yüksek delme sınıfından.",
  },
  "3bm60": {
    id: "3bm60", label: "3BM60 Svinets-2 APFSDS", short: "3BM60",
    muzzleVelocity: 1750, penetration: 740, mass: 23.0, diameter: 24,
    kind: "apfsds", color: "#38bdf8",
    description: "Rus yüksek hızlı çelik/tungsten deliciler. Namlu çıkışında çok yüksek enerji.",
  },
  dm63: {
    id: "dm63", label: "DM63 APFSDS", short: "DM63",
    muzzleVelocity: 1750, penetration: 770, mass: 21.5, diameter: 22,
    kind: "apfsds", color: "#a3e635",
    description: "Alman DM63 tungsten penetratör. Sıcaklık-bağımsız itbarutu ile tutarlı balistik.",
  },
  m830a1: {
    id: "m830a1", label: "M830A1 HEAT-MP", short: "M830A1",
    muzzleVelocity: 1140, penetration: 600, mass: 13.5, diameter: 120,
    kind: "heat", color: "#f87171",
    description: "Çukur imla jeti. Delmesi mesafeden bağımsız; ERA ve tel örgüye karşı ciddi kayba uğrar.",
  },
  "3of26": {
    id: "3of26", label: "3OF26 HE-FRAG", short: "3OF26",
    muzzleVelocity: 850, penetration: 30, mass: 33.0, diameter: 125,
    kind: "he", color: "#fb923c",
    description: "Yüksek patlayıcılı. Zırhı delmese bile şok dalgasıyla ERA bloklarını söker, optik ve sensualeri tahrip eder.",
  },
  type10: {
    id: "type10", label: "Type 10 APFSDS", short: "Type10",
    muzzleVelocity: 1700, penetration: 750, mass: 21.0, diameter: 22,
    kind: "apfsds", color: "#f87171",
    description: "Japon Type 10 tungsten penetratörü. Hafif tanktan yüksek hızda atılır.",
  },
  ztz99: {
    id: "ztz99", label: "ZTZ-99 APFSDS", short: "ZTZ99",
    muzzleVelocity: 1780, penetration: 720, mass: 22.5, diameter: 24,
    kind: "apfsds", color: "#38bdf8",
    description: "Çin yüksek hızlı tungsten/uranyum karışımı delicisi.",
  },
  spike: {
    id: "spike", label: "Spike ATGM", short: "Spike",
    muzzleVelocity: 180, penetration: 700, mass: 14.0, diameter: 170,
    kind: "heat", color: "#639922",
    description: "İsrail yapımı tandem harp başlığıyla üstten saldırı füzyesi. ERA'yı atlatır.",
  },
};

export const MATERIAL_RHA: Record<LayerMaterial, number> = {
  steel: 1.0, composite: 1.6, chobham: 2.1, du: 2.4, era: 0, rubber: 0.35, air: 0,
};

export const MATERIAL_COLORS: Record<LayerMaterial, string> = {
  steel: "#7d8794", composite: "#5f7d8c", chobham: "#8c7a5f",
  du: "#9aa77e", era: "#a8642e", rubber: "#4a4a52", air: "transparent",
};

export interface CrewDef {
  id: string; role: string; roleTr: string;
  x: number; y: number; // side view local mm
}

export interface ModuleDef {
  id: string;
  kind: "ammo" | "engine" | "fuel" | "autoloader" | "battery" | "fcs" | "radiator";
  label: string;
  x: number; y: number; w: number; h: number;
}

export interface TankSpec {
  id: TankModel;
  name: string;
  nation: string;
  crew: CrewDef[];
  modules: ModuleDef[];
  aps: string | null;
  apsDescription: string;
  ammoOptions: AmmoType[];
  blowoffPanels: boolean; // Abrams style isolated ammo compartment
  turretFlyOff: boolean; // Soviet carousel design
}

export const TANK_SPECS: Record<TankModel, TankSpec> = {
  t90m: {
    id: "t90m", name: "T-90M Proryv", nation: "RUS",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -70, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: -15, y: -22 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: -15, y: 22 },
    ],
    modules: [
      { id: "autoloader", kind: "autoloader", label: "AZ-184 Karusel", x: 5, y: -35, w: 40, h: 70 },
      { id: "ammo-carousel", kind: "ammo", label: "Mühimmat Karuseli", x: 48, y: -30, w: 22, h: 60 },
      { id: "engine", kind: "engine", label: "V-92S2F Motor", x: 110, y: -30, w: 50, h: 60 },
      { id: "radiator", kind: "radiator", label: "Radyatör", x: 108, y: -44, w: 54, h: 12 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 165, y: -32, w: 20, h: 26 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 165, y: 6, w: 20, h: 26 },
      { id: "fcs", kind: "fcs", label: "Atış Kontrol", x: -32, y: 38, w: 20, h: 14 },
      { id: "battery", kind: "battery", label: "Batarya", x: 100, y: 34, w: 14, h: 12 },
    ],
    aps: "Arena-M",
    apsDescription: "Taret üstü radar + fırlatıcılar. Gelen tehdidi birkaç metre kala önleme mühimmatıyla karşılar.",
    ammoOptions: ["3bm60", "3of26", "m830a1"],
    blowoffPanels: false,
    turretFlyOff: true,
  },
  m1a2: {
    id: "m1a2", name: "M1A2 SEPv3 Abrams", nation: "USA",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -80, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: -8, y: 22 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: 12, y: 22 },
      { id: "loader", role: "Loader", roleTr: "Doldurucu", x: -8, y: -22 },
    ],
    modules: [
      { id: "ammo-bustle", kind: "ammo", label: "Mühimmat Bölmesi", x: 118, y: -26, w: 40, h: 52 },
      { id: "engine", kind: "engine", label: "AGT-1500 Türbin", x: 92, y: -20, w: 40, h: 40 },
      { id: "radiator", kind: "radiator", label: "Radyatör", x: 90, y: -34, w: 44, h: 12 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 55, y: -38, w: 26, h: 20 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 55, y: 18, w: 26, h: 20 },
      { id: "fcs", kind: "fcs", label: "Atış Kontrol", x: -45, y: 30, w: 20, h: 14 },
      { id: "battery", kind: "battery", label: "Batarya", x: 30, y: 36, w: 14, h: 12 },
    ],
    aps: "Trophy (opsiyonel)",
    apsDescription: "Trophy HVH aktif koruma sistemi SEPv3'te opsiyonel. Bu modelde mevcut.",
    ammoOptions: ["m829a4", "m830a1"],
    blowoffPanels: true,
    turretFlyOff: false,
  },
  leopard2a7v: {
    id: "leopard2a7v", name: "Leopard 2A7V", nation: "DEU",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -75, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: -5, y: 20 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: 15, y: 20 },
      { id: "loader", role: "Loader", roleTr: "Doldurucu", x: -5, y: -20 },
    ],
    modules: [
      { id: "ammo-bustle", kind: "ammo", label: "Mühimmat Bölmesi", x: 105, y: -24, w: 42, h: 48 },
      { id: "engine", kind: "engine", label: "MTU MB 873", x: 85, y: -18, w: 42, h: 36 },
      { id: "radiator", kind: "radiator", label: "Radyatör", x: 83, y: -32, w: 46, h: 12 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 50, y: -36, w: 24, h: 18 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 50, y: 18, w: 24, h: 18 },
      { id: "fcs", kind: "fcs", label: "EMES 55 FCS", x: -40, y: 28, w: 22, h: 14 },
      { id: "battery", kind: "battery", label: "Batarya", x: 28, y: 34, w: 14, h: 12 },
    ],
    aps: null,
    apsDescription: "APS yok. ADDER/Trophy entegrasyonu test aşamasında, bu modelde mevcut değil.",
    ammoOptions: ["dm63", "m830a1"],
    blowoffPanels: true,
    turretFlyOff: false,
  },
  type10: {
    id: "type10", name: "Type 10 Hitomaru", nation: "JPN",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -75, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: 0, y: 20 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: 15, y: 20 },
    ],
    modules: [
      { id: "ammo-bustle", kind: "ammo", label: "Mühimmat Bölmesi", x: 100, y: -22, w: 40, h: 44 },
      { id: "engine", kind: "engine", label: "V8 Motor", x: 82, y: -16, w: 38, h: 32 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 48, y: -34, w: 22, h: 16 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 48, y: 18, w: 22, h: 16 },
      { id: "fcs", kind: "fcs", label: "FCS", x: -38, y: 26, w: 18, h: 12 },
    ],
    aps: null,
    apsDescription: "APS opsiyonel, bu modelde mevcut değil.",
    ammoOptions: ["type10", "m830a1"],
    blowoffPanels: true,
    turretFlyOff: false,
  },
  ztz99a: {
    id: "ztz99a", name: "ZTZ-99A", nation: "CHN",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -75, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: -5, y: -20 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: -5, y: 20 },
    ],
    modules: [
      { id: "autoloader", kind: "autoloader", label: "Otomatik Doldurucu", x: 5, y: -30, w: 36, h: 60 },
      { id: "ammo", kind: "ammo", label: "Mühimmat", x: 44, y: -26, w: 20, h: 52 },
      { id: "engine", kind: "engine", label: "150HB Motor", x: 102, y: -26, w: 46, h: 52 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 155, y: -28, w: 18, h: 22 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 155, y: 6, w: 18, h: 22 },
      { id: "fcs", kind: "fcs", label: "FCS", x: -30, y: 34, w: 18, h: 12 },
    ],
    aps: "GL-5",
    apsDescription: "Çin aktif koruma sistemi. Radar güdümlü karşı mermi.",
    ammoOptions: ["ztz99", "3of26"],
    blowoffPanels: false,
    turretFlyOff: true,
  },
  leclerc: {
    id: "leclerc", name: "Leclerc XLR", nation: "FRA",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -78, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: -5, y: 20 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: 15, y: 20 },
    ],
    modules: [
      { id: "autoloader", kind: "autoloader", label: "Otomatik Doldurucu", x: 10, y: -28, w: 34, h: 56 },
      { id: "ammo", kind: "ammo", label: "Mühimmat", x: 48, y: -24, w: 20, h: 48 },
      { id: "engine", kind: "engine", label: "V8X Motor", x: 100, y: -24, w: 44, h: 48 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 150, y: -26, w: 18, h: 20 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 150, y: 6, w: 18, h: 20 },
      { id: "fcs", kind: "fcs", label: "FCS", x: -35, y: 30, w: 18, h: 12 },
    ],
    aps: null,
    apsDescription: "APS opsiyonel (GALIX), bu modelde mevcut değil.",
    ammoOptions: ["dm63", "m830a1"],
    blowoffPanels: true,
    turretFlyOff: false,
  },
  ariete: {
    id: "ariete", name: "C1 Ariete", nation: "ITA",
    crew: [
      { id: "driver", role: "Driver", roleTr: "Sürücü", x: -75, y: 0 },
      { id: "gunner", role: "Gunner", roleTr: "Nişancı", x: -8, y: 20 },
      { id: "commander", role: "Commander", roleTr: "Komutan", x: 12, y: 20 },
      { id: "loader", role: "Loader", roleTr: "Doldurucu", x: -8, y: -20 },
    ],
    modules: [
      { id: "ammo-bustle", kind: "ammo", label: "Mühimmat Bölmesi", x: 105, y: -22, w: 38, h: 44 },
      { id: "engine", kind: "engine", label: "Iveco MTCA", x: 85, y: -18, w: 40, h: 36 },
      { id: "fuel-l", kind: "fuel", label: "Yakıt (Sol)", x: 50, y: -34, w: 22, h: 18 },
      { id: "fuel-r", kind: "fuel", label: "Yakıt (Sağ)", x: 50, y: 16, w: 22, h: 18 },
      { id: "fcs", kind: "fcs", label: "FCS", x: -38, y: 28, w: 18, h: 12 },
    ],
    aps: null,
    apsDescription: "APS yok.",
    ammoOptions: ["dm63", "m830a1"],
    blowoffPanels: true,
    turretFlyOff: false,
  },
};
