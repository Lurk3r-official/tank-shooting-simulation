import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  DESIGNER_ZONES, MATERIAL_DENSITY, LAYER_LIMITS, defaultDesign, defaultZoneDesign,
  designLayers, zoneEffectiveArmor, zoneRawArmor, designWeightIndex,
  type CustomTankDesign, type ArmorLayerChoice, type ZoneDesign,
} from "../sim/customTank";
import { MATERIAL_COLORS } from "../sim/specs";
import { effectiveArmor, ricochetThreshold } from "../sim/ballistics";
import { AMMO_SPECS, type AmmoSpec } from "../sim/specs";
import type { AmmoType, ArmorZone, LayerMaterial, TankModel } from "../sim/types";
import { X, Save, Trash2, Layers3, AlertTriangle, Plus } from "lucide-react";

const MATERIALS: { id: ArmorLayerChoice["material"]; label: string }[] = [
  { id: "steel", label: "Çelik" },
  { id: "composite", label: "Kompozit" },
  { id: "chobham", label: "Chobham" },
  { id: "du", label: "DU (Uranyum)" },
  { id: "rubber", label: "Kauçuk Astar" },
];

const BASE_MODELS: { id: TankModel; label: string }[] = [
  { id: "t90m", label: "T-90M" },
  { id: "m1a2", label: "M1A2 Abrams" },
  { id: "leopard2a7v", label: "Leopard 2A7V" },
];

const THREATS: { ammo: AmmoType; label: string; dist: number }[] = [
  { ammo: "m829a4", label: "M829A4 (800 mm)", dist: 2000 },
  { ammo: "3bm60", label: "3BM60 (740 mm)", dist: 2000 },
  { ammo: "dm63", label: "DM63 (770 mm)", dist: 2000 },
  { ammo: "m830a1", label: "M830A1 HEAT (600 mm)", dist: 2000 },
];

interface SavedTank {
  id: string;
  name: string;
  base_model: string;
  config: unknown;
}

export default function TankDesigner({ onClose }: { onClose: () => void }) {
  const [design, setDesign] = useState<CustomTankDesign>(() => defaultDesign("t90m", "Yeni Tank"));
  const [activeZone, setActiveZone] = useState<ArmorZone>("glacis");
  const [saved, setSaved] = useState<SavedTank[]>([]);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("custom_tanks").select("id, name, base_model, config").order("created_at", { ascending: false }).limit(20);
      setSaved((data as SavedTank[]) ?? []);
    })();
  }, [saveMsg]);

  const zone: ZoneDesign = design.zones[activeZone] ?? defaultZoneDesign(design.baseModel, activeZone);
  const weight = designWeightIndex(design);
  const overloaded = weight > 130;

  const updateZone = (patch: Partial<ZoneDesign>) => {
    setDesign((d) => ({
      ...d,
      zones: { ...d.zones, [activeZone]: { ...(d.zones[activeZone] ?? defaultZoneDesign(d.baseModel, activeZone)), ...patch } },
    }));
  };

  const updateLayer = (idx: number, patch: Partial<ArmorLayerChoice>) => {
    updateZone({ layers: zone.layers.map((l, i) => (i === idx ? { ...l, ...patch } : l)) });
  };

  const addLayer = () => {
    if (zone.layers.length >= LAYER_LIMITS.count) return;
    updateZone({ layers: [...zone.layers, { material: "steel", thickness: 30 }] });
  };

  const removeLayer = (idx: number) => {
    if (zone.layers.length <= 1) return;
    updateZone({ layers: zone.layers.filter((_, i) => i !== idx) });
  };

  const save = async () => {
    setSaveMsg(null);
    const { error } = await supabase.from("custom_tanks").insert({
      name: design.name.trim() || "İsimsiz Tank",
      base_model: design.baseModel,
      config: design,
    });
    setSaveMsg(error ? "Kaydedilemedi: " + error.message : `"${design.name}" kaydedildi.`);
  };

  const remove = async (id: string) => {
    await supabase.from("custom_tanks").delete().eq("id", id);
    setSaved((s) => s.filter((t) => t.id !== id));
  };

  const load = (row: SavedTank) => {
    const cfg = row.config as CustomTankDesign;
    if (cfg && cfg.zones) {
      setDesign({ ...cfg, name: cfg.name ?? row.name, baseModel: cfg.baseModel ?? (row.base_model as TankModel) });
      setSaveMsg(`"${row.name}" yüklendi.`);
    }
  };

  const threatChecks = useMemo(() =>
    THREATS.map((t) => {
      const spec: AmmoSpec = AMMO_SPECS[t.ammo];
      const pen = spec.kind === "apfsds" ? spec.penetration * 0.97 : spec.penetration;
      const eff = zoneEffectiveArmor(design, activeZone);
      const threshold = ricochetThreshold(spec.kind);
      const slopeAngle = zone.angleDeg + (activeZone === "glacis" ? 22 : activeZone === "turretFront" ? 12 : 0);
      const rico = slopeAngle >= threshold;
      return { ...t, pen: Math.round(pen), eff, rico, survives: rico || eff >= pen };
    }), [design, activeZone, zone.angleDeg]);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-neutral-900 border border-neutral-700 rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Layers3 size={20} className="text-amber-400" />
            <h2 className="text-lg font-black tracking-wide">TANK TASARIMCISI</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-neutral-800 transition-colors" title="Kapat">
            <X size={18} />
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* LEFT: editor */}
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[10px] text-neutral-500 uppercase tracking-wide">Tank adı</span>
                <input
                  value={design.name}
                  onChange={(e) => setDesign({ ...design, name: e.target.value })}
                  className="w-full mt-1 bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm"
                  placeholder="Tank adı"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-neutral-500 uppercase tracking-wide">Temel gövde</span>
                <select
                  value={design.baseModel}
                  onChange={(e) => setDesign(defaultDesign(e.target.value as TankModel, design.name))}
                  className="w-full mt-1 bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm"
                >
                  {BASE_MODELS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              </label>
            </div>

            <div>
              <span className="text-[10px] text-neutral-500 uppercase tracking-wide">Bölge seç</span>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {DESIGNER_ZONES.map(({ zone: z, label }) => (
                  <button
                    key={z}
                    onClick={() => setActiveZone(z)}
                    className={`px-2 py-2 rounded-lg text-[11px] font-semibold transition-colors ${
                      activeZone === z ? "bg-amber-600 text-black" : "bg-neutral-800 border border-neutral-700 text-neutral-300 hover:bg-neutral-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1">
                <span>Eğim açısı</span>
                <span className="text-neutral-100 font-semibold">{zone.angleDeg}°</span>
              </div>
              <input
                type="range" min={0} max={LAYER_LIMITS.angleMax} step={1}
                value={zone.angleDeg}
                onChange={(e) => updateZone({ angleDeg: Number(e.target.value) })}
                className="w-full accent-amber-600"
              />
              <p className="text-[10px] text-neutral-500 mt-1">
                Yatay zırh kalınlığını çarpar; yüksek açı sekmeye yaklaştırır (APFSDS eşiği ~72°).
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-neutral-500 uppercase tracking-wide">Zırh katmanları (dıştan içe)</span>
                <button
                  onClick={addLayer}
                  disabled={zone.layers.length >= LAYER_LIMITS.count}
                  className="text-[11px] text-amber-400 hover:text-amber-300 disabled:opacity-30 flex items-center gap-1"
                >
                  <Plus size={12} /> Katman
                </button>
              </div>
              <div className="space-y-2">
                {zone.layers.map((l, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded border" style={{ background: MATERIAL_COLORS[l.material as LayerMaterial], borderColor: "#555" }} />
                    <select
                      value={l.material}
                      onChange={(e) => updateLayer(i, { material: e.target.value as ArmorLayerChoice["material"] })}
                      className="flex-1 bg-neutral-800 border border-neutral-700 rounded-lg px-2 py-1.5 text-xs"
                    >
                      {MATERIALS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </select>
                    <input
                      type="number"
                      min={LAYER_LIMITS.min} max={LAYER_LIMITS.max}
                      value={l.thickness}
                      onChange={(e) => updateLayer(i, { thickness: Math.max(LAYER_LIMITS.min, Math.min(LAYER_LIMITS.max, Number(e.target.value) || LAYER_LIMITS.min)) })}
                      className="w-20 bg-neutral-800 border border-neutral-700 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <span className="text-[10px] text-neutral-500 w-4">mm</span>
                    <button onClick={() => removeLayer(i)} disabled={zone.layers.length <= 1} className="text-neutral-500 hover:text-red-400 disabled:opacity-20" title="Katmanı sil">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-neutral-500 mt-1.5">
                RHA çarpanları — çelik ×1.0, kompozit ×1.6, Chobham ×2.1, DU ×2.4, kauçuk ×0.35
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-800">
              <div>
                <div className={`text-xs font-semibold flex items-center gap-1.5 ${overloaded ? "text-red-400" : "text-emerald-400"}`}>
                  {overloaded && <AlertTriangle size={13} />}
                  Ağırlık endeksi: {weight}
                </div>
                <div className="text-[10px] text-neutral-500">100 = stok tank · 130+ aşırı yüklü</div>
              </div>
              <button
                onClick={save}
                className="px-4 py-2 rounded-lg bg-amber-600 text-black font-bold text-sm hover:bg-amber-500 transition-colors flex items-center gap-2"
              >
                <Save size={14} /> Kaydet
              </button>
            </div>
            {saveMsg && <div className="text-xs text-amber-300">{saveMsg}</div>}
          </div>

          {/* RIGHT: preview + threat check */}
          <div className="space-y-5">
            <CrossSectionPreview design={design} zone={activeZone} />

            <div>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">Tehdit testi — {DESIGNER_ZONES.find((z) => z.zone === activeZone)?.label}</h3>
              <div className="space-y-1.5">
                {threatChecks.map((t) => (
                  <div key={t.ammo} className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs border ${t.survives ? "bg-emerald-500/10 border-emerald-500/30" : "bg-red-500/10 border-red-500/30"}`}>
                    <span className="text-neutral-200">{t.label}</span>
                    <span className={t.survives ? "text-emerald-300 font-semibold" : "text-red-300 font-semibold"}>
                      {t.rico ? "SEKTİRİR" : `${t.eff} / ${t.pen} mm ${t.survives ? "· DURDURUR" : "· DELİNİR"}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">Kayıtlı tasarımlar</h3>
              {saved.length === 0 && <div className="text-xs text-neutral-600">Henüz kayıtlı tasarım yok.</div>}
              <div className="space-y-1.5">
                {saved.map((row) => (
                  <div key={row.id} className="flex items-center justify-between bg-neutral-800/60 border border-neutral-700/50 rounded-lg px-3 py-2 text-xs">
                    <button onClick={() => load(row)} className="text-left text-neutral-200 hover:text-amber-300 transition-colors flex-1">
                      {row.name}
                      <span className="text-neutral-500 ml-2">{row.base_model}</span>
                    </button>
                    <button onClick={() => remove(row.id)} className="text-neutral-500 hover:text-red-400" title="Sil">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CrossSectionPreview({ design, zone }: { design: CustomTankDesign; zone: ArmorZone }) {
  const layers = designLayers(design, zone);
  const angle = design.zones[zone]?.angleDeg ?? 0;
  const eff = Math.round(effectiveArmor(layers, angle));
  const rawMm = zoneRawArmor(design, zone);
  const totalWeight = layers.reduce((s, l) => s + l.thickness * MATERIAL_DENSITY[l.material as ArmorLayerChoice["material"]], 0);

  const W = 300;
  const k = 180 / Math.max(layers.reduce((s, l) => s + l.thickness, 0), 1);
  const rad = (angle * Math.PI) / 180;
  const cos = Math.max(Math.cos(rad), 0.05);

  let x = 40;
  return (
    <div>
      <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">Kesit önizleme</h3>
      <svg viewBox="0 0 340 150" className="w-full bg-neutral-950 border border-neutral-800 rounded-xl">
        {layers.map((l, i) => {
          const w = Math.max(l.thickness * k, 4);
          const el = (
            <g key={i}>
              <rect
                x={x} y={45} width={w} height={60}
                fill={MATERIAL_COLORS[l.material as LayerMaterial]}
                opacity={0.9}
                transform={`skewY(${-angle * 0.3})`} transform-origin={`${x + w / 2} 75`}
              />
              <line x1={x + w / 2} y1={110} x2={x + w / 2} y2={122} stroke="#555" strokeWidth={0.5} strokeDasharray="2 2" />
            </g>
          );
          x += w + 2;
          return el;
        })}
        <line x1={20} y1={130} x2={320} y2={130} stroke="#444" />
        <text x={20} y={143} fontSize={9} fill="#888">dış yüzey →</text>
        <text x={320} y={143} fontSize={9} fill="#888" textAnchor="end">→ iç mekan</text>
        <text x={20} y={20} fontSize={11} fill="#fbbf24" fontWeight="bold">
          Efektif: {eff} mm RHA · Ham: {rawMm} mm · Eğim: {angle}° ({(1 / cos).toFixed(2)}×)
        </text>
        <text x={20} y={34} fontSize={9} fill="#666">Göreli yüzey yükü: {Math.round(totalWeight / 7.85)} mm çelik eşdeğeri</text>
      </svg>
    </div>
  );
}
