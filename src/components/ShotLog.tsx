import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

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

const RESULT_TR: Record<string, { t: string; c: string }> = {
  penetrated: { t: "Delildi", c: "text-red-400" },
  partial: { t: "Direnildi", c: "text-emerald-400" },
  ricochet: { t: "Sekti", c: "text-amber-400" },
  intercepted: { t: "APS önledi", c: "text-sky-400" },
  blocked: { t: "ERA durdurdu", c: "text-emerald-400" },
  shockwave: { t: "Şok hasarı", c: "text-orange-400" },
  miss: { t: "Iska", c: "text-neutral-500" },
};

export default function ShotLog({ refreshKey }: { refreshKey: number }) {
  const [shots, setShots] = useState<SavedShot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("shot_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40);
      if (!cancelled && !error && data) setShots(data as SavedShot[]);
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const clear = async () => {
    await supabase.from("shot_reports").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    setShots([]);
  };

  return (
    <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-4 flex flex-col min-h-0">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Atış Günlüğü</h3>
        {shots.length > 0 && (
          <button onClick={clear} className="text-[10px] text-neutral-500 hover:text-red-400 transition-colors">Temizle</button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
        {loading && <div className="text-xs text-neutral-600 py-4 text-center">Yükleniyor...</div>}
        {!loading && shots.length === 0 && (
          <div className="text-xs text-neutral-600 py-4 text-center">Henüz atış yok. Hedefe tıklayın veya ATEŞ'e basın.</div>
        )}
        {shots.map((s) => {
          const r = RESULT_TR[s.result] ?? { t: s.result, c: "text-neutral-400" };
          return (
            <div key={s.id} className="bg-neutral-800/50 rounded-lg px-3 py-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-neutral-300 font-medium truncate">{s.ammo_label}</span>
                <span className={`font-semibold whitespace-nowrap ${r.c}`}>{r.t}</span>
              </div>
              <div className="text-neutral-500 mt-0.5 flex flex-wrap gap-x-2.5">
                <span>{s.shooter_tank.toUpperCase()}→{s.target_tank.toUpperCase()}</span>
                <span>{Math.round(s.distance)} m</span>
                <span>{Math.round(s.impact_speed)} m/s</span>
                <span>{s.impact_angle.toFixed(0)}°</span>
                <span>{Math.round(s.effective_armor)}/{Math.round(s.penetration)} mm</span>
                {s.era_triggered && <span className="text-orange-400">ERA</span>}
                {s.aps_intercept && <span className="text-sky-400">APS</span>}
                {s.cook_off && <span className="text-red-400">COOK-OFF</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
