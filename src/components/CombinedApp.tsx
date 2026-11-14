import { useState, useCallback } from "react";
import TankScene, { type UnifiedShotEvent } from "./TankScene";
import ReportPanel from "./ReportPanel";
import ShotLog from "./ShotLog";
import type { ImpactReport } from "../sim/types";
import { Crosshair, Layers } from "lucide-react";

export default function CombinedApp() {
  const [mode, setMode] = useState<"tactical" | "cutaway">("cutaway");
  const [report, setReport] = useState<ImpactReport | null>(null);
  const [logKey, setLogKey] = useState(0);
  const [lastEvent, setLastEvent] = useState<UnifiedShotEvent | null>(null);

  const handleShot = useCallback((e: UnifiedShotEvent) => {
    setLastEvent(e);
    setLogKey((k) => k + 1);
    // open the unified detail report when result is meaningful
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
  }, []);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-200 flex flex-col">
      <header className="border-b border-neutral-800 px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-neutral-900/80 sticky top-0 z-40">
        <div>
          <h1 className="text-lg font-black tracking-widest text-amber-500">ZIRH · BALİSTİK SİMÜLASYON</h1>
          <p className="text-[10px] text-neutral-500 tracking-wide">Modern Tank Vurma Analizi · Kesit + Taktik Görünüm</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode(mode === "cutaway" ? "tactical" : "cutaway")}
            className="px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <Layers size={15} /> {mode === "cutaway" ? "Kesit Modu" : "Taktik Modu"}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row min-h-0">
        <section className="flex-1 min-h-0 overflow-y-auto">
          {mode === "cutaway" ? (
            <TankScene onShot={handleShot} />
          ) : (
            <TacticalPlaceholder onSwitch={() => setMode("cutaway")} />
          )}
        </section>
        <aside className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-neutral-800 p-4 max-h-72 lg:max-h-none">
          <ShotLog refreshKey={logKey} />
          {lastEvent && (
            <div className="mt-3 bg-neutral-900/70 border border-neutral-800 rounded-xl p-3 text-xs space-y-1">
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

function TacticalPlaceholder({ onSwitch }: { onSwitch: () => void }) {
  return (
    <div className="p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
      <Crosshair size={48} className="text-neutral-700 mb-4" />
      <h2 className="text-xl font-bold text-neutral-300">Taktik Ateş Modu (Canvas)</h2>
      <p className="text-sm text-neutral-500 mt-2 max-w-md">
        İki tank arası canlı atış modu şu an kesit modunda yenileniyor. Kesit modunda da tüm atışlar aynı günlüğe kaydedilir.
      </p>
      <button onClick={onSwitch} className="mt-4 px-5 py-2.5 rounded-lg bg-amber-600 text-black font-semibold hover:bg-amber-500 transition-colors">
        Kesit Moduna Dön
      </button>
    </div>
  );
}
