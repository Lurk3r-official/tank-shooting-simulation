import { useEffect } from "react";
import type { ImpactReport } from "../sim/types";
import { TANK_SPECS } from "../sim/specs";

interface Props {
  report: ImpactReport;
  onClose: () => void;
}

const RESULT_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  penetrated: { label: "ZIRH DELİLDİ", color: "text-red-400", bg: "bg-red-950/40 border-red-900" },
  partial: { label: "ZIRH DİRENDİ", color: "text-emerald-400", bg: "bg-emerald-950/40 border-emerald-900" },
  ricochet: { label: "SEKME (RICOCHET)", color: "text-amber-400", bg: "bg-amber-950/40 border-amber-900" },
  intercepted: { label: "APS ÖNLEMESİ", color: "text-sky-400", bg: "bg-sky-950/40 border-sky-900" },
  blocked: { label: "ERA DURDURDU", color: "text-emerald-400", bg: "bg-emerald-950/40 border-emerald-900" },
  shockwave: { label: "ŞOK DALGASI HASARI", color: "text-orange-400", bg: "bg-orange-950/40 border-orange-900" },
  miss: { label: "ISKA", color: "text-neutral-400", bg: "bg-neutral-800/40 border-neutral-700" },
};

export default function ReportPanel({ report, onClose }: Props) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const r = RESULT_LABELS[report.result] ?? RESULT_LABELS.miss;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-neutral-900 border border-neutral-700 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-neutral-900 border-b border-neutral-800 px-6 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-lg font-black text-neutral-100 tracking-wide">BALİSTİK RAPOR</h2>
            <p className="text-xs text-neutral-500">
              {TANK_SPECS[report.shooterTank].name} → {TANK_SPECS[report.targetTank].name} · {report.ammoLabel}
            </p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-white text-sm px-3 py-1 rounded-lg hover:bg-neutral-800 transition-colors">
            Kapat (ESC)
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className={`text-center py-4 rounded-lg border ${r.bg}`}>
            <div className={`text-2xl font-black tracking-widest ${r.color}`}>{r.label}</div>
            <div className="text-xs text-neutral-400 mt-1">
              {report.zone ?? "bölge dışı"} · Gövde açısı {report.hullAngle}°
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
            {[
              ["Çarpışma Hızı", `${Math.round(report.impactSpeed)} m/s`],
              ["Çarpışma Açısı", `${report.impactAngleDeg.toFixed(1)}°`],
              ["Etkili Zırh", `${Math.round(report.effectiveArmorMm)} mm`],
              ["Ham Zırh", `${Math.round(report.rawArmorMm)} mm`],
              ["Delme Gücü", `${Math.round(report.penetrationAtImpact)} mm`],
              ["Artık Delme", `${Math.round(report.residualPenetration)} mm`],
              ["Şarapnel", `${report.spallCount} parça`],
              ["Uçuş Süresi", `${report.travelTime.toFixed(2)} sn`],
            ].map(([k, v]) => (
              <div key={k} className="bg-neutral-800/60 rounded-lg px-4 py-3">
                <div className="text-[10px] text-neutral-500 uppercase tracking-wide">{k}</div>
                <div className="text-neutral-100 font-semibold mt-0.5">{v}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className={`rounded-lg px-3 py-2.5 text-xs font-semibold ${report.eraTriggered ? "bg-orange-950/50 text-orange-300" : "bg-neutral-800/40 text-neutral-500"}`}>
              ERA {report.eraTriggered ? "TETİKLENDİ" : "PASİF"}
            </div>
            <div className={`rounded-lg px-3 py-2.5 text-xs font-semibold ${report.apsIntercept ? "bg-sky-950/50 text-sky-300" : "bg-neutral-800/40 text-neutral-500"}`}>
              APS {report.apsIntercept ? "ÖNLEDİ" : "PASİF"}
            </div>
            <div className={`rounded-lg px-3 py-2.5 text-xs font-semibold ${report.cookOff ? "bg-red-950/50 text-red-300" : "bg-neutral-800/40 text-neutral-500"}`}>
              {report.cookOff ? "MÜHİMMAT PATLADI" : "MÜHİMMAT GÜVENLİ"}
            </div>
          </div>

          {report.moduleDamage.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">Modül Hasarı</h3>
              <ul className="space-y-1">
                {report.moduleDamage.map((m, i) => (
                  <li key={i} className="text-sm text-red-300 bg-red-950/30 rounded px-3 py-1.5">{m}</li>
                ))}
              </ul>
            </div>
          )}

          {report.crewStatus.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">Mürettebat</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {report.crewStatus.map((c, i) => (
                  <div key={i} className={`rounded-lg px-3 py-2 text-center text-xs font-semibold ${
                    c.state === "dead" ? "bg-red-950/50 text-red-300" :
                    c.state === "wounded" ? "bg-amber-950/50 text-amber-300" :
                    "bg-emerald-950/40 text-emerald-300"
                  }`}>
                    {c.role}
                    <div className="text-[10px] font-normal mt-0.5">
                      {c.state === "dead" ? "Etkisiz" : c.state === "wounded" ? "Yaralı" : "Sağlıklı"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.turretFlyOff && (
            <div className="bg-red-950/50 border border-red-800 rounded-lg px-4 py-3 text-sm text-red-300 font-semibold">
              Kritik: Cook-off taretin gövdeden fırlamasına yol açtı. Araç total kayıp.
            </div>
          )}
          {report.blowoffPanels && (
            <div className="bg-orange-950/50 border border-orange-800 rounded-lg px-4 py-3 text-sm text-orange-300">
              Blow-off panelleri patladı — mühimmat enerjisi dışarıya yönlendirildi, mürettebat kısmen korundu.
            </div>
          )}
          {report.fire && !report.cookOff && (
            <div className="bg-orange-950/40 border border-orange-900 rounded-lg px-4 py-3 text-sm text-orange-300">
              Yangın çıktı! İç güvenlik tehlikeye girdi.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
