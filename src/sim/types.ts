export type AmmoType = "m829a4" | "3bm60" | "m830a1" | "dm63" | "3of26" | "type10" | "ztz99" | "spike";
export type TankModel = "t90m" | "m1a2" | "leopard2a7v" | "type10" | "ztz99a" | "leclerc" | "ariete";
export type ViewMode = "top" | "side";
export type CrewState = "healthy" | "wounded" | "dead";

export interface CrewMember {
  id: string;
  role: string;
  roleTr: string;
  x: number;
  y: number;
  radius: number;
  state: CrewState;
}

export type ModuleKind = "ammo" | "engine" | "fuel" | "autoloader" | "battery" | "fcs" | "radiator";

export interface InternalModule {
  id: string;
  kind: ModuleKind;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  destroyed: boolean;
  onFire: boolean;
}

export type LayerMaterial = "steel" | "composite" | "chobham" | "du" | "era" | "rubber" | "air";

export interface ArmorLayer {
  material: LayerMaterial;
  thickness: number; // mm
}

export type ArmorZone =
  | "glacis" | "upperFront" | "turretFront" | "turretSide"
  | "turretRear" | "hullSide" | "hullRear" | "top";

export interface EraBlock {
  x: number; y: number; w: number; h: number;
  spent: boolean;
}

export interface ArmorPlate {
  zone: ArmorZone;
  layers: ArmorLayer[];
  eraBlocks?: EraBlock[];
}

export interface Vec2 { x: number; y: number; }

export interface WeatherState {
  windSpeed: number; // m/s, + = soldan sağa
  temperature: number; // °C
  humidity: number; // %
  altitude: number; // m
}

export interface EnvState {
  distance: number; // m (rapor ve balistik için)
  gunElevation: number; // derece (manuel mod)
  hullAngle: number; // hedef gövde açısı 0-180
  weather: WeatherState;
}

export type ShotResult =
  | "penetrated" | "partial" | "ricochet"
  | "intercepted" | "blocked" | "shockwave" | "miss";

export interface ImpactReport {
  ammo: AmmoType;
  ammoLabel: string;
  shooterTank: TankModel;
  targetTank: TankModel;
  hullAngle: number;
  impactSpeed: number; // m/s (gerçek balistik)
  impactAngleDeg: number;
  effectiveArmorMm: number;
  rawArmorMm: number;
  penetrationAtImpact: number;
  zone: ArmorZone | null;
  result: ShotResult;
  residualPenetration: number;
  eraTriggered: boolean;
  apsIntercept: boolean;
  spallCount: number;
  crewStatus: { role: string; state: CrewState }[];
  moduleDamage: string[];
  cookOff: boolean;
  turretFlyOff: boolean;
  blowoffPanels: boolean;
  fire: boolean;
  travelTime: number;
}
