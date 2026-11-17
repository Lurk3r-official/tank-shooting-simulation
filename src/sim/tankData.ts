export type Det = [string, number, number, number, number, number, number, string, number?, number?, string?];

export interface TankDesc {
  origin: string;
  year: string;
  mass: string;
  gun: string;
  design: string;
  weakSpots: string[];
  strongPoints: string[];
}

export interface TankDef {
  n: string; L: number; W: number; H: number;
  x: number; l: number; tw: number; th: number;
  wg: number; mw: number; bl: number; bw: number; g: number; gd: number;
  w: number; wr?: number; sk?: number; cg?: number; fu?: number; ef?: number; dr?: number; um?: number; cap?: number;
  cr: number; am: number[]; vent?: number; era: number; aps: number; e0: number; a0: number;
  zn?: Record<number, string>;
  k: number[]; h: number[];
  lc: [string, number, string];
  tp?: [number, number][]; sp?: [number, number][];
  nf?: number; fl?: number; s0?: number; s1?: number; ext?: number;
  hp?: [number, number][]; hd?: Det[]; td?: Det[];
  desc?: TankDesc;
}

export const TANKS: TankDef[] = [
  {
    n: "M1A2 SEPv3 Abrams", L: 7.93, W: 3.66, H: 1.55, x: 2.4, l: 5.2, tw: 3.3, th: 0.95, wg: 1.1, mw: 0.9, bl: 1.5, bw: 2.8, g: 4.6, gd: 0.17, w: 7,
    sk: 1, cr: 4, am: [4], vent: 1, era: 0, aps: 1, e0: 0, a0: 0,
    k: [950, 950, 800, 150, 60, 120, 50, 350, 45, 35], h: [1340, 1340, 1200, 300, 100, 150, 80, 500, 45, 35],
    lc: ["#1D9E75", 70, "Kompozit"],
    desc: {
      origin: "ABD", year: "1992 (SEPv3: 2020)", mass: "66.8 ton", gun: "120 mm M256 (L44) yivsiz top",
      design: "Abrams, Boeing ve General Dynamics tarafından Soğuk Savaş döneminde tasarlandı. Zırhı fakir uranyum (DU) katmanlı Chobham kompozittir. Motor önünde değil, arkada; mürettebat 4 kişidir. Mühimmat kule arkasında izole bölmede saklanır, patlama panelleri kuleyi fırlamaktan korur. AGT-1500 gaz türbini yüksek yakıt tüketimiyle bilinir.",
      weakSpots: ["Kule yanağı (mantlet dışı) — DU zırhı daha ince", "Gövde yanı — 70 mm RHA, KE'ye karşı çok zayıf", "Kule tavanı — top saldırısına açık", "Motor havalandırma ızgaraları — HEAT jeti içeri sızabilir", "Sürücü vizörü — gövde önünde zayıf nokta"],
      strongPoints: ["Kule önü ~950 mm KE / ~1340 mm HEAT — dünyanın en kalın kompozit zırhı", "Mühimmat patlama panelleri (blow-off) — kule fırlamasını engeller", "Trophy APS (SEPv3'te opsiyonel)", "Zayıflatılmış uranyum zırhı yoğunluğu yüksek, KE'ye dirençli"],
    },
    tp: [[0, 0.45], [1.1, 1.65], [3.6, 1.65], [3.6, 1.4], [5.2, 1.4]],
    sp: [[0, 0], [0.5, 0.7], [1.2, 0.95], [3.7, 0.95], [3.7, 0.8], [5.2, 0.8]],
    nf: 0.95, fl: 0.5, s0: 0.9, s1: 0.5, ext: 7.9,
    hd: [
      ["b", 0, 0.7, -1.83, -1.2, 0.8, 1.25, "d", 1],
      ["o", 0.7, 1.3, -0.35, 0.35, 1.55, 1.7, "d"],
      ["g", 0.95, 7.4, -1.83, -1.8, 0.35, 1.25, "d", 1, 12, "u"],
      ["g", 7.8, 7.9, -1.3, 1.3, 0.8, 1.45, "d", 0, 5, "z"],
      ["g", 6.2, 7.8, -1, 1, 1.5, 1.55, "d", 0, 6, "y"],
    ],
    td: [
      ["o", 5.35, 5.95, -1.15, -0.55, 2.5, 2.65, "d"],
      ["b", 5.45, 5.85, -0.95, -0.75, 2.65, 2.95, "c"],
      ["o", 5.3, 5.8, 0.45, 0.95, 2.5, 2.6, "d"],
      ["b", 4.7, 5.4, 0.6, 0.68, 2.6, 2.7, "c"],
      ["b", 3.5, 4, -0.95, -0.45, 2.5, 2.75, "d"],
      ["b", 3.1, 3.5, -1.75, -1.55, 2.1, 2.4, "c", 1],
      ["b", 7.2, 7.7, -1.3, 1.3, 1.9, 2.4, "d"],
    ],
  },
  {
    n: "T-90M Proryv", L: 6.68, W: 3.78, H: 1.45, x: 2.2, l: 4.4, tw: 3, th: 0.85, wg: 1, mw: 0.7, bl: 1, bw: 2.4, g: 4.9, gd: 0.16, w: 6,
    sk: 1, cg: 1, fu: 1, cr: 3, am: [3, 6, 7], vent: 0, era: 1, aps: 1, e0: 1, a0: 1,
    k: [850, 830, 880, 120, 80, 140, 50, 300, 45, 35], h: [1350, 1350, 1250, 280, 90, 130, 60, 450, 45, 35],
    lc: ["#7F77DD", 66, "Kompozit"],
    desc: {
      origin: "Rusya", year: "2020", mass: "46.5 ton", gun: "125 mm 2A46M-5 yivsiz top",
      design: "T-90M, T-72 serisinin evrimudur. Düşük silhouette, 3 kişilik mürettebat, karusel otomatik doldurucu. Relikt reaktif zırhı (ERA) KE ve HEAT tehditlerini azaltır. Arena-M APS opsiyoneldir. Motor arkada, mühimmat gövde içi karuselde — bu nedenle delinme durumunda kule fırlaması riski yüksektir.",
      weakSpots: ["Karusel mühimmat — delinirse kule fırlar (vent yok)", "Kule boynu — zayıf bölge, mantlet ile kule yanağı arası", "Gövde yanı — 80 mm, çok ince", "Sürücü vizörü — optik blok zayıf nokta", "Kule tavanı — top saldırı füzyelerine açık"],
      strongPoints: ["Relikt ERA — KE'yi %20-30 azaltır, HEAT'i %60+ azaltır", "Düşük profil — hedef alanı küçük", "Arena-M APS (opsiyonel)", "3 kişilik mürettebat — kayıp riski az"],
    },
    tp: [[0, 0.35], [0.8, 1.1], [1.6, 1.5], [3.4, 1.5], [3.4, 1.25], [4.4, 1.25]],
    sp: [[0, 0], [0.4, 0.6], [1, 0.85], [3.4, 0.85], [3.4, 0.7], [4.4, 0.7]],
    nf: 0.85, fl: 0.7, s0: 0.7, s1: 0.4, ext: 6.9,
    hd: [
      ["b", 0.7, 6.5, -1.89, -1.6, 0.3, 1.35, "b", 1],
      ["b", 0, 1.1, -1.89, -1, 0.9, 1.3, "b", 1],
      ["b", 3.4, 6.2, -1.85, -1.4, 1.35, 1.65, "c"],
      ["b", 6.4, 6.9, -1, 1, 1.35, 1.55, "c"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.45, 1.58, "d"],
    ],
    td: [
      ["g", 2.8, 4.8, -1.3, 1.3, 2, 2.35, "d", 0, 9, "y"],
      ["o", 4.8, 5.4, 0.35, 0.95, 2.2, 2.35, "d"],
      ["b", 4.95, 5.25, 0.5, 0.8, 2.35, 2.7, "c"],
      ["o", 4.5, 5, -0.95, -0.45, 2.2, 2.3, "d"],
      ["b", 2.8, 3.2, -1.6, -1.45, 1.9, 2.2, "c", 1],
      ["b", 5.9, 6.6, -1.1, 1.1, 1.45, 2, "b"],
    ],
  },
  {
    n: "Merkava Mk4", L: 7.6, W: 3.72, H: 1.6, x: 4, l: 3.7, tw: 3, th: 0.9, wg: 1.1, mw: 0.8, bl: 1.4, bw: 2.8, g: 5, gd: 0.17, w: 6,
    sk: 1, ef: 1, cr: 4, am: [5], vent: 1, era: 0, aps: 1, e0: 0, a0: 1,
    zn: { 2: "Gövde önü (motor)", 5: "Arka gövde ve kapı" },
    k: [520, 500, 450, 160, 70, 100, 60, 400, 45, 35], h: [900, 900, 900, 300, 100, 110, 70, 550, 45, 35],
    lc: ["#378ADD", 40, "Modüler kompozit"],
    desc: {
      origin: "İsrail", year: "2004", mass: "65 ton", gun: "120 mm MG253 (L44) yivsiz top",
      design: "Merkava'nın en belirgin özelliği motorun önde olmasıdır. Motor bloğu ek zırh görevi görür, sürücüyü korur. Arkada piyade taşımak için kapı vardır. Trophy APS standarttır. Mühimmat kule arkasında izole bölmede, patlama panelleriyle.",
      weakSpots: ["Kule tavanı — top saldırısına yine açık", "Gövde yanı — motor olmasına rağmen yandan zayıf", "Arka kapı — zırhı ince, piyade giriş çıkışı riskli", "Kule arkası — mühimmat bölmesi zayıf"],
      strongPoints: ["Motor önde — ek zırh katmanı, sürücü korunur", "Trophy APS — standart, HEAT ve KE'ye karşı etkili", "Arka kapı — tahliye imkanı", "Modüler zırh — sahada değiştirilebilir"],
    },
    tp: [[0, 0.4], [1, 1.35], [2, 1.5], [2.3, 1.5], [2.3, 1.4], [3.7, 1.4]],
    sp: [[0, 0], [0.5, 0.5], [1.3, 0.8], [2.3, 0.9], [3.7, 0.9]],
    nf: 0.6, fl: 1, s0: 0.6, s1: 0.3, ext: 7.7,
    hp: [[0, 0.8], [0.6, 1.5], [1.2, 1.6], [7.5, 1.6], [7.6, 1.3], [7.6, 0.7]],
    hd: [
      ["g", 0.5, 2.6, -1.1, 1.1, 1.55, 1.6, "d", 0, 7, "u"],
      ["g", 0.9, 2.3, -1.86, -1.84, 0.8, 1.4, "d", 1, 5, "u"],
      ["b", 7.1, 7.7, -1.8, -1, 0.9, 1.5, "b", 1],
      ["b", 0, 0.6, -1.86, -1.2, 0.8, 1.2, "d", 1],
      ["o", 0.5, 1.1, 0.4, 1, 1.6, 1.72, "d"],
    ],
    td: [
      ["g", 5.8, 7.7, -1.3, 1.3, 2.48, 2.5, "d", 0, 6, "u"],
      ["o", 5.2, 5.8, 0.4, 1, 2.5, 2.6, "d"],
      ["b", 5.35, 5.9, 0.55, 0.62, 2.6, 2.75, "c"],
      ["o", 6, 6.5, -0.9, -0.4, 2.5, 2.6, "d"],
      ["b", 4.6, 5, -0.9, -0.5, 2.5, 2.7, "d"],
      ["b", 4.4, 4.8, -1.45, -1.3, 2.1, 2.4, "c", 1],
      ["g", 7.65, 7.72, -1.3, 1.3, 1.8, 2.4, "d", 0, 6, "y"],
    ],
  },
  {
    n: "Leopard 2A7V", L: 7.72, W: 3.78, H: 1.55, x: 2.7, l: 4.6, tw: 3.4, th: 0.95, wg: 1, mw: 0.9, bl: 1.5, bw: 2.8, g: 5.3, gd: 0.17, w: 7,
    sk: 1, cr: 4, am: [4, 2], vent: 1, era: 0, aps: 1, e0: 0, a0: 0,
    k: [880, 900, 850, 150, 70, 120, 50, 380, 45, 35], h: [1250, 1300, 1250, 300, 100, 140, 80, 520, 45, 35],
    lc: ["#EF9F27", 60, "Aralıklı kompozit"],
    desc: {
      origin: "Almanya", year: "2014 (2A7V: 2021)", mass: "<69 ton", gun: "120 mm L55A1 yivsiz top",
      design: "Leopard 2 serisi, dünyada en çok kullanılan batı tankıdır. 2A7V'de L55A1 uzun namlu daha yüksek namlu çıkış hızı sağlar. Zırhı aralıklı kompozit (B-tech + C-tech modüller). 4 kişilik mürettebat, mühimmat kule arkasında izole. MTU MB 873 dizel motor.",
      weakSpots: ["Kule yanağı — batı tanklarında genel sorun", "Gövde yanı — 80 mm RHA", "Kule tavanı — top saldırısına açık", "Namlu yatağı (mantlet) — hareketli parça, zırhı daha ince"],
      strongPoints: ["L55A1 namlu — M829A4/DM63 ile yüksek delme", "Aralıklı kompozit zırh — HEAT'e karşı etkili", "Mühimmat patlama panelleri", "EMES 55 atış kontrol sistemi — çok yüksek isabet"],
    },
    tp: [[0, 0.45], [0.6, 1], [1.4, 1.7], [3.2, 1.7], [3.2, 1.45], [4.6, 1.45]],
    sp: [[0, 0], [0.3, 0.5], [0.9, 0.95], [3.2, 0.95], [3.2, 0.9], [4.6, 0.9]],
    nf: 0.9, fl: 0.4, s0: 0.7, s1: 0.4, ext: 7.7,
    hd: [
      ["b", 0, 0.7, -1.87, -1.2, 0.85, 1.2, "d", 1],
      ["g", 6.5, 7.7, -1.2, 1.2, 1.5, 1.55, "d", 0, 8, "y"],
      ["g", 7.65, 7.7, -1.3, 1.3, 0.7, 1.4, "d", 0, 6, "z"],
      ["g", 0.8, 7.3, -1.87, -1.84, 0.4, 1.3, "d", 1, 10, "u"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.55, 1.68, "d"],
    ],
    td: [
      ["g", 3.1, 3.5, -1.75, -1.55, 1.9, 2.3, "c", 1, 4, "z"],
      ["g", 6.7, 7.3, -1.3, 1.3, 2, 2.45, "d", 0, 5, "y"],
      ["o", 5.2, 5.8, -1.1, -0.5, 2.5, 2.65, "d"],
      ["b", 5.35, 5.65, -0.95, -0.65, 2.65, 2.9, "c"],
      ["o", 5.2, 5.8, 0.45, 0.95, 2.5, 2.6, "d"],
      ["b", 3.6, 4.1, -0.9, -0.4, 2.5, 2.75, "d"],
      ["g", 2.8, 3.4, -1.7, 1.7, 2.5, 2.52, "d", 0, 3, "u"],
    ],
  },
  {
    n: "Challenger 3", L: 8.3, W: 3.5, H: 1.5, x: 2.9, l: 4.5, tw: 3, th: 0.8, wg: 1.2, mw: 0.8, bl: 1.2, bw: 2.4, g: 5.4, gd: 0.17, w: 6,
    sk: 1, dr: 1, cr: 4, am: [4], vent: 0, era: 0, aps: 1, e0: 0, a0: 1,
    k: [900, 880, 820, 160, 80, 130, 55, 360, 45, 35], h: [1300, 1250, 1200, 300, 100, 150, 80, 500, 45, 35],
    lc: ["#378ADD", 74, "Dorchester"],
    desc: {
      origin: "İngiltere", year: "2027 (planlanan)", mass: "~75 ton", gun: "120 mm L55A1 yivsiz top",
      design: "Challenger 3, Challenger 2'nin modernizasyonudur. Yeni modüler kule, L55A1 namlu, Dorchester zırh paketi. 4 kişilik mürettebat. Eski Challenger 2'nin yivli topu yivsiz L55A1 ile değiştirildi, böylece NATO mühimmatıyla uyumlu.",
      weakSpots: ["Gövde yanı — Challenger serisinde her zaman zayıf", "Kule tavanı — top saldırısına açık", "Kule boynu — zayıf bölge", "Ağırlık — 75 ton, köprü ve taşıma limitleri sorunlu"],
      strongPoints: ["Dorchester zırhı — 2. nesil Chobham, çok yüksek KE/HEAT direnci", "L55A1 namlu — yüksek delme", "Modüler kule — sahada zırh değişimi", "4 kişilik mürettebat — yedek güç"],
    },
    tp: [[0, 0.4], [0.5, 0.9], [1.3, 1.5], [3.3, 1.5], [3.3, 1.25], [4.5, 1.25]],
    sp: [[0, 0], [0.4, 0.45], [1.1, 0.8], [3.3, 0.8], [3.3, 0.75], [4.5, 0.75]],
    nf: 0.8, fl: 1.1, s0: 0.8, s1: 0.5, ext: 8.6,
    hd: [
      ["b", 0, 1.2, -1.75, -0.9, 0.8, 1.25, "d", 1],
      ["b", 7.9, 8.6, -1.3, -0.05, 0.8, 1.5, "b", 1],
      ["g", 5.7, 7.8, -1.4, 1.4, 1.5, 1.52, "d", 0, 6, "u"],
      ["g", 0.9, 7.9, -1.75, -1.72, 0.4, 1.25, "d", 1, 9, "u"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.5, 1.62, "d"],
    ],
    td: [
      ["g", 3.2, 3.6, -1.55, -1.35, 1.85, 2.1, "c", 1, 4, "y"],
      ["o", 5.5, 6, -1, -0.4, 2.3, 2.4, "d"],
      ["b", 5.55, 5.95, -0.9, -0.5, 2.4, 2.8, "c"],
      ["b", 5, 5.5, 0.6, 1, 2.2, 2.5, "c"],
      ["o", 5.2, 5.8, 0.35, 0.85, 2.3, 2.4, "d"],
    ],
  },
  {
    n: "K2 Black Panther", L: 7.5, W: 3.6, H: 1.5, x: 2.6, l: 4.3, tw: 3, th: 0.85, wg: 1.1, mw: 0.8, bl: 1.6, bw: 2.8, g: 5, gd: 0.16, w: 7,
    sk: 1, cr: 3, am: [4], vent: 1, era: 1, aps: 1, e0: 1, a0: 1,
    k: [900, 880, 820, 140, 70, 120, 50, 330, 45, 35], h: [1350, 1300, 1200, 280, 100, 140, 80, 480, 45, 35],
    lc: ["#D4537E", 68, "Kompozit"],
    desc: {
      origin: "Güney Kore", year: "2014", mass: "55 ton", gun: "120 mm L55 yivsiz top",
      design: "K2 Black Panther, dünyanın ilk hidropnömatik süspansiyonlu tankıdır. Her tekerlek bağımsız ayarlanabilir, tank eğilebilir ve alçalabilir. 3 kişilik mürettebat, otomatik doldurucu. Kompozit zırh + ERA. KAPS aktif koruma sistemi. Atış kontrol sistemi çok gelişmiş.",
      weakSpots: ["Gövde yanı — 80 mm, yandan zayıf", "Kule tavanı — top saldırısına açık", "Otomatik doldurucu — delinirse mühimmat riski", "Kule boynu — zayıf bölge"],
      strongPoints: ["KAPS APS — HEAT ve KE'ye karşı etkili", "ERA + kompozit zırh kombinasyonu", "Hidropnömatik süspansiyon — terrain uyumu yüksek", "L55 namlu — yüksek delme", "Düşük ağırlık (55 ton) — hareket kabiliyeti yüksek"],
    },
    tp: [[0, 0.4], [0.9, 1.2], [1.5, 1.5], [3, 1.5], [3, 1.3], [4.3, 1.3]],
    sp: [[0, 0], [0.5, 0.5], [1.2, 0.85], [3, 0.85], [3, 0.8], [4.3, 0.8]],
    nf: 0.75, fl: 1, s0: 0.6, s1: 0.3, ext: 7.5,
    hd: [
      ["b", 0, 0.9, -1.8, -1.1, 0.7, 1.1, "c", 1],
      ["g", 5.6, 7.2, -1.2, 1.2, 1.5, 1.55, "d", 0, 9, "y"],
      ["o", 0.6, 1.3, -0.35, 0.35, 1.5, 1.62, "d"],
      ["g", 0.8, 7.1, -1.8, -1.77, 0.4, 1.3, "d", 1, 10, "u"],
    ],
    td: [
      ["g", 5.7, 6.9, -1.2, 1.2, 2.2, 2.35, "d", 0, 5, "u"],
      ["o", 4.7, 5.3, -1, -0.4, 2.3, 2.45, "d"],
      ["b", 4.85, 5.2, -0.9, -0.5, 2.45, 2.75, "c"],
      ["o", 4.7, 5.2, 0.4, 0.9, 2.3, 2.4, "d"],
      ["b", 3.4, 3.9, -0.9, -0.4, 2.3, 2.55, "d"],
    ],
  },
  {
    n: "T-14 Armata", L: 7.9, W: 3.5, H: 1.55, x: 3.5, l: 2.9, tw: 2.3, th: 0.7, wg: 0.8, mw: 0.6, bl: 0.6, bw: 1.8, g: 6.4, gd: 0.16, w: 7,
    sk: 1, um: 1, cap: 1, cr: 3, am: [4], vent: 1, era: 1, aps: 1, e0: 1, a0: 1,
    k: [950, 950, 900, 170, 90, 150, 70, 400, 45, 35], h: [1500, 1500, 1400, 320, 120, 160, 90, 550, 45, 35],
    lc: ["#7F77DD", 66, "Kompozit + ERA"],
    desc: {
      origin: "Rusya", year: "2015", mass: "~48 ton", gun: "125 mm 2A82-1M yivsiz top",
      design: "T-14 Armata, dünyanın ilk seri üretim insansız kuleli tankıdır. Mürettebat zırhlı kapsül içinde gövde önünde, kule tamamen uzaktan kontrol edilir. Bu nedenle kule delinse bile mürettebat etkilenmez. Malakhit reaktif zırhı + Afghanit aktif koruma sistemi. 3 kişilik mürettebat.",
      weakSpots: ["İnsansız kule — zırhı ince, delinirse tank ateş gücü kaybeder", "Gövde yanı — yine zayıf", "Kule tavanı — Afghanit panelleri olmasına rağmen top saldırısına kısmi açık", "Sensörler — radar ve optikler hasar görürse kör kalır"],
      strongPoints: ["Mürettebat kapsülü — kule delinse bile hayatta kalma şansı yüksek", "Afghanit APS — KE ve HEAT'e karşı", "Malakhit ERA — yeni nesil, çok etkili", "2A82-1M top — 125 mm'den daha yüksek delme", "Uzaktan silah istasyonu"],
    },
    tp: [[0, 0.3], [0.5, 0.9], [1.2, 1.15], [2.2, 1.15], [2.2, 0.95], [2.9, 0.95]],
    sp: [[0, 0], [0.4, 0.4], [1, 0.65], [2.2, 0.65], [2.2, 0.5], [2.9, 0.5]],
    nf: 0.75, fl: 1, s0: 0.5, s1: 0.3, ext: 7.9,
    hd: [
      ["b", 0.6, 6.8, -1.75, -1.45, 0.5, 1.6, "b", 1],
      ["b", 1, 1.8, -1.85, -1.6, 1, 1.7, "d", 1],
      ["g", 6.5, 7.9, -1.2, 1.2, 1.5, 1.62, "d", 0, 8, "y"],
      ["g", 7.85, 7.9, -1.3, 1.3, 0.7, 1.5, "d", 0, 6, "z"],
      ["b", 1.2, 2.2, -0.9, 0.9, 1.55, 1.75, "d"],
    ],
    td: [
      ["b", 4.2, 5.1, -0.5, 0.5, 2.25, 2.55, "c"],
      ["b", 4.7, 5.2, 0.55, 1, 2.2, 2.5, "c"],
      ["g", 5.8, 6.4, -0.9, 0.9, 1.6, 2.1, "d", 0, 6, "y"],
      ["b", 3.9, 4.2, -0.7, -0.4, 2.2, 2.4, "d", 1],
    ],
  },
  {
    n: "Type 10 Hitomaru", L: 7.5, W: 3.6, H: 1.5, x: 2.6, l: 4.3, tw: 3, th: 0.85, wg: 1.1, mw: 0.8, bl: 1.5, bw: 2.8, g: 5, gd: 0.16, w: 7,
    sk: 1, cr: 3, am: [4], vent: 1, era: 0, aps: 0, e0: 0, a0: 1,
    k: [780, 760, 700, 140, 65, 110, 50, 300, 45, 35], h: [1050, 1000, 950, 280, 90, 130, 70, 420, 45, 35],
    lc: ["#D4537E", 62, "Modüler kompozit"],
    desc: {
      origin: "Japonya", year: "2012", mass: "44 ton", gun: "120 mm L44 yivsiz top",
      design: "Type 10, Japonya'nın dağlık ve köprü ağırlık limitlerine uygun olarak hafif tasarlanmıştır. Modüler kompozit zırh, sahada değiştirilebilir. 3 kişilik mürettebat, otomatik doldurucu. Yüksek hızlı bilgisayarlı atış kontrol sistemi. Dar yollarda hareket için daraltılabilir.",
      weakSpots: ["Düşük ağırlık = daha ince zırh — KE'ye karşı zayıf", "Gövde yanı — çok ince", "Kule tavanı — top saldırısına açık", "Otomatik doldurucu — delinirse risk"],
      strongPoints: ["Modüler zırh — sahada değiştirilebilir", "Hafif (44 ton) — köprü limitlerine uygun", "Otomatik doldurucu — hızlı atış", "Gelişmiş atış kontrol sistemi"],
    },
    tp: [[0, 0.4], [0.8, 1.1], [1.4, 1.45], [3, 1.45], [3, 1.25], [4.3, 1.25]],
    sp: [[0, 0], [0.4, 0.5], [1.1, 0.85], [3, 0.85], [3, 0.8], [4.3, 0.8]],
    nf: 0.8, fl: 0.9, s0: 0.6, s1: 0.3, ext: 7.5,
    hd: [
      ["b", 0, 0.8, -1.8, -1.1, 0.7, 1.1, "c", 1],
      ["g", 5.6, 7.2, -1.2, 1.2, 1.5, 1.55, "d", 0, 8, "y"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.5, 1.62, "d"],
      ["g", 0.8, 7.1, -1.8, -1.77, 0.4, 1.3, "d", 1, 10, "u"],
    ],
    td: [
      ["g", 5.7, 6.9, -1.2, 1.2, 2.2, 2.35, "d", 0, 5, "u"],
      ["o", 4.7, 5.3, -1, -0.4, 2.3, 2.45, "d"],
      ["b", 4.85, 5.2, -0.9, -0.5, 2.45, 2.75, "c"],
      ["o", 4.7, 5.2, 0.4, 0.9, 2.3, 2.4, "d"],
      ["b", 3.4, 3.9, -0.9, -0.4, 2.3, 2.55, "d"],
    ],
  },
  {
    n: "ZTZ-99A", L: 7.6, W: 3.7, H: 1.55, x: 2.5, l: 4.5, tw: 3.2, th: 0.9, wg: 1.1, mw: 0.8, bl: 1.5, bw: 2.8, g: 5.2, gd: 0.17, w: 7,
    sk: 1, cr: 3, am: [4], vent: 0, era: 1, aps: 1, e0: 1, a0: 1,
    k: [850, 830, 800, 140, 70, 120, 50, 340, 45, 35], h: [1200, 1150, 1100, 280, 100, 140, 80, 470, 45, 35],
    lc: ["#378ADD", 64, "Kompozit + ERA"],
    desc: {
      origin: "Çin", year: "2011", mass: "~55 ton", gun: "125 mm yivsiz top",
      design: "ZTZ-99A, Çin'in ana muharebe tankıdır. T-72/T-80 temel tasarımından evrimleşmiştir. 3 kişilik mürettebat, karusel otomatik doldurucu. Kompozit zırh + ERA. GL-5 aktif koruma sistemi. 1500 HP dizel motor. Kule tasarımı batı tarzına yaklaşmıştır.",
      weakSpots: ["Karusel mühimmat — delinirse kule fırlama riski", "Gövde yanı — ince", "Kule boynu — zayıf bölge", "Kule tavanı — top saldırısına açık"],
      strongPoints: ["ERA + kompozit zırh kombinasyonu", "GL-5 APS", "Yüksek hızlı APFSDS mühimmat", "Düşük ağırlık, iyi hareket kabiliyeti"],
    },
    tp: [[0, 0.4], [0.7, 1.1], [1.5, 1.55], [3.3, 1.55], [3.3, 1.3], [4.5, 1.3]],
    sp: [[0, 0], [0.4, 0.5], [1.1, 0.9], [3.3, 0.9], [3.3, 0.85], [4.5, 0.85]],
    nf: 0.85, fl: 0.8, s0: 0.7, s1: 0.4, ext: 7.6,
    hd: [
      ["b", 0, 0.8, -1.85, -1.1, 0.7, 1.15, "c", 1],
      ["g", 5.8, 7.4, -1.2, 1.2, 1.5, 1.55, "d", 0, 8, "y"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.55, 1.68, "d"],
      ["g", 0.8, 7.3, -1.85, -1.82, 0.4, 1.3, "d", 1, 10, "u"],
    ],
    td: [
      ["g", 5.9, 7.1, -1.2, 1.2, 2.2, 2.38, "d", 0, 5, "u"],
      ["o", 4.8, 5.4, -1, -0.4, 2.35, 2.48, "d"],
      ["b", 4.95, 5.3, -0.9, -0.5, 2.5, 2.78, "c"],
      ["o", 4.8, 5.3, 0.4, 0.9, 2.35, 2.43, "d"],
      ["b", 3.5, 4, -0.9, -0.4, 2.35, 2.58, "d"],
    ],
  },
  {
    n: "Leclerc XLR", L: 7.8, W: 3.7, H: 1.5, x: 2.7, l: 4.5, tw: 3.2, th: 0.9, wg: 1, mw: 0.8, bl: 1.5, bw: 2.8, g: 5.3, gd: 0.17, w: 7,
    sk: 1, cr: 3, am: [4], vent: 1, era: 0, aps: 0, e0: 0, a0: 1,
    k: [880, 860, 800, 150, 70, 120, 50, 350, 45, 35], h: [1250, 1200, 1100, 290, 100, 140, 80, 480, 45, 35],
    lc: ["#EF9F27", 58, "Modüler kompozit"],
    desc: {
      origin: "Fransa", year: "1990 (XLR: 2020s)", mass: "56 ton", gun: "120 mm CN120-26 F1 yivsiz top",
      design: "Leclerc, Fransa'nın ana muharebe tankıdır. 3 kişilik mürettebat, otomatik doldurucu (kule içinde, karusel değil). Modüler kompozit zırh. Hızlı ve hareketli. XLR modernizasyonu yeni elektronik ve FCS ekler.",
      weakSpots: ["Kule yanağı — batı tanklarından daha ince", "Gövde yanı — zayıf", "Otomatik doldurucu — delinirse mühimmat riski", "Kule tavanı — top saldırısına açık"],
      strongPoints: ["Otomatik doldurucu (kule içi) — karusel riskinden daha güvenli", "Hızlı atış (12 atış/dk)", "Modüler zırh", "Hareket kabiliyeti yüksek"],
    },
    tp: [[0, 0.4], [0.6, 1], [1.4, 1.65], [3.2, 1.65], [3.2, 1.4], [4.5, 1.4]],
    sp: [[0, 0], [0.3, 0.5], [0.9, 0.9], [3.2, 0.9], [3.2, 0.85], [4.5, 0.85]],
    nf: 0.9, fl: 0.5, s0: 0.7, s1: 0.4, ext: 7.8,
    hd: [
      ["b", 0, 0.7, -1.85, -1.2, 0.8, 1.2, "d", 1],
      ["g", 6.5, 7.7, -1.2, 1.2, 1.5, 1.55, "d", 0, 8, "y"],
      ["g", 7.75, 7.8, -1.3, 1.3, 0.7, 1.4, "d", 0, 6, "z"],
      ["g", 0.8, 7.3, -1.85, -1.82, 0.4, 1.3, "d", 1, 10, "u"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.55, 1.68, "d"],
    ],
    td: [
      ["g", 3.1, 3.5, -1.75, -1.55, 1.9, 2.3, "c", 1, 4, "z"],
      ["g", 6.7, 7.3, -1.3, 1.3, 2, 2.45, "d", 0, 5, "y"],
      ["o", 5.2, 5.8, -1.1, -0.5, 2.5, 2.65, "d"],
      ["b", 5.35, 5.65, -0.95, -0.65, 2.65, 2.9, "c"],
      ["o", 5.2, 5.8, 0.45, 0.95, 2.5, 2.6, "d"],
    ],
  },
  {
    n: "C1 Ariete", L: 7.6, W: 3.6, H: 1.5, x: 2.6, l: 4.4, tw: 3.1, th: 0.88, wg: 1, mw: 0.8, bl: 1.4, bw: 2.7, g: 5.1, gd: 0.16, w: 7,
    sk: 1, cr: 4, am: [4], vent: 1, era: 0, aps: 0, e0: 0, a0: 0,
    k: [780, 760, 700, 140, 60, 110, 50, 300, 45, 35], h: [1000, 950, 900, 270, 90, 130, 70, 400, 45, 35],
    lc: ["#639922", 55, "Kompozit"],
    desc: {
      origin: "İtalya", year: "1995", mass: "54 ton", gun: "120 mm yivsiz top (L44)",
      design: "C1 Ariete, İtalya'nın yerli üretim ana muharebe tankıdır. 4 kişilik mürettebat. Kompozit zırh (önünde). Kule arkası mühimmat bölmesi, patlama panelleri yok. Iveco MTCA dizel motor. Modernizasyon planları vardır (Ariete C2).",
      weakSpots: ["Zırhı batı muadillerine göre daha ince", "Patlama panelleri yok — kule arkası riskli", "Gövde yanı — çok ince", "Kule tavanı — top saldırısına açık", "Eski tasarım — modernizasyona ihtiyaçlı"],
      strongPoints: ["4 kişilik mürettebat — yedek güç", "Kule arkası mühimmat bölmesi izole", "L44 top — NATO standardı", "Hareket kabiliyeti iyi"],
    },
    tp: [[0, 0.4], [0.7, 1.05], [1.4, 1.5], [3.2, 1.5], [3.2, 1.3], [4.4, 1.3]],
    sp: [[0, 0], [0.4, 0.5], [1.1, 0.85], [3.2, 0.85], [3.2, 0.8], [4.4, 0.8]],
    nf: 0.8, fl: 0.7, s0: 0.6, s1: 0.3, ext: 7.6,
    hd: [
      ["b", 0, 0.7, -1.8, -1.1, 0.7, 1.15, "c", 1],
      ["g", 5.8, 7.4, -1.2, 1.2, 1.48, 1.52, "d", 0, 8, "y"],
      ["o", 0.6, 1.2, -0.3, 0.3, 1.5, 1.62, "d"],
      ["g", 0.8, 7.3, -1.8, -1.77, 0.4, 1.3, "d", 1, 10, "u"],
    ],
    td: [
      ["g", 5.9, 7.1, -1.2, 1.2, 2.18, 2.35, "d", 0, 5, "u"],
      ["o", 4.8, 5.4, -1, -0.4, 2.3, 2.45, "d"],
      ["b", 4.95, 5.3, -0.9, -0.5, 2.45, 2.75, "c"],
      ["o", 4.8, 5.3, 0.4, 0.9, 2.3, 2.4, "d"],
    ],
  },
  {
    n: "Maus (Pz.Kpfw. VIII)", L: 9.03, W: 3.67, H: 2.05, x: 3.5, l: 4.3, tw: 3, th: 1.35, wg: 1, mw: 1, bl: 1.2, bw: 2.8, g: 4.6, gd: 0.22, w: 12, wr: 0.3,
    sk: 1, cr: 6, am: [4, 2], vent: 0, era: 0, aps: 0, e0: 0, a0: 0,
    k: [240, 240, 200, 180, 200, 160, 60, 180, 45, 35], h: [240, 240, 200, 180, 200, 160, 60, 180, 45, 35],
    lc: ["#5F5E5A", 0, "Homojen çelik"],
    desc: {
      origin: "Nazi Almanyası", year: "1944 (prototip)", mass: "188 ton", gun: "128 mm KwK 44 L/55 + 75 mm KwK 44",
      design: "Maus, tarihinin en ağır tank prototipidir. 188 ton ağırlığında, 240 mm homojen çelik zırh. İki topu vardır. Sadece 2 prototip üretilmiş, savaşa girmemiştir. Ağırlığı nedeniyle köprüleri geçemez, su altında kablo ile yürürdü.",
      weakSpots: ["Ağırlık — hiçbir köprüyü geçemez", "Hareket hızı çok düşük (20 km/s)", "Dev hedef — kolay vurulur", "Homojen çelik — modern KE'ye karşı zayıf (kompozit yok)", "Yakıt tüketimi astronomik"],
      strongPoints: ["240 mm zırh — II. Dünya Savaşı standartlarında aşılmaz", "128 mm top — döneminin en güçlü tank topu", "Çift top — 128 mm + 75 mm", "6 kişilik mürettebat"],
    },
    tp: [[0, 0.55], [0.7, 1.3], [1.5, 1.5], [3.3, 1.5], [3.3, 1.35], [4.3, 1.35]],
    sp: [[0, 0], [0.3, 0.7], [0.8, 1.2], [3.3, 1.35], [4.3, 1.25]],
    nf: 1, fl: 0, s0: 0.5, s1: 0.2, ext: 9.03,
    hd: [
      ["b", 0, 1.2, -1.7, 1.7, 1.2, 2.05, "d"],
      ["g", 7.2, 8.9, -1.3, 1.3, 2, 2.05, "d", 0, 8, "y"],
      ["b", 0.5, 8.8, -1.835, -1.5, 0.2, 1.6, "b", 1],
    ],
    td: [
      ["b", 0.3, 3.5, -0.62, -0.5, 2.65, 2.8, "c"],
      ["o", 5.3, 5.9, -1, -0.4, 3.4, 3.55, "d"],
      ["o", 5.2, 5.7, 0.4, 0.9, 3.4, 3.5, "d"],
      ["b", 7.2, 7.8, -1.2, 1.2, 2.2, 3.3, "b"],
    ],
  },
];

export const ZN = [
  "Mantlet", "Kule yanağı", "Gövde önü", "Gövde yanı (zırh)", "Kule arkası",
  "Motor ve arka gövde", "Kule tavanı", "Kule boynu", "Namlu", "Palet ve tekerlek",
];

export const TZ = [0, 1, 4, 6, 7];
export const ERAZ = [1, 2, 3, 6];

export const FX: string[][] = [
  ["Mantlet hasarlı, top mekanizması etkilendi", "Top yuvası ve kule önü parçalandı"],
  ["Kule içi delindi, mürettebat yaralandı", "Kule içi tahrip oldu, yangın çıktı"],
  ["Sürücü bölmesi ve ön yakıt hasarlı", "Gövde önü yarıldı, yakıt yangını"],
  ["Palet koptu, tank hareketsiz", "Gövde yanı yarıldı, yangın"],
  ["Mühimmat bölmesi delindi, yangın", "Mühimmat patlaması, kule fırladı"],
  ["Motor ve arka bölme hasarlı, yangın", "Arka gövde tamamen yandı"],
  ["Mürettebat bölmesi delindi", "Üstten isabet, iç hacim yandı"],
  ["Kule yatağı hasarlı, kule dönemiyor", "Kule yatağı yarıldı, kule gövdeden fırladı"],
  ["Namlu deldi, top kullanılamaz", "Namlu koptu, top tamamen devre dışı"],
  ["Palet koptu, tank hareketsiz", "Palet ve tekerlekler parçalandı"],
];

export const W8: number[][] = [
  [0.7, 0.3, 0, 0, 0, 0.1], [0.3, 0.5, 0, 0, 0, 0.2], [0.1, 0.1, 0.3, 0.4, 0, 0.1],
  [0, 0, 0.9, 0.3, 0, 0.3], [0.1, 0.4, 0, 0, 0, 0.9], [0, 0, 0.3, 0.9, 0, 0.2],
  [0.2, 0.3, 0, 0.1, 0, 0.3], [0.2, 0.9, 0, 0, 0, 0.3],
  [1, 0, 0, 0, 0, 0], [0, 0, 1, 0.15, 0, 0],
];

export const SN = ["Top", "Kule dönüşü", "Palet", "Motor", "Mürettebat", "Mühimmat"];

export interface Proj {
  n: string; ty: "ke" | "ap" | "hc" | "mx";
  m: number; v: number; kd?: number; rm?: number; pn?: number;
  he?: number; tan?: number; sl?: number; top?: number; c?: string;
  rr: number; d: number; w: number; g?: number;
}

function KE(n: string, v: number, m: number, pn: number, c: string): Proj {
  return { n, ty: "ke", m, v, kd: 3.6e-5, rm: 4, pn, he: 0, c, rr: 2, d: 420, w: 14, g: 1 };
}

export const PROJECTILES: Proj[] = [
  { n: "Bismarck 38 cm", ty: "ap", m: 800, v: 820, kd: 2.3e-5, rm: 25, pn: 1800, he: 18.8, c: "#888780", rr: 7, d: 900, w: 70, g: 1 },
  { n: "Pzgr. 43 (Maus 128 mm)", ty: "ap", m: 26.2, v: 920, kd: 3.2e-5, rm: 4, pn: 240, he: 0.6, c: "#B4B2A9", rr: 4, d: 600, w: 28, g: 1 },
  KE("M829 APFSDS", 1555, 4.3, 780, "#378ADD"),
  KE("DM53 APFSDS", 1670, 4.6, 740, "#EF9F27"),
  KE("3BM60 APFSDS", 1700, 4.8, 700, "#E24B4A"),
  { n: "HEAT-MP 120 mm", ty: "hc", m: 11, v: 1140, kd: 3e-5, rm: 4, pn: 480, he: 2, tan: 0, c: "#FAC775", rr: 4, d: 480, w: 30, g: 1 },
  { n: "RPG-7 (PG-7VR)", ty: "hc", m: 4.5, v: 300, pn: 600, he: 1.5, tan: 1, c: "#97C459", rr: 3, d: 700, w: 22 },
  { n: "ATGM tek kademeli", ty: "hc", m: 12, v: 300, he: 4, tan: 0, sl: 1, c: "#EF9F27", rr: 3, d: 800, w: 34 },
  { n: "ATGM tandem", ty: "hc", m: 12, v: 300, he: 4, tan: 1, sl: 1, c: "#D4537E", rr: 3, d: 800, w: 34 },
  { n: "Javelin (üstten)", ty: "hc", m: 12, v: 250, he: 8, tan: 1, sl: 1, top: 1, c: "#7F77DD", rr: 3, d: 900, w: 34 },
  { n: "Hellfire", ty: "hc", m: 45, v: 400, he: 9, tan: 1, sl: 1, c: "#639922", rr: 4, d: 700, w: 50 },
  { n: "Excalibur 155 mm", ty: "hc", m: 48, v: 300, he: 11, tan: 0, top: 1, pn: 150, c: "#BA7517", rr: 4, d: 800, w: 60 },
  { n: "Tomahawk", ty: "mx", m: 1000, v: 245, he: 450, c: "#B4B2A9", rr: 7, d: 1300, w: 120 },
  { n: "P-800 Oniks", ty: "mx", m: 1500, v: 680, he: 250, c: "#D85A30", rr: 8, d: 700, w: 100 },
  KE("M829A4 APFSDS", 1600, 4.6, 820, "#fbbf24"),
  KE("DM63 APFSDS", 1700, 4.5, 790, "#a3e635"),
  KE("Type 10 APFSDS", 1700, 4.4, 750, "#f87171"),
  KE("ZTZ-99 APFSDS", 1780, 4.7, 720, "#38bdf8"),
  { n: "3OF26 HE-FRAG", ty: "hc", m: 33, v: 850, kd: 4e-5, rm: 4, pn: 30, he: 8, c: "#fb923c", rr: 5, d: 550, w: 45, g: 1 },
  { n: "Spike ATGM", ty: "hc", m: 14, v: 180, he: 6, tan: 1, sl: 1, top: 1, c: "#639922", rr: 3, d: 900, w: 38 },
  { n: "SRAW Predator", ty: "hc", m: 6.8, v: 220, he: 3, tan: 1, sl: 1, top: 1, c: "#97C459", rr: 3, d: 600, w: 25 },
];
