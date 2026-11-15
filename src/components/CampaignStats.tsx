import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { X, BarChart3, Target, Flame, ShieldCheck, Wind } from "lucide-react";

interface SavedShot {
  id: string;
  ammo_label: string;
  shooter_tank: string;
  target_tank: string;
  distance: number;
  result: string;
  impact_speed: number;
  impact_angle: number;
  effective_armor: number;
  penetration: number;
  era_triggered: boolean;
  aps_intercept: boolean;
  cook_off: boolean;
}

const RESULT_META: Record<string, { t: string; c: string; bg: string }> = {
  penetrated: { t: "Delindi", c: "text-red-300", bg: "bg-red-500/20 border-red-500/40" },
  partial: { t: "Direnildi", c: "text-emerald-300", bg: "bg-emerald-500/15 border-emerald-500/40" },
  ricochet: { t: "Sekti", c: "text-amber-300", bg: "bg-amber-500/15 border-amber-500/40" },
  intercepted: { t: "APS önledi", c: "text-sky-300", bg: "bg-sky-500/15 border-sky-500/40" },
  blocked: { t: "Zırh durdurdu", c: "text-emerald-300", bg: "bg-emerald-500/15 border-emerald-500/40" },
  shockwave: { t: "Şok hasarı", c: "text-orange-300", bg: "bg-orange-500/15 border-orange-500/40" },
  miss: { t: "Iska", c: "text-neutral-400", bg: "bg-neutral-500/10 border-neutral-500/40" },
};

export default function CampaignStats({ onClose }: { onClose: () => void }) {
  const [shots, setShots] = useState<SavedShot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase
        .from("shot_reports")
        .select("id, ammo_label, shooter_tank, target_tank, distance, result, impact_speed, impact_angle, effective_armor, penetration, era_triggered, aps_intercept, cook_off")
        .order("created_at", { ascending: false })
        .limit(500);
      if (!cancelled) {
        if (err) setError(true);
        else setShots((data as SavedShot[]) ?? []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const total = shots.length;
  const hit = shots.filter((s) => s.result !== "miss").length;
  const pen = shots.filter((s) => s.result === "penetrated").length;
  const cookOffs = shots.filter((s) => s.cook_off).length;
  const apsSaves = shots.filter((s) => s.aps_intercept).length;
  const avgDist = total ? shots.reduce((a, s) => a + (s.distance || 0), 0) / total : 0;

  const byResult = Object.entries(
    shots.reduce<Record<string, number>>((acc, s) => {
      acc[s.result] = (acc[s.result] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  const byPair = Object.entries(
    shots.reduce<Record<string, { n: number; pen: number }>>((acc, s) => {
      const k = `${s.shooter_tank} → ${s.target_tank}`;
      acc[k] = acc[k] ?? { n: 0, pen: 0 };
      acc[k].n += 1;
      if (s.result === "penetrated") acc[k].pen += 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1].n - a[1].n).slice(0, 6);

  const maxResult = byResult[0]?.[1] ?? 1;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-neutral-900 border border-neutral-700 rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <BarChart3 size={20} className="text-sky-400" />
            <h2 className="text-lg font-black tracking-wide">KAMPANYA İSTATİSTİKLERİ</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-neutral-800 transition-colors" title="Kapat">
            <X size={18} />
          </button>
        </div>

        {loading && <div className="py-12 text-center text-sm text-neutral-500">Yükleniyor...</div>}
        {error && !loading && (
          <div className="py-12 text-center text-sm text-red-400">Veritabanına ulaşılamadı. Bağlantıyı kontrol edin.</div>
        )}

        {!loading && !error && (
          total === 0 ? (
            <div className="py-12 text-center text-sm text-neutral-500">Henüz atış kaydı yok. Ateş edip istatistik biriktirin.</div>
          ) : (
            <div className="space-y-6">
              {/* headline numbers */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { icon: <Target size={14} />, label: "Toplam atış", value: String(total), color: "text-neutral-100" },
                  { icon: <Target size={14} />, label: "İsabet oranı", value: `${Math.round((hit / total) * 100)}%`, color: "text-sky-300" },
                  { icon: <Flame size={14} />, label: "Delme / cook-off", value: `${pen} / ${cookOffs}`, color: "text-red-300" },
                  { icon: <ShieldCheck size={14} />, label: "APS kurtarışı", value: String(apsSaves), color: "text-emerald-300" },
                ].map((c) => (
                  <div key={c.label} className="bg-neutral-800/60 border border-neutral-700/60 rounded-xl px-4 py-3">
                    <div className="text-[10px] text-neutral-500 uppercase tracking-wide flex items-center gap-1">{c.icon} {c.label}</div>
                    <div className={`text-2xl font-black mt-1 ${c.color}`}>{c.value}</div>
                  </div>
                ))}
              </div>

              {/* result distribution */}
              <div>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">Sonuç dağılımı</h3>
                <div className="space-y-1.5">
                  {byResult.map(([k, n]) => {
                    const meta = RESULT_META[k] ?? { t: k, c: "text-neutral-300", bg: "bg-neutral-500/10" };
                    return (
                      <div key={k} className="flex items-center gap-3 text-xs">
                        <span className={`w-28 text-right ${meta.c} font-semibold`}>{meta.t}</span>
                        <div className="flex-1 h-4 bg-neutral-800 rounded overflow-hidden">
                          <div className={`h-full ${meta.bg} border-r-2 border-neutral-600`} style={{ width: `${(n / maxResult) * 100}%` }} />
                        </div>
                        <span className="w-8 text-neutral-400">{n}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* matchup table */}
              <div>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">Eşleşme tablosu</h3>
                <div className="overflow-hidden rounded-xl border border-neutral-700/60">
                  <table className="w-full text-xs">
                    <thead className="bg-neutral-800/70 text-neutral-400">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">Eşleşme</th>
                        <th className="text-right px-3 py-2 font-semibold">Atış</th>
                        <th className="text-right px-3 py-2 font-semibold">Delme</th>
                        <th className="text-right px-3 py-2 font-semibold">Delme %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byPair.map(([k, v]) => (
                        <tr key={k} className="border-t border-neutral-800">
                          <td className="px-3 py-2 text-neutral-200 font-medium">{k}</td>
                          <td className="px-3 py-2 text-right text-neutral-400">{v.n}</td>
                          <td className="px-3 py-2 text-right text-red-300">{v.pen}</td>
                          <td className="px-3 py-2 text-right text-neutral-100 font-semibold">{Math.round((v.pen / v.n) * 100)}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="text-[11px] text-neutral-500 flex items-center gap-1.5">
                <Wind size={11} /> Ortalama angajman mesafesi: {Math.round(avgDist)} m · Son {total} atış üzerinden
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
