import { useState, useCallback } from "react";
import TankScene, { type UnifiedShotEvent } from "./TankScene";
import TankScene3D from "./TankScene3D";
import SimCanvas from "./SimCanvas";
import ReportPanel from "./ReportPanel";
import ShotLog from "./ShotLog";
import CampaignStats from "./CampaignStats";
import TankDesigner from "./TankDesigner";
import type { ImpactReport } from "../sim/types";
import { AMMO_SPECS, TANK_SPECS } from "../sim/specs";
import type { AmmoType, EnvState, TankModel, ViewMode } from "../sim/types";
import { sfx, setMuted } from "../lib/audio";
import {
  Crosshair, Layers, Radar, Shield, Cpu, Mountain, Thermometer,
  Droplets, Wind, RotateCw, Flame, Volume2, VolumeX, BarChart3, Wrench, Box,
} from "lucide-react";

const ALL_TANKS: TankModel[] = ["m1a2", "t90m", "leopard2a7v"];

export default function CombinedApp() {
  const [mode, setMode] = useState<"tactical" | "cutaway" | "3d">("cutaway");
  const [showStats, setShowStats] = useState(false);
  const [showDesigner, setShowDesigner] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [report, setReport] = useState<ImpactReport | null>(null);
  const [logKey, setLogKey] = useState(0);
  const [lastEvent, setLastEvent] = useState<UnifiedShotEvent | null>(null);

  // tactical-mode controls
  const [shooterTank, setShooterTank] = useState<TankModel>("m1a2");
  const [targetTank, setTargetTank] = useState<TankModel>("t90m");
  const [ammo, setAmmo] = useState<AmmoType>("m829a4");
  const [view, setView] = useState<ViewMode>("side");
  const [fcsEnabled, setFcsEnabled] = useState(true);
  const [apsEnabled, setApsEnabled] = useState(true);
  const [env, setEnv] = useState<EnvState>({
    distance: 1500,
    gunElevation: 2,
    hullAngle: 0,
    weather: { windSpeed: 5, temperature: 15, humidity: 50, altitude: 100 },
  });

  const bumpLog = useCallback(() => setLogKey((k) => k + 1), []);

  const handleShot = useCallback((e: UnifiedShotEvent) => {
    setLastEvent(e);
    bumpLog();
    if (e.result === "penetrated" || e.result === "partial" || e.result === "ricochet" || e.result === "intercepted") {
      const map: Record<string, ImpactReport["result"]> = {
        penetrated: "penetrated", partial: "partial", ricochet: "ricochet",
        intercepted: "intercepted", blocked: "blocked", shockwave: "blocked", miss: "miss",
      };
      setReport({
        ammo: "m829a4",
        ammoLabel: e.ammoLabel,
        shooterTank: "m1a2",
        targetTank: e.targetTank.toLowerCase().includes("t-90") ? "t90m" : e.targetTank.toLowerCase().includes("leopard") ? "leopard2a7v" : "m1a2",
        hullAngle: 0,
        impactSpeed: e.impactSpeed,
        impactAngleDeg: e.impactAngleDeg,
        effectiveArmorMm: e.effectiveArmorMm,
        rawArmorMm: e.effectiveArmorMm,
        penetrationAtImpact: e.penetration,
        zone: null,
        result: map[e.result] ?? "partial",
        residualPenetration: 0,
        eraTriggered: e.eraTriggered,
        apsIntercept: e.apsIntercept,
        spallCount: 0,
        crewStatus: e.crewStatus.map((c) => ({
          role: c.role,
          state: c.state === "ölü" ? "dead" : c.state === "yaralı" ? "wounded" : "healthy",
        })),
        moduleDamage: e.moduleDamage,
        cookOff: e.cookOff,
        turretFlyOff: false,
        blowoffPanels: false,
        fire: e.cookOff,
        travelTime: 0,
      });
    }
  }, [bumpLog]);

  const handleTacticalReport = useCallback((r: ImpactReport) => {
    setReport(r);
    bumpLog();
  }, [bumpLog]);

  const changeShooter = (t: TankModel) => {
    setShooterTank(t);
    const opts = TANK_SPECS[t].ammoOptions;
    if (!opts.includes(ammo)) setAmmo(opts[0]);
    if (t === targetTank) setTargetTank(ALL_TANKS.find((x) => x !== t)!);
  };

  const changeTarget = (t: TankModel) => {
    setTargetTank(t);
    if (t === shooterTank) setShooterTank(ALL_TANKS.find((x) => x !== t)!);
  };

  const targetSpec = TANK_SPECS[targetTank];

  const sliders = [
    { icon: <Mountain size={12} />, label: "Mesafe", value: env.distance, unit: " m", min: 100, max: 4000, step: 50, set: (v: number) => setEnv({ ...env, distance: v }) },
    { icon: <Wind size={12} />, label: "Rüzgar (+sağa / -sola)", value: env.weather.windSpeed, unit: " m/s", min: -20, max: 20, step: 1, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, windSpeed: v } }) },
    { icon: <Thermometer size={12} />, label: "Sıcaklık", value: env.weather.temperature, unit: "°C", min: -30, max: 50, step: 1, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, temperature: v } }) },
    { icon: <Droplets size={12} />, label: "Nem", value: env.weather.humidity, unit: "%", min: 0, max: 100, step: 5, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, humidity: v } }) },
    { icon: <Mountain size={12} />, label: "Rakım", value: env.weather.altitude, unit: " m", min: 0, max: 5000, step: 100, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, altitude: v } }) },
    { icon: <RotateCw size={12} />, label: "Hedef Gövde Açısı", value: env.hullAngle, unit: "°", min: 0, max: 180, step: 5, set: (v: number) => setEnv({ ...env, hullAngle: v }) },
  ];

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 flex flex-col">
      <header className="border-b border-neutral-800 px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-neutral-900/80 sticky top-0 z-40">
        <div>
          <h1 className="text-lg font-black tracking-widest text-amber-500">ZIRH · BALİSTİK SİMÜLASYON</h1>
          <p className="text-[10px] text-neutral-500 tracking-wide">Modern Tank Vurma Analizi · Kesit + Taktik Görünüm</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setMutedState(!muted); setMuted(!muted); }}
            className="px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-sm transition-colors flex items-center gap-2"
            title={muted ? "Sesi aç" : "Sesi kapat"}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            onClick={() => setShowDesigner(true)}
            className="px-4 py-2 rounded-lg bg-neutral-800 border border-neutral-700 text-neutral-300 hover:bg-neutral-700 text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <Wrench size={15} /> Tasarımcı
          </button>
          <button
            onClick={() => setShowStats(!showStats)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${showStats ? "bg-sky-600/20 border border-sky-600 text-sky-300" : "bg-neutral-800 border border-neutral-700 text-neutral-300 hover:bg-neutral-700"}`}
          >
            <BarChart3 size={15} /> Kampanya
          </button>
          <button
            onClick={() => setMode("3d")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${mode === "3d" ? "bg-emerald-600/20 border border-emerald-600 text-emerald-300" : "bg-neutral-800 border border-neutral-700 text-neutral-300 hover:bg-neutral-700"}`}
          >
            <Box size={15} /> 3D
          </button>
          <button
            onClick={() => setMode(mode === "cutaway" ? "tactical" : "cutaway")}
            className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <Layers size={15} /> {mode === "cutaway" ? "Kesit Modu" : "Taktik Modu"}
          </button>
        </div>
      </header>

      {showDesigner && <TankDesigner onClose={() => setShowDesigner(false)} />}

      {showStats && <CampaignStats onClose={() => setShowStats(false)} />}

      <main className="flex-1 flex flex-col lg:flex-row min-h-0">
        {mode === "tactical" && (
          <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-neutral-800 bg-neutral-900/60 p-4 space-y-4 overflow-y-auto max-h-[40vh] lg:max-h-none">
            <section>
              <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Flame size={12} /> Ateş Eden Tank
              </h3>
              <div className="space-y-2">
                {ALL_TANKS.map((t) => (
                  <button
                    key={t}
                    onClick={() => changeShooter(t)}
                    className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors text-left ${
                      shooterTank === t ? "bg-amber-600/20 border border-amber-600 text-amber-300" : "bg-neutral-800 border border-neutral-700 text-neutral-400 hover:bg-neutral-700"
                    }`}
                  >
                    {TANK_SPECS[t].name}
                    <div className="text-[10px] font-normal opacity-70">{TANK_SPECS[t].nation} · {TANK_SPECS[t].crew.length} kişi</div>
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">Mühimmat</h3>
              <div className="space-y-2">
                {TANK_SPECS[shooterTank].ammoOptions.map((a) => {
                  const s = AMMO_SPECS[a];
                  return (
                    <button
                      key={a}
                      onClick={() => setAmmo(a)}
                      className={`w-full px-3 py-2.5 rounded-lg text-left text-xs transition-colors ${
                        ammo === a ? "bg-sky-600/20 border border-sky-600 text-sky-200" : "bg-neutral-800 border border-neutral-700 text-neutral-400 hover:bg-neutral-700"
                      }`}
                    >
                      <div className="font-semibold">{s.label}</div>
                      <div className="text-[10px] opacity-70 mt-0.5">{s.muzzleVelocity} m/s · {s.penetration} mm RHA</div>
                    </button>
                  );
                })}
              </div>
            </section>
            <section>
              <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Shield size={12} /> Hedef Tank
              </h3>
              <div className="space-y-2">
                {ALL_TANKS.map((t) => (
                  <button
                    key={t}
                    onClick={() => changeTarget(t)}
                    className={`w-full px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors text-left ${
                      targetTank === t ? "bg-red-600/20 border border-red-600 text-red-300" : "bg-neutral-800 border border-neutral-700 text-neutral-400 hover:bg-neutral-700"
                    }`}
                  >
                    {TANK_SPECS[t].name}
                    <div className="text-[10px] font-normal opacity-70">
                      {TANK_SPECS[t].aps ? TANK_SPECS[t].aps : "APS yok"} · {TANK_SPECS[t].turretFlyOff ? "karusel" : "blow-off"}
                    </div>
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Radar size={12} /> Savunma & Kontrol
              </h3>
              <label className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs ${apsEnabled && targetSpec.aps ? "bg-sky-600/15 text-sky-300" : "bg-neutral-800 text-neutral-500"} ${targetSpec.aps ? "cursor-pointer" : "opacity-50"}`}>
                <span>{targetSpec.aps ?? "APS mevcut değil"}</span>
                <input
                  type="checkbox"
                  checked={apsEnabled && !!targetSpec.aps}
                  disabled={!targetSpec.aps}
                  onChange={(e) => setApsEnabled(e.target.checked)}
                  className="accent-sky-500"
                />
              </label>
              <label className="flex items-center justify-between px-3 py-2 rounded-lg text-xs mt-2 bg-neutral-800 text-neutral-400">
                <span className="flex items-center gap-1.5"><Cpu size={12} /> FCS (otomatik nişan)</span>
                <input type="checkbox" checked={fcsEnabled} onChange={(e) => setFcsEnabled(e.target.checked)} className="accent-cyan-500" />
              </label>
              <label className="flex items-center justify-between px-3 py-2 rounded-lg text-xs mt-2 bg-neutral-800 text-neutral-400">
                Görünüm: {view === "side" ? "Yandan" : "Üstten"}
                <button onClick={() => setView(view === "side" ? "top" : "side")} className="text-amber-400 hover:text-amber-300 text-xs font-semibold">Değiştir</button>
              </label>
            </section>
            <section className="space-y-3">
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Çevresel Faktörler</h3>
              {sliders.map((c) => (
                <div key={c.label}>
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 mb-1">
                    {c.icon}
                    <span>{c.label}: <span className="text-neutral-200 font-semibold">{c.value}{c.unit}</span></span>
                  </div>
                  <input
                    type="range"
                    min={c.min}
                    max={c.max}
                    step={c.step}
                    value={c.value}
                    onChange={(e) => c.set(Number(e.target.value))}
                    className="w-full accent-amber-600"
                  />
                </div>
              ))}
            </section>
          </aside>
        )}

        <section className="flex-1 min-h-0 overflow-y-auto">
          {mode === "3d" ? (
            <TankScene3D onShot={handleShot} />
          ) : mode === "cutaway" ? (
            <TankScene onShot={handleShot} />
          ) : (
            <div className="flex flex-col h-full">
              <div className="flex-1 p-4 min-h-[380px]">
                <SimCanvas
                  env={env}
                  ammo={ammo}
                  shooterTank={shooterTank}
                  targetTank={targetTank}
                  apsEnabled={apsEnabled && !!targetSpec.aps}
                  eraEnabled
                  fcsEnabled={fcsEnabled}
                  view={view}
                  onReport={handleTacticalReport}
                />
              </div>
              <div className="px-4 pb-4">
                <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl px-4 py-3 text-xs text-neutral-400 flex items-center gap-2">
                  <Crosshair size={14} className="text-amber-500" />
                  Hedef tankın üzerine tıklayarak nişan alıp ateş edin. Yaklaşan mermi için yavaş çekim devreye girer.
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-neutral-800 p-4 flex flex-col gap-3 max-h-72 lg:max-h-none overflow-y-auto">
          <ShotLog refreshKey={logKey} />
          {lastEvent && (
            <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-3 text-xs space-y-1">
              <div className="font-semibold text-neutral-300">Son atış özeti</div>
              <div className="text-neutral-400">{lastEvent.ammoLabel} → {lastEvent.targetTank}</div>
              <div className="text-neutral-500">Çarpışma hızı: {Math.round(lastEvent.impactSpeed)} m/s · Etkin zırh: {Math.round(lastEvent.effectiveArmorMm)} mm</div>
            </div>
          )}
        </aside>
      </main>

      {report && <ReportPanel report={report} onClose={() => setReport(null)} />}
    </div>
  );
}
