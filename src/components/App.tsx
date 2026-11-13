import { useCallback, useState } from "react";
import SimCanvas from "./SimCanvas";
import ReportPanel from "./ReportPanel";
import ShotLog from "./ShotLog";
import { AMMO_SPECS, TANK_SPECS } from "../sim/specs";
import { impactSpeedAtDistance, penetrationAtDistance, timeOfFlight, solveElevation, windDriftMeters } from "../sim/ballistics";
import type { AmmoType, EnvState, ImpactReport, TankModel, ViewMode } from "../sim/types";
import { Crosshair, Layers, Radar, Shield, Cpu, Mountain, Thermometer, Droplets, Wind, RotateCw, Flame } from "lucide-react";

const ALL_TANKS: TankModel[] = ["m1a2", "t90m", "leopard2a7v"];

export default function App() {
  const [shooterTank, setShooterTank] = useState<TankModel>("m1a2");
  const [targetTank, setTargetTank] = useState<TankModel>("t90m");
  const [ammo, setAmmo] = useState<AmmoType>("m829a4");
  const [view, setView] = useState<ViewMode>("side");
  const [fcsEnabled, setFcsEnabled] = useState(true);
  const [apsEnabled, setApsEnabled] = useState(true);
  const [eraEnabled] = useState(true);
  const [report, setReport] = useState<ImpactReport | null>(null);
  const [logKey, setLogKey] = useState(0);
  const [env, setEnv] = useState<EnvState>({
    distance: 1500,
    gunElevation: 2,
    hullAngle: 0,
    weather: { windSpeed: 5, temperature: 15, humidity: 50, altitude: 100 },
  });

  const ammoSpec = AMMO_SPECS[ammo];
  const targetSpec = TANK_SPECS[targetTank];
  const penAtDist = penetrationAtDistance(ammo, env.distance, env.weather);
  const tof = timeOfFlight(env, ammo);
  const impactSpeed = impactSpeedAtDistance(ammo, env.distance, env.weather);
  const fcsElevation = solveElevation(env, ammo);
  const drift = windDriftMeters(env, ammo);
  const effectiveElevation = fcsEnabled ? fcsElevation : env.gunElevation;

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

  const fire = useCallback(() => {
    window.dispatchEvent(new Event("tank-sim-fire"));
  }, []);

  const handleReport = useCallback((r: ImpactReport) => {
    setReport(r);
    setLogKey((k) => k + 1);
  }, []);

  const sliders = [
    { icon: <Mountain size={12} />, label: "Mesafe", value: env.distance, unit: " m", min: 100, max: 4000, step: 50, set: (v: number) => setEnv({ ...env, distance: v }) },
    { icon: <Wind size={12} />, label: "Rüzgar (+sağa / -sola)", value: env.weather.windSpeed, unit: " m/s", min: -20, max: 20, step: 1, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, windSpeed: v } }) },
    { icon: <Thermometer size={12} />, label: "Sıcaklık", value: env.weather.temperature, unit: "°C", min: -30, max: 50, step: 1, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, temperature: v } }) },
    { icon: <Droplets size={12} />, label: "Nem", value: env.weather.humidity, unit: "%", min: 0, max: 100, step: 5, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, humidity: v } }) },
    { icon: <Mountain size={12} />, label: "Rakım", value: env.weather.altitude, unit: " m", min: 0, max: 5000, step: 100, set: (v: number) => setEnv({ ...env, weather: { ...env.weather, altitude: v } }) },
    { icon: <Crosshair size={12} />, label: `Namlu Açısı (manuel)${fcsEnabled ? " — FCS yönetiyor" : ""}`, value: env.gunElevation, unit: "°", min: -5, max: 20, step: 0.5, set: (v: number) => setEnv({ ...env, gunElevation: v }), disabled: fcsEnabled },
    { icon: <RotateCw size={12} />, label: "Hedef Gövde Açısı", value: env.hullAngle, unit: "°", min: 0, max: 180, step: 5, set: (v: number) => setEnv({ ...env, hullAngle: v }) },
  ];

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 flex flex-col">
      <header className="border-b border-neutral-800 px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-neutral-900/80">
        <div>
          <h1 className="text-lg font-black tracking-widest text-amber-500">ZIRH v2.0 · BALİSTİK SİMÜLASYON</h1>
          <p className="text-[10px] text-neutral-500 tracking-wide">Modern Tank Vurma Analizi · FCS · ERA · APS · Cook-off</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFcsEnabled(!fcsEnabled)}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${fcsEnabled ? "bg-cyan-600/20 border border-cyan-600 text-cyan-300" : "bg-neutral-800 border border-neutral-700 text-neutral-400"}`}
          >
            <Cpu size={15} /> FCS {fcsEnabled ? "AÇIK" : "KAPALI"}
          </button>
          <button
            onClick={() => setView(view === "side" ? "top" : "side")}
            className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <Layers size={15} /> {view === "side" ? "Yandan" : "Üstten"}
          </button>
          <button
            onClick={fire}
            className="px-6 py-2 rounded-lg bg-red-700 hover:bg-red-600 text-sm font-black tracking-wider transition-colors flex items-center gap-2"
          >
            <Crosshair size={15} /> ATEŞ
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left panel: shooter */}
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
            <p className="text-[10px] text-neutral-500 mt-2 leading-relaxed">{ammoSpec.description}</p>
          </section>
        </aside>

        {/* Center: canvas */}
        <main className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 p-4 min-h-[380px]">
            <SimCanvas
              env={env}
              ammo={ammo}
              shooterTank={shooterTank}
              targetTank={targetTank}
              apsEnabled={apsEnabled && !!targetSpec.aps}
              eraEnabled={eraEnabled}
              fcsEnabled={fcsEnabled}
              view={view}
              onReport={handleReport}
            />
          </div>
          {/* Readout strip */}
          <div className="px-4 pb-4">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-[11px]">
              {[
                ["Delme (bu mesafe)", `${Math.round(penAtDist)} mm RHA`],
                ["Çarpışma Hızı", `${Math.round(impactSpeed)} m/s`],
                ["Uçuş Süresi", `${tof.toFixed(2)} sn`],
                ["FCS Namlu Açısı", fcsEnabled ? `${fcsElevation.toFixed(2)}°` : `${env.gunElevation.toFixed(1)}° (manuel)`],
                ["Rüzgar Sapması", `${drift >= 0 ? "+" : ""}${drift.toFixed(1)} m`],
                ["Efektif Namlu", `${effectiveElevation.toFixed(2)}°`],
              ].map(([k, v]) => (
                <div key={k} className="bg-neutral-900/70 border border-neutral-800 rounded-lg px-3 py-2">
                  <div className="text-neutral-500 text-[10px] uppercase tracking-wide">{k}</div>
                  <div className="text-neutral-100 font-semibold mt-0.5">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </main>

        {/* Right panel: target + env */}
        <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-neutral-800 bg-neutral-900/60 p-4 space-y-4 overflow-y-auto max-h-[40vh] lg:max-h-none">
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
              <Radar size={12} /> Savunma Sistemleri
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
            <label className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs mt-2 ${eraEnabled ? "bg-orange-600/15 text-orange-300" : "bg-neutral-800 text-neutral-500"}`}>
              Relikt ERA (hedef)
              <input type="checkbox" checked={eraEnabled} readOnly className="accent-orange-500" />
            </label>
            <p className="text-[10px] text-neutral-500 mt-2 leading-relaxed">{targetSpec.apsDescription}</p>
          </section>

          <section className="space-y-3">
            <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Çevresel Faktörler</h3>
            {sliders.map((c) => (
              <div key={c.label} className={c.disabled ? "opacity-40" : ""}>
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
                  disabled={c.disabled}
                  onChange={(e) => c.set(Number(e.target.value))}
                  className="w-full accent-amber-600"
                />
              </div>
            ))}
          </section>
        </aside>
      </div>

      <div className="border-t border-neutral-800 p-4 lg:pl-80 lg:pr-80">
        <div className="h-48">
          <ShotLog refreshKey={logKey} />
        </div>
      </div>

      {report && <ReportPanel report={report} onClose={() => setReport(null)} />}
    </div>
  );
}
