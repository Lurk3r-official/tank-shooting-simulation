import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { TANKS, PROJECTILES } from "../sim/tankData";
import { evaluate } from "../sim/logic";
import { sfx } from "../lib/audio";
import type { UnifiedShotEvent } from "./TankScene";
import { Crosshair, RotateCw } from "lucide-react";

interface Props {
  onShot?: (e: UnifiedShotEvent) => void;
}

export default function TankScene3D({ onShot }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [tankIdx, setTankIdx] = useState(1);
  const [projIdx, setProjIdx] = useState(5);
  const [busy, setBusy] = useState(false);
  const [resultText, setResultText] = useState<string | null>(null);

  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    tankGroup: THREE.Group;
    projectile: THREE.Mesh;
    trail: THREE.Line | null;
    targetPoint: THREE.Vector3;
  } | null>(null);

  const tank = TANKS[tankIdx];
  const proj = PROJECTILES[projIdx];
  const targetRef = useRef(new THREE.Vector3(0, 1.5, 0));

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0e14);
    scene.fog = new THREE.Fog(0x0a0e14, 30, 120);

    const camera = new THREE.PerspectiveCamera(55, mount.clientWidth / mount.clientHeight, 0.1, 500);
    camera.position.set(18, 12, 18);
    camera.lookAt(0, 1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    mount.appendChild(renderer.domElement);

    // lights
    const ambient = new THREE.AmbientLight(0x556677, 0.6);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xfff5e0, 1.2);
    dir.position.set(20, 30, 15);
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0x8899ff, 0.4);
    dir2.position.set(-15, 20, -10);
    scene.add(dir2);

    // ground
    const groundGeo = new THREE.PlaneGeometry(200, 200);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.9 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // grid
    const grid = new THREE.GridHelper(100, 50, 0x2a3340, 0x1a1f26);
    scene.add(grid);

    // tank group
    const tankGroup = new THREE.Group();
    scene.add(tankGroup);

    // projectile
    const projGeo = new THREE.SphereGeometry(0.3, 12, 12);
    const projMat = new THREE.MeshStandardMaterial({ color: 0xffd980, emissive: 0xff8800, emissiveIntensity: 0.8 });
    const projectile = new THREE.Mesh(projGeo, projMat);
    projectile.visible = false;
    scene.add(projectile);

    // target marker
    const markerGeo = new THREE.RingGeometry(0.5, 0.7, 24);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xf0a331, side: THREE.DoubleSide });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.rotation.x = -Math.PI / 2;
    scene.add(marker);

    sceneRef.current = { scene, camera, renderer, tankGroup, projectile, trail: null, targetPoint: new THREE.Vector3(0, 1.5, 0) };

    // build tank
    buildTank(tankGroup, tank);

    // click to aim
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const onClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(tankGroup.children, true);
      if (hits.length > 0) {
        const p = hits[0].point;
        targetRef.current.copy(p);
        marker.position.copy(p);
        marker.position.y += 0.02;
      } else {
        // hit ground
        const gHits = raycaster.intersectObject(ground);
        if (gHits.length > 0) {
          targetRef.current.copy(gHits[0].point);
          marker.position.copy(gHits[0].point);
          marker.position.y += 0.02;
        }
      }
    };
    renderer.domElement.addEventListener("click", onClick);

    // resize
    const onResize = () => {
      if (!mount) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", onResize);

    // orbit-like rotation
    let angle = 0.6;
    const animate = () => {
      angle += 0.002;
      camera.position.x = Math.cos(angle) * 20;
      camera.position.z = Math.sin(angle) * 20;
      camera.position.y = 12;
      camera.lookAt(0, 1.5, 0);
      renderer.render(scene, camera);
    };
    const raf = setInterval(animate, 1000 / 60);

    return () => {
      clearInterval(raf);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  // rebuild tank on selection change
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    buildTank(s.tankGroup, tank);
  }, [tankIdx, tank]);

  const fire = () => {
    const s = sceneRef.current;
    if (!s || busy) return;
    setBusy(true);
    setResultText(null);
    sfx.fire();

    const startPos = new THREE.Vector3(30, 8, -25);
    const endPos = targetRef.current.clone();
    s.projectile.visible = true;
    s.projectile.position.copy(startPos);

    // remove old trail
    if (s.trail) { s.scene.remove(s.trail); s.trail = null; }

    const trailPoints: THREE.Vector3[] = [];
    const trailGeo = new THREE.BufferGeometry();
    const trailMat = new THREE.LineBasicMaterial({ color: 0xffd980, transparent: true, opacity: 0.7 });
    s.trail = new THREE.Line(trailGeo, trailMat);
    s.scene.add(s.trail);

    const flightTime = proj.d;
    const startT = performance.now();
    let resolved = false;

    const evalCtx = evaluate({
      tank, proj, rangeKm: 2, angleDeg: 30, zoneIdx: 2,
      camera: 1, eraOn: true, atgmPen: 700,
    });

    const step = () => {
      const elapsed = performance.now() - startT;
      const q = Math.min(elapsed / flightTime, 1);
      const pos = new THREE.Vector3().lerpVectors(startPos, endPos, q);
      pos.y += 6 * Math.sin(q * Math.PI); // arc
      s.projectile.position.copy(pos);

      trailPoints.push(pos.clone());
      trailGeo.setFromPoints(trailPoints);
      s.trail!.geometry = trailGeo;

      if (q >= 1 && !resolved) {
        resolved = true;
        s.projectile.visible = false;
        const pass = evalCtx.sev >= 1;
        if (evalCtx.rico) sfx.ricochet();
        else if (evalCtx.sev === 2) sfx.penetration();
        else if (pass) sfx.blocked();
        else sfx.blocked();

        // explosion flash
        const flashGeo = new THREE.SphereGeometry(0.5, 16, 16);
        const flashMat = new THREE.MeshBasicMaterial({ color: evalCtx.sev === 2 ? 0xff4400 : 0xffaa00, transparent: true, opacity: 1 });
        const flash = new THREE.Mesh(flashGeo, flashMat);
        flash.position.copy(endPos);
        s.scene.add(flash);

        // debris particles
        const debrisGroup = new THREE.Group();
        const debrisArr: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
        for (let i = 0; i < 20; i++) {
          const dg = new THREE.BoxGeometry(0.15, 0.1, 0.15);
          const dm = new THREE.MeshStandardMaterial({ color: i % 2 ? 0xd85a30 : 0x888780 });
          const debris = new THREE.Mesh(dg, dm);
          debris.position.copy(endPos);
          debrisGroup.add(debris);
          debrisArr.push({ mesh: debris, vel: new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8) });
        }
        s.scene.add(debrisGroup);

        let flashT = 0;
        const flashAnim = setInterval(() => {
          flashT += 0.016;
          const fq = flashT / 0.8;
          if (fq >= 1) {
            clearInterval(flashAnim);
            s.scene.remove(flash);
            s.scene.remove(debrisGroup);
            if (s.trail) { s.scene.remove(s.trail); s.trail = null; }
            return;
          }
          flash.scale.setScalar(1 + fq * 8);
          (flash.material as THREE.MeshBasicMaterial).opacity = 1 - fq;
          for (const d of debrisArr) {
            d.mesh.position.add(d.vel.clone().multiplyScalar(0.016));
            d.vel.y -= 0.3;
            d.mesh.rotation.x += 0.2;
            d.mesh.rotation.z += 0.15;
            (d.mesh.material as THREE.MeshStandardMaterial).opacity = 1 - fq;
            (d.mesh.material as THREE.MeshStandardMaterial).transparent = true;
          }
        }, 16);

        // cook-off turret fly
        if (evalCtx.sev === 2 && !tank.vent) {
          const turret = s.tankGroup.children.find((c) => c.name === "turret");
          if (turret) {
            let flyT = 0;
            const flyAnim = setInterval(() => {
              flyT += 0.016;
              turret.position.y = 2 + flyT * 8;
              turret.rotation.z = flyT * 1.5;
              if (flyT > 2) clearInterval(flyAnim);
            }, 16);
          }
          sfx.cookOff();
        }

        const resultStr = evalCtx.rico ? "ricochet" : evalCtx.sev === 2 ? "penetrated" : evalCtx.sev === 1 ? "partial" : "blocked";
        const sevN = evalCtx.rico ? "Sekti" : ["Delinmedi", "Delindi", "Yıkıcı hasar"][evalCtx.sev];
        setResultText(`${tank.n}: ${sevN}`);

        onShot?.({
          ammoLabel: proj.n, targetTank: tank.n, impactSpeed: proj.v, impactAngleDeg: 30,
          effectiveArmorMm: Math.round(evalCtx.A), penetration: Math.round(evalCtx.pen), result: resultStr,
          eraTriggered: evalCtx.ea, apsIntercept: false, cookOff: evalCtx.sev === 2 && !tank.vent,
          crewStatus: [], moduleDamage: evalCtx.sev === 2 ? ["3D mod hasar"] : [],
          distanceM: 2000,
        });

        setTimeout(() => setBusy(false), 1200);
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const resetView = () => {
    const s = sceneRef.current;
    if (!s) return;
    buildTank(s.tankGroup, tank);
    s.projectile.visible = false;
    if (s.trail) { s.scene.remove(s.trail); s.trail = null; }
    setResultText(null);
  };

  return (
    <div className="p-4 text-neutral-100">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-black tracking-tight">3D Vuruş Simülasyonu</h2>
          <p className="text-xs text-neutral-400">Tankın üzerine tıkla, nişan al, ateşle. Kamera otomatik döner.</p>
        </div>
        <button onClick={resetView} className="px-3 py-2 rounded-lg bg-neutral-800 border border-neutral-700 text-sm hover:bg-neutral-700 flex items-center gap-2">
          <RotateCw size={14} /> Sıfırla
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <label className="block">
          <span className="text-xs text-neutral-400 block mb-1">Tank</span>
          <select value={tankIdx} onChange={(e) => setTankIdx(Number(e.target.value))} className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-sm">
            {TANKS.map((t, i) => <option key={t.n} value={i}>{t.n}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-neutral-400 block mb-1">Mermi / füze</span>
          <select value={projIdx} onChange={(e) => setProjIdx(Number(e.target.value))} className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-sm">
            {PROJECTILES.map((p, i) => <option key={p.n} value={i}>{p.n}</option>)}
          </select>
        </label>
      </div>

      <div ref={mountRef} className="w-full h-[450px] rounded-xl border border-neutral-800 overflow-hidden relative bg-neutral-950" />

      <div className="flex items-center gap-3 mt-3">
        <button onClick={fire} disabled={busy} className="bg-red-700 hover:bg-red-600 text-white font-bold px-6 py-2.5 rounded-lg disabled:opacity-40 transition-colors flex items-center gap-2">
          <Crosshair size={16} /> ATEŞ
        </button>
        {busy && <span className="text-xs text-neutral-500">Mermi yolda...</span>}
        {resultText && <span className="text-sm font-bold text-amber-400">{resultText}</span>}
      </div>
    </div>
  );
}

function disposeMesh(c: THREE.Object3D) {
  if (c instanceof THREE.Mesh) { c.geometry.dispose(); (c.material as THREE.Material).dispose(); }
}

function buildTank(group: THREE.Group, tank: typeof TANKS[0]) {
  while (group.children.length > 0) {
    const c = group.children[0];
    group.remove(c);
    disposeMesh(c);
  }

  const name = tank.n.toLowerCase();
  const isAbrams = name.includes("m1a2");
  const isT90M = name.includes("t-90m");
  const isLeopard = name.includes("leopard");
  const isMerkava = name.includes("merkava");
  const isChallenger = name.includes("challenger");
  const isK2 = name.includes("k2");
  const isArmata = name.includes("t-14");
  const isMaus = name.includes("maus");
  const isType10 = name.includes("type 10");
  const isZTZ = name.includes("ztz");
  const isLeclerc = name.includes("leclerc");
  const isAriete = name.includes("ariete");

  const baseHex = tank.lc[0] as string;
  const baseCol = new THREE.Color(baseHex);
  const hullMat = new THREE.MeshStandardMaterial({ color: baseCol.clone().multiplyScalar(0.75), roughness: 0.75, metalness: 0.25 });
  const turretMat = new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.65, metalness: 0.3 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x2a2a22, roughness: 0.4, metalness: 0.7 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: baseCol.clone().multiplyScalar(0.5), roughness: 0.8, metalness: 0.2 });
  const eraMat = new THREE.MeshStandardMaterial({ color: 0xa8642e, roughness: 0.6, metalness: 0.2 });
  const eraMatLight = new THREE.MeshStandardMaterial({ color: 0xc07835, roughness: 0.55, metalness: 0.2 });
  const apsMat = new THREE.MeshStandardMaterial({ color: 0x1d9e75, emissive: 0x1d9e75, emissiveIntensity: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.7 });

  const L = tank.L * 0.5, W = tank.W * 0.5, H = tank.H;
  const tH = tank.th + 0.35;

  // === HULL ===
  let hullShape: THREE.BufferGeometry;
  if (isArmata) {
    hullShape = new THREE.BoxGeometry(tank.L, H, tank.W);
  } else if (isMerkava) {
    // sloped front hull for engine-front layout
    const shape = new THREE.Shape();
    const hl = tank.L, hw = tank.W;
    shape.moveTo(-hl / 2, -hw / 2);
    shape.lineTo(hl / 2 - 1.2, -hw / 2);
    shape.lineTo(hl / 2, -hw / 2 + 0.3);
    shape.lineTo(hl / 2, hw / 2 - 0.3);
    shape.lineTo(hl / 2 - 1.2, hw / 2);
    shape.lineTo(-hl / 2, hw / 2);
    shape.closePath();
    hullShape = new THREE.ExtrudeGeometry(shape, { depth: H, bevelEnabled: false });
    hullShape.rotateX(-Math.PI / 2);
  } else if (isMaus) {
    hullShape = new THREE.BoxGeometry(tank.L, H * 1.3, tank.W);
  } else {
    // standard hull with slight front slope
    const shape = new THREE.Shape();
    const hl = tank.L, hw = tank.W;
    shape.moveTo(-hl / 2, -hw / 2);
    shape.lineTo(hl / 2 - 0.8, -hw / 2);
    shape.lineTo(hl / 2, -hw / 2 + 0.2);
    shape.lineTo(hl / 2, hw / 2 - 0.2);
    shape.lineTo(hl / 2 - 0.8, hw / 2);
    shape.lineTo(-hl / 2, hw / 2);
    shape.closePath();
    hullShape = new THREE.ExtrudeGeometry(shape, { depth: H, bevelEnabled: false });
    hullShape.rotateX(-Math.PI / 2);
  }
  const hull = new THREE.Mesh(hullShape, hullMat);
  hull.position.y = H / 2 + 0.5;
  group.add(hull);

  // engine deck (rear for most, front for Merkava)
  if (isMerkava) {
    const engDeck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, tank.W * 0.9), darkMat);
    engDeck.position.set(-tank.L / 2 + 1.2, H + 0.6, 0);
    group.add(engDeck);
    // rear door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.0, 1.2), darkMat);
    door.position.set(tank.L / 2 + 0.05, 0.9, 0);
    group.add(door);
  } else {
    const engDeck = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, tank.W * 0.85), darkMat);
    engDeck.position.set(tank.L / 2 - 0.9, H + 0.55, 0);
    group.add(engDeck);
  }

  // === TRACKS ===
  const trackH = isMaus ? 0.9 : 0.6;
  for (const side of [-1, 1]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(tank.L + 0.4, trackH, 0.55), trackMat);
    track.position.set(0, trackH / 2 + 0.1, side * (W + 0.15));
    group.add(track);
  }

  // wheels
  const wheelR = isMaus ? 0.5 : 0.35;
  const wheelCount = isMaus ? 12 : isArmata ? 8 : 7;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.45, 12);
  for (const side of [-1, 1]) {
    for (let i = 0; i < wheelCount; i++) {
      const wheel = new THREE.Mesh(wheelGeo, trackMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(-L + 0.5 + i * (tank.L - 1) / (wheelCount - 1), wheelR + 0.1, side * (W + 0.15));
      group.add(wheel);
    }
    // drive sprocket
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 1.1, wheelR * 1.1, 0.5, 10), darkMat);
    sprocket.rotation.x = Math.PI / 2;
    sprocket.position.set(L + 0.3, wheelR + 0.1, side * (W + 0.15));
    group.add(sprocket);
  }

  // === TURRET ===
  const tx = (tank.x - tank.L / 2) * 0.5;
  const turretY = H + 0.5 + tH / 2;
  let turret: THREE.Mesh;

  if (isArmata) {
    // unmanned turret — very small, slim
    turret = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.8, tH * 0.7, tank.tw * 0.85), turretMat);
    turret.name = "turret";
    turret.position.set(tx, H + 0.5 + tH * 0.35, 0);
    group.add(turret);
    // crew capsule visible in hull
    const capsule = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.6, 1.4), darkMat);
    capsule.position.set(tx - tank.l * 0.4, H + 0.75, 0);
    group.add(capsule);
  } else if (isT90M || isZTZ) {
    // rounded/cast turret — use scaled sphere segment
    const turretGeo = new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    turret = new THREE.Mesh(turretGeo, turretMat);
    turret.name = "turret";
    turret.scale.set(tank.l * 0.35, tH * 0.8, tank.tw * 0.4);
    turret.position.set(tx, H + 0.5, 0);
    group.add(turret);
    // add flat bottom plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(tank.l, 0.15, tank.tw), darkMat);
    plate.position.set(tx, H + 0.55, 0);
    group.add(plate);
  } else {
    // angular/slab turret (western + K2 + Type 10)
    const tShape = new THREE.Shape();
    const tl = tank.l, tw = tank.tw;
    tShape.moveTo(-tl / 2, -tw / 2);
    tShape.lineTo(tl / 2 - 0.5, -tw / 2);
    tShape.lineTo(tl / 2, -tw / 2 + 0.15);
    tShape.lineTo(tl / 2, tw / 2 - 0.15);
    tShape.lineTo(tl / 2 - 0.5, tw / 2);
    tShape.lineTo(-tl / 2, tw / 2);
    tShape.closePath();
    const tGeo = new THREE.ExtrudeGeometry(tShape, { depth: tH, bevelEnabled: false });
    tGeo.rotateX(-Math.PI / 2);
    turret = new THREE.Mesh(tGeo, turretMat);
    turret.name = "turret";
    turret.position.set(tx, H + 0.5, 0);
    group.add(turret);
  }

  // === BARREL ===
  const barrelR = tank.bw * 0.08;
  const barrelLen = tank.bl;
  const barrelY = turret.position.y + tH / 2 - 0.1;
  const barrelStartX = tx + (isArmata ? tank.l * 0.3 : tank.l * 0.42);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(barrelR, barrelR * 1.05, barrelLen, 12), barrelMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(barrelStartX + barrelLen / 2, barrelY, 0);
  group.add(barrel);

  // fume extractor (bulk on barrel)
  const fumeR = barrelR * 1.8;
  const fumePos = barrelStartX + barrelLen * 0.65;
  const fume = new THREE.Mesh(new THREE.CylinderGeometry(fumeR, fumeR, barrelR * 3, 12), darkMat);
  fume.rotation.z = Math.PI / 2;
  fume.position.set(fumePos, barrelY, 0);
  group.add(fume);

  // muzzle brake (T-90M / ZTZ have muzzle brake, western tanks don't)
  if (isT90M || isZTZ) {
    const muzzleR = barrelR * 1.5;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(muzzleR, barrelR * 1.2, barrelR * 4, 12), darkMat);
    muzzle.rotation.z = Math.PI / 2;
    muzzle.position.set(barrelStartX + barrelLen - barrelR * 2, barrelY, 0);
    group.add(muzzle);
  }

  // === BUSTLE AMMO COMPARTMENT ===
  if (isAbrams || isLeopard || isChallenger || isLeclerc || isType10 || isAriete || isK2) {
    const bustle = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.35, tH * 0.8, tank.tw * 0.85), darkMat);
    bustle.position.set(tx - tank.l * 0.55, turretY, 0);
    group.add(bustle);
    // blow-off panels on top
    const panels = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.3, 0.08, tank.tw * 0.7), new THREE.MeshStandardMaterial({ color: 0x556644, roughness: 0.5 }));
    panels.position.set(tx - tank.l * 0.55, turretY + tH * 0.45, 0);
    group.add(panels);
  }

  // === COMMANDER CUPOLA ===
  const cupolaR = isMaus ? 0.5 : 0.3;
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(cupolaR, cupolaR, 0.25, 12), darkMat);
  cupola.position.set(tx + tank.l * 0.15, turretY + tH / 2 + 0.1, tank.tw * 0.25);
  group.add(cupola);

  // commander vision blocks (glass strip)
  const vision = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.5), glassMat);
  vision.position.set(tx + tank.l * 0.15, turretY + tH / 2 + 0.2, tank.tw * 0.25);
  group.add(vision);

  // loader hatch (4-crew tanks only)
  if (tank.cr >= 4) {
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.15, 10), darkMat);
    hatch.position.set(tx + tank.l * 0.15, turretY + tH / 2 + 0.08, -tank.tw * 0.25);
    group.add(hatch);
  }

  // === ERA BLOCKS ===
  if (tank.era) {
    if (isT90M) {
      // Relikt ERA — thick blocks on glacis + turret sides
      for (let i = 0; i < 6; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, W * 1.5), eraMat);
        era.position.set(-L + 0.4 + i * 0.62, H + 0.62, 0);
        group.add(era);
      }
      // turret side Relikt blocks
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const eraT = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.35), eraMat);
          eraT.position.set(tx + tank.l * 0.2 + j * 0.55, turretY + 0.1, side * (tank.tw * 0.48));
          group.add(eraT);
        }
      }
    } else if (isArmata) {
      // Malakhit ERA — wraps around small turret
      for (const side of [-1, 1]) {
        const eraWrap = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.6, tH * 0.5, 0.3), eraMatLight);
        eraWrap.position.set(tx, turretY, side * (tank.tw * 0.42));
        group.add(eraWrap);
      }
      // glacis ERA
      for (let i = 0; i < 4; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, W * 1.4), eraMatLight);
        era.position.set(-L + 0.5 + i * 0.65, H + 0.56, 0);
        group.add(era);
      }
    } else if (isK2) {
      // K2 composite + ERA — front glacis blocks
      for (let i = 0; i < 4; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, W * 1.3), eraMatLight);
        era.position.set(-L + 0.5 + i * 0.6, H + 0.55, 0);
        group.add(era);
      }
      // turret cheek armor
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.8, tH * 0.7, 0.5), eraMatLight);
        cheek.position.set(tx + tank.l * 0.3, turretY, side * (tank.tw * 0.45));
        group.add(cheek);
      }
    } else if (isZTZ) {
      // ZTZ-99A ERA — glacis + turret
      for (let i = 0; i < 5; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, W * 1.3), eraMat);
        era.position.set(-L + 0.4 + i * 0.58, H + 0.56, 0);
        group.add(era);
      }
      for (const side of [-1, 1]) {
        const eraT = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.3), eraMat);
        eraT.position.set(tx + tank.l * 0.25, turretY, side * (tank.tw * 0.46));
        group.add(eraT);
      }
    } else {
      // generic ERA
      for (let i = 0; i < 5; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, W * 1.4), eraMat);
        era.position.set(-L + 1 + i * 0.7, H + 0.55, 0);
        group.add(era);
      }
    }
  }

  // === APS UNITS ===
  if (tank.aps) {
    if (isT90M) {
      // Arena-M — radome on turret roof
      const radome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), apsMat);
      radome.scale.set(1.3, 0.6, 1.3);
      radome.position.set(tx, turretY + tH / 2 + 0.3, 0);
      group.add(radome);
      // side launchers
      for (const side of [-1, 1]) {
        const launcher = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.8), apsMat);
        launcher.position.set(tx + tank.l * 0.3, turretY + tH / 2, side * (tank.tw * 0.45));
        group.add(launcher);
      }
    } else if (isArmata) {
      // Afghanit — large roof-mounted panels
      for (let i = 0; i < 3; i++) {
        const afghanit = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.2, 0.35), apsMat);
        afghanit.position.set(tx - 0.3 + i * 0.4, turretY + tH * 0.4, 0);
        group.add(afghanit);
      }
      // side radar panels
      for (const side of [-1, 1]) {
        const radar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.6), apsMat);
        radar.position.set(tx + tank.l * 0.3, turretY + 0.1, side * (tank.tw * 0.48));
        group.add(radar);
      }
    } else if (isK2) {
      // KAPS — side-mounted launchers
      for (const side of [-1, 1]) {
        const kaps = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.25), apsMat);
        kaps.position.set(tx + tank.l * 0.2, turretY + tH * 0.3, side * (tank.tw * 0.5));
        group.add(kaps);
      }
    } else if (isZTZ) {
      // GL-5 — turret roof panels
      for (const side of [-1, 1]) {
        const gl5 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), apsMat);
        gl5.position.set(tx + tank.l * 0.1, turretY + tH / 2 + 0.1, side * (tank.tw * 0.3));
        group.add(gl5);
      }
    } else if (isMerkava) {
      // Trophy — wind sensor + interceptors
      const windSensor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 8), apsMat);
      windSensor.position.set(tx - tank.l * 0.3, turretY + tH / 2 + 0.2, 0);
      group.add(windSensor);
      for (const side of [-1, 1]) {
        const trophy = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.2), apsMat);
        trophy.position.set(tx + tank.l * 0.35, turretY + tH * 0.3, side * (tank.tw * 0.48));
        group.add(trophy);
      }
    } else {
      // generic APS
      for (const side of [-1, 1]) {
        const aps = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), apsMat);
        aps.position.set(tx + tank.l * 0.45, turretY + tH * 0.4, side * (tank.tw * 0.5));
        group.add(aps);
      }
    }
  }

  // === TAIL LIGHTS ===
  for (const side of [-1, 1]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.1), new THREE.MeshStandardMaterial({ color: 0xff3300, emissive: 0xff3300, emissiveIntensity: 0.5 }));
    light.position.set(tank.L / 2 + 0.05, 0.8, side * (W * 0.8));
    group.add(light);
  }

  // === HULL MACHINE GUN (Abrams loader MG) ===
  if (isAbrams) {
    const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), barrelMat);
    mg.rotation.z = Math.PI / 2;
    mg.position.set(tx + tank.l * 0.1, turretY + tH / 2 + 0.25, -tank.tw * 0.25);
    group.add(mg);
  }

  // === ARAMTA remote weapon station ===
  if (isArmata) {
    const rws = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.4), darkMat);
    rws.position.set(tx + tank.l * 0.1, turretY + tH * 0.5 + 0.1, 0);
    group.add(rws);
    const rwsGun = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), barrelMat);
    rwsGun.rotation.z = Math.PI / 2;
    rwsGun.position.set(tx + tank.l * 0.1 + 0.35, turretY + tH * 0.5 + 0.1, 0);
    group.add(rwsGun);
  }
}
