import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { TANKS, PROJECTILES, type TankDef, type Proj } from "../sim/tankData";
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
    projectile: THREE.Group;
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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    // lights
    const ambient = new THREE.AmbientLight(0x556677, 0.6);
    scene.add(ambient);
    const dir = new THREE.DirectionalLight(0xfff5e0, 1.2);
    dir.position.set(20, 30, 15);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 0.5;
    dir.shadow.camera.far = 80;
    dir.shadow.camera.left = -30;
    dir.shadow.camera.right = 30;
    dir.shadow.camera.top = 30;
    dir.shadow.camera.bottom = -30;
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0x8899ff, 0.4);
    dir2.position.set(-15, 20, -10);
    scene.add(dir2);

    // ground
    const groundGeo = new THREE.PlaneGeometry(200, 200);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.9 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // grid
    const grid = new THREE.GridHelper(100, 50, 0x2a3340, 0x1a1f26);
    scene.add(grid);

    // tank group
    const tankGroup = new THREE.Group();
    scene.add(tankGroup);

    // projectile group (will hold different shapes per ammo type)
    const projectile = new THREE.Group();
    projectile.visible = false;
    scene.add(projectile);

    // target marker
    const markerGeo = new THREE.RingGeometry(0.5, 0.7, 24);
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xf0a331, side: THREE.DoubleSide });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    marker.rotation.x = -Math.PI / 2;
    scene.add(marker);

    sceneRef.current = { scene, camera, renderer, tankGroup, projectile, trail: null, targetPoint: new THREE.Vector3(0, 1.5, 0) };

    buildTank(tankGroup, tank);
    buildProjectile(projectile, proj);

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

  // rebuild projectile on selection change
  useEffect(() => {
    const s = sceneRef.current;
    if (!s) return;
    buildProjectile(s.projectile, proj);
  }, [projIdx, proj]);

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
    // orient projectile toward target
    const dir3 = endPos.clone().sub(startPos).normalize();
    s.projectile.lookAt(endPos);

    if (s.trail) { s.scene.remove(s.trail); s.trail = null; }

    const trailPoints: THREE.Vector3[] = [];
    const trailGeo = new THREE.BufferGeometry();
    const trailMat = new THREE.LineBasicMaterial({ color: proj.c ? new THREE.Color(proj.c) : 0xffd980, transparent: true, opacity: 0.7 });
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
      pos.y += 6 * Math.sin(q * Math.PI);
      s.projectile.position.copy(pos);

      trailPoints.push(pos.clone());
      trailGeo.setFromPoints(trailPoints);
      s.trail!.geometry = trailGeo;

      if (q >= 1 && !resolved) {
        resolved = true;
        s.projectile.visible = false;
        if (evalCtx.rico) sfx.ricochet();
        else if (evalCtx.sev === 2) sfx.penetration();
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
        const debrisCount = evalCtx.sev === 2 ? 30 : 15;
        for (let i = 0; i < debrisCount; i++) {
          const dg = new THREE.BoxGeometry(0.12 + Math.random() * 0.1, 0.08 + Math.random() * 0.06, 0.12 + Math.random() * 0.1);
          const dm = new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0xd85a30 : i % 3 === 1 ? 0x888780 : 0x4a4a3a });
          const debris = new THREE.Mesh(dg, dm);
          debris.position.copy(endPos);
          debris.castShadow = true;
          debrisGroup.add(debris);
          debrisArr.push({ mesh: debris, vel: new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 7, (Math.random() - 0.5) * 10) });
        }
        s.scene.add(debrisGroup);

        // smoke cloud
        const smokeGroup = new THREE.Group();
        const smokeArr: { mesh: THREE.Mesh; vel: THREE.Vector3 }[] = [];
        for (let i = 0; i < 12; i++) {
          const sg = new THREE.SphereGeometry(0.3 + Math.random() * 0.3, 8, 6);
          const sm = new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0.6 });
          const smoke = new THREE.Mesh(sg, sm);
          smoke.position.copy(endPos);
          smokeGroup.add(smoke);
          smokeArr.push({ mesh: smoke, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2) });
        }
        s.scene.add(smokeGroup);

        let flashT = 0;
        const flashAnim = setInterval(() => {
          flashT += 0.016;
          const fq = flashT / 1.2;
          if (fq >= 1) {
            clearInterval(flashAnim);
            s.scene.remove(flash);
            s.scene.remove(debrisGroup);
            s.scene.remove(smokeGroup);
            if (s.trail) { s.scene.remove(s.trail); s.trail = null; }
            return;
          }
          flash.scale.setScalar(1 + fq * 10);
          (flash.material as THREE.MeshBasicMaterial).opacity = 1 - fq;
          for (const d of debrisArr) {
            d.mesh.position.add(d.vel.clone().multiplyScalar(0.016));
            d.vel.y -= 0.35;
            d.mesh.rotation.x += 0.2;
            d.mesh.rotation.z += 0.15;
            (d.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 1 - fq);
            (d.mesh.material as THREE.MeshStandardMaterial).transparent = true;
          }
          for (const sm of smokeArr) {
            sm.mesh.position.add(sm.vel.clone().multiplyScalar(0.016));
            sm.vel.multiplyScalar(0.97);
            sm.mesh.scale.setScalar(1 + fq * 3);
            (sm.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.6 * (1 - fq));
          }
        }, 16);

        // cook-off turret fly
        if (evalCtx.sev === 2 && !tank.vent) {
          const turret = s.tankGroup.children.find((c) => c.name === "turret");
          if (turret) {
            let flyT = 0;
            const flyAnim = setInterval(() => {
              flyT += 0.016;
              turret.position.y = (turret.userData.baseY ?? turret.position.y) + flyT * 10;
              turret.rotation.z = flyT * 2;
              turret.rotation.x = flyT * 0.8;
              if (flyT > 2.5) clearInterval(flyAnim);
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

      {tank.desc && (
        <div className="mb-3 bg-neutral-900/70 border border-neutral-800 rounded-xl p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-bold text-amber-400">{tank.n}</span>
            <span className="text-neutral-600">|</span>
            <span className="text-neutral-400">{tank.desc.origin} · {tank.desc.year} · {tank.desc.mass} · {tank.desc.gun}</span>
          </div>
          <p className="text-[11px] text-neutral-400 leading-relaxed">{tank.desc.design}</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="text-[10px] font-bold text-emerald-400 uppercase mb-0.5">Güçlü Yönler</div>
              {tank.desc.strongPoints.slice(0, 3).map((s, i) => (
                <div key={i} className="text-[10px] text-neutral-500 flex items-start gap-1"><span className="text-emerald-500">+</span> {s}</div>
              ))}
            </div>
            <div>
              <div className="text-[10px] font-bold text-red-400 uppercase mb-0.5">Zayıf Noktalar</div>
              {tank.desc.weakSpots.slice(0, 3).map((s, i) => (
                <div key={i} className="text-[10px] text-neutral-500 flex items-start gap-1"><span className="text-red-500">!</span> {s}</div>
              ))}
            </div>
          </div>
        </div>
      )}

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

// === MATERIALS CACHE ===
function makeMats(baseHex: string) {
  const baseCol = new THREE.Color(baseHex);
  return {
    hull: new THREE.MeshStandardMaterial({ color: baseCol.clone().multiplyScalar(0.72), roughness: 0.75, metalness: 0.25 }),
    turret: new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.6, metalness: 0.3 }),
    barrel: new THREE.MeshStandardMaterial({ color: 0x2a2a22, roughness: 0.35, metalness: 0.75 }),
    track: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 }),
    dark: new THREE.MeshStandardMaterial({ color: baseCol.clone().multiplyScalar(0.45), roughness: 0.8, metalness: 0.2 }),
    era: new THREE.MeshStandardMaterial({ color: 0xa8642e, roughness: 0.6, metalness: 0.2 }),
    eraLight: new THREE.MeshStandardMaterial({ color: 0xc07835, roughness: 0.55, metalness: 0.2 }),
    aps: new THREE.MeshStandardMaterial({ color: 0x1d9e75, emissive: 0x1d9e75, emissiveIntensity: 0.25 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.7 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x555548, roughness: 0.4, metalness: 0.7 }),
  };
}

function disposeChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    const c = group.children[0];
    group.remove(c);
    c.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else (child.material as THREE.Material).dispose();
      }
    });
  }
}

// === SLOPED HULL SHAPE ===
function makeHullGeometry(L: number, H: number, W: number, frontSlope: number, rearSlope: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const fs = frontSlope;
  const rs = rearSlope;
  shape.moveTo(-L / 2, -W / 2);
  shape.lineTo(L / 2 - rs, -W / 2);
  shape.lineTo(L / 2, -W / 2 + 0.15);
  shape.lineTo(L / 2, W / 2 - 0.15);
  shape.lineTo(L / 2 - rs, W / 2);
  shape.lineTo(-L / 2, W / 2);
  shape.lineTo(-L / 2 + fs * 0.3, W / 2 - fs * 0.2);
  shape.lineTo(-L / 2 + fs * 0.3, -W / 2 + fs * 0.2);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: H, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// === TURRET SHAPES ===
function makeAngularTurret(l: number, th: number, tw: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-l / 2, -tw / 2);
  shape.lineTo(l / 2 - 0.6, -tw / 2);
  shape.lineTo(l / 2, -tw / 2 + 0.12);
  shape.lineTo(l / 2, tw / 2 - 0.12);
  shape.lineTo(l / 2 - 0.6, tw / 2);
  shape.lineTo(-l / 2, tw / 2);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeCastTurret(l: number, th: number, tw: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const m = new THREE.Matrix4().makeScale(l * 0.35, th * 0.8, tw * 0.4);
  geo.applyMatrix4(m);
  return geo;
}

// === BUILD TANK ===
function buildTank(group: THREE.Group, tank: TankDef) {
  disposeChildren(group);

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
  const isWestern = isAbrams || isLeopard || isChallenger || isLeclerc || isAriete || isMerkava;
  const isAutoloader = isT90M || isZTZ || isK2 || isArmata || isLeclerc || isType10;

  const M = makeMats(tank.lc[0] as string);
  const L = tank.L * 0.5, W = tank.W * 0.5, H = tank.H;
  const tH = tank.th + 0.4;

  // === HULL ===
  let hullGeo: THREE.BufferGeometry;
  if (isMaus) {
    hullGeo = new THREE.BoxGeometry(tank.L, H * 1.3, tank.W);
  } else if (isArmata) {
    hullGeo = new THREE.BoxGeometry(tank.L, H, tank.W);
  } else if (isMerkava) {
    hullGeo = makeHullGeometry(tank.L, H, tank.W, 1.5, 0.3);
  } else {
    hullGeo = makeHullGeometry(tank.L, H, tank.W, 1.0, 0.4);
  }
  const hull = new THREE.Mesh(hullGeo, M.hull);
  hull.position.y = H / 2 + 0.5;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // glacis plate (sloped front armor)
  const glacisAngle = isMerkava ? 0.35 : isMaus ? 0.1 : 0.25;
  const glacisGeo = new THREE.BoxGeometry(1.5, 0.15, tank.W * 0.92);
  const glacis = new THREE.Mesh(glacisGeo, M.dark);
  glacis.position.set(-tank.L / 2 + 0.8, H + 0.45, 0);
  glacis.rotation.z = glacisAngle;
  group.add(glacis);

  // upper front plate
  const upperFront = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, tank.W * 0.9), M.dark);
  upperFront.position.set(-tank.L / 2 + 1.5, H + 0.6, 0);
  upperFront.rotation.z = glacisAngle * 0.5;
  group.add(upperFront);

  // engine deck
  if (isMerkava) {
    const engDeck = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, tank.W * 0.9), M.dark);
    engDeck.position.set(-tank.L / 2 + 1.5, H + 0.65, 0);
    group.add(engDeck);
    // rear door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 1.2), M.dark);
    door.position.set(tank.L / 2 + 0.05, 0.9, 0);
    group.add(door);
  } else {
    const engDeck = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, tank.W * 0.85), M.dark);
    engDeck.position.set(tank.L / 2 - 1.0, H + 0.6, 0);
    group.add(engDeck);
    // exhaust
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 8), M.metal);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.set(tank.L / 2 - 0.3, H * 0.6, W * 0.8);
    group.add(exhaust);
  }

  // fenders (side skirts)
  for (const side of [-1, 1]) {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(tank.L * 0.92, 0.08, 0.3), M.dark);
    fender.position.set(0, H * 0.7, side * (W + 0.15));
    group.add(fender);
  }

  // === TRACKS ===
  const trackH = isMaus ? 0.9 : 0.55;
  const trackW = isMaus ? 0.7 : 0.5;
  for (const side of [-1, 1]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(tank.L + 0.3, trackH, trackW), M.track);
    track.position.set(0, trackH / 2 + 0.1, side * (W + 0.1));
    track.castShadow = true;
    group.add(track);
    // track return roller (top run)
    const topRun = new THREE.Mesh(new THREE.BoxGeometry(tank.L * 0.85, 0.15, trackW * 0.8), M.track);
    topRun.position.set(0, trackH + 0.15, side * (W + 0.1));
    group.add(topRun);
  }

  // wheels
  const wheelR = isMaus ? 0.5 : isArmata ? 0.42 : 0.36;
  const wheelCount = isMaus ? 12 : isArmata ? 8 : 7;
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.4, 16);
  for (const side of [-1, 1]) {
    for (let i = 0; i < wheelCount; i++) {
      const wheel = new THREE.Mesh(wheelGeo, M.track);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(-L + 0.5 + i * (tank.L - 1) / (wheelCount - 1), wheelR + 0.1, side * (W + 0.1));
      wheel.castShadow = true;
      group.add(wheel);
      // hub
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.4, wheelR * 0.4, 0.42, 8), M.metal);
      hub.rotation.x = Math.PI / 2;
      hub.position.copy(wheel.position);
      group.add(hub);
    }
    // drive sprocket
    const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 1.15, wheelR * 1.15, 0.45, 12), M.metal);
    sprocket.rotation.x = Math.PI / 2;
    sprocket.position.set(L + 0.3, wheelR + 0.1, side * (W + 0.1));
    group.add(sprocket);
    // idler
    const idler = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 1.0, wheelR * 1.0, 0.45, 10), M.metal);
    idler.rotation.x = Math.PI / 2;
    idler.position.set(-L - 0.3, wheelR + 0.1, side * (W + 0.1));
    group.add(idler);
  }

  // === TURRET ===
  const tx = (tank.x - tank.L / 2) * 0.5;
  const turretY = H + 0.5 + tH / 2;
  let turret: THREE.Mesh;

  if (isArmata) {
    // very small flat turret box
    turret = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.75, tH * 0.6, tank.tw * 0.8), M.turret);
    turret.name = "turret";
    turret.position.set(tx, H + 0.5 + tH * 0.3, 0);
    turret.castShadow = true;
    group.add(turret);
    // crew capsule in hull front
    const capsule = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 1.5), M.dark);
    capsule.position.set(tx - tank.l * 0.5, H + 0.8, 0);
    group.add(capsule);
  } else if (isT90M || isZTZ) {
    // cast hemispherical turret
    turret = new THREE.Mesh(makeCastTurret(tank.l, tH, tank.tw), M.turret);
    turret.name = "turret";
    turret.position.set(tx, H + 0.5, 0);
    turret.castShadow = true;
    group.add(turret);
    // flat bottom plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(tank.l, 0.18, tank.tw), M.dark);
    plate.position.set(tx, H + 0.55, 0);
    group.add(plate);
  } else {
    // angular western-style turret
    turret = new THREE.Mesh(makeAngularTurret(tank.l, tH, tank.tw), M.turret);
    turret.name = "turret";
    turret.position.set(tx, H + 0.5, 0);
    turret.castShadow = true;
    group.add(turret);
  }

  turret.userData.baseY = turret.position.y;

  // turret frontal armor wedge (western tanks + K2)
  if (isWestern || isK2 || isType10) {
    for (const side of [-1, 1]) {
      const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.6, tH * 0.7, 0.4), M.dark);
      wedge.position.set(tx + tank.l * 0.35, turretY, side * (tank.tw * 0.35));
      wedge.rotation.y = side * 0.3;
      group.add(wedge);
    }
  }

  // === BARREL ===
  const barrelR = isMaus ? 0.09 : 0.06;
  const barrelLen = tank.bl;
  const barrelY = turret.position.y + tH / 2 - 0.15;
  const barrelStartX = tx + (isArmata ? tank.l * 0.3 : tank.l * 0.4);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(barrelR, barrelR * 1.05, barrelLen, 16), M.barrel);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(barrelStartX + barrelLen / 2, barrelY, 0);
  barrel.castShadow = true;
  group.add(barrel);

  // fume extractor (thermal sleeve bulge)
  const fumeR = barrelR * 2.0;
  const fumePos = barrelStartX + barrelLen * 0.62;
  const fume = new THREE.Mesh(new THREE.CylinderGeometry(fumeR, fumeR, barrelR * 4, 16), M.dark);
  fume.rotation.z = Math.PI / 2;
  fume.position.set(fumePos, barrelY, 0);
  group.add(fume);

  // thermal sleeve (covers most of barrel on western tanks)
  if (isWestern || isK2 || isType10) {
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(barrelR * 1.3, barrelR * 1.3, barrelLen * 0.55, 12), M.dark);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.set(barrelStartX + barrelLen * 0.35, barrelY, 0);
    group.add(sleeve);
  }

  // muzzle brake (Soviet/Chinese style)
  if (isT90M || isZTZ) {
    const muzzleR = barrelR * 1.6;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(muzzleR, barrelR * 1.3, barrelR * 5, 16), M.metal);
    muzzle.rotation.z = Math.PI / 2;
    muzzle.position.set(barrelStartX + barrelLen - barrelR * 2.5, barrelY, 0);
    group.add(muzzle);
    // slots on muzzle brake
    for (let i = 0; i < 2; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(barrelR * 0.5, barrelR * 3, muzzleR * 2.2), M.track);
      slot.position.set(barrelStartX + barrelLen - barrelR * (2 + i * 1.5), barrelY, 0);
      group.add(slot);
    }
  }

  // === BUSTLE AMMO COMPARTMENT ===
  if (isWestern || isK2 || isType10) {
    const bustle = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.32, tH * 0.75, tank.tw * 0.82), M.dark);
    bustle.position.set(tx - tank.l * 0.52, turretY, 0);
    bustle.castShadow = true;
    group.add(bustle);
    // blow-off panels on top
    const panels = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.28, 0.06, tank.tw * 0.7), M.metal);
    panels.position.set(tx - tank.l * 0.52, turretY + tH * 0.42, 0);
    group.add(panels);
    // panel seams
    for (let i = -1; i <= 1; i++) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, tank.tw * 0.7), M.track);
      seam.position.set(tx - tank.l * 0.52 + i * 0.2, turretY + tH * 0.43, 0);
      group.add(seam);
    }
  }

  // === COMMANDER CUPOLA ===
  const cupolaR = isMaus ? 0.55 : 0.32;
  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(cupolaR, cupolaR * 1.05, 0.28, 16), M.dark);
  cupola.position.set(tx + tank.l * 0.12, turretY + tH / 2 + 0.12, tank.tw * 0.22);
  cupola.castShadow = true;
  group.add(cupola);

  // vision blocks around cupola
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const vb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), M.glass);
    vb.position.set(
      tx + tank.l * 0.12 + Math.cos(a) * cupolaR * 0.9,
      turretY + tH / 2 + 0.22,
      tank.tw * 0.22 + Math.sin(a) * cupolaR * 0.9
    );
    vb.rotation.y = a;
    group.add(vb);
  }

  // gunner sight (separate on western tanks)
  if (isWestern || isK2) {
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.15), M.glass);
    sight.position.set(tx + tank.l * 0.3, turretY + tH / 2 + 0.05, -tank.tw * 0.3);
    group.add(sight);
  }

  // loader hatch (4-crew only)
  if (tank.cr >= 4 && !isArmata) {
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.15, 12), M.dark);
    hatch.position.set(tx + tank.l * 0.12, turretY + tH / 2 + 0.08, -tank.tw * 0.22);
    group.add(hatch);
  }

  // === ERA BLOCKS ===
  if (tank.era) {
    if (isT90M) {
      // Relikt — glacis + turret sides + cheek
      for (let i = 0; i < 6; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, W * 1.6), M.era);
        era.position.set(-L + 0.3 + i * 0.6, H + 0.65, 0);
        era.castShadow = true;
        group.add(era);
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const eraT = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.75, 0.35), M.era);
          eraT.position.set(tx + tank.l * 0.15 + j * 0.5, turretY + 0.05, side * (tank.tw * 0.5));
          group.add(eraT);
        }
      }
      // turret top ERA
      const topEra = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.4, 0.15, tank.tw * 0.7), M.era);
      topEra.position.set(tx + tank.l * 0.1, turretY + tH / 2 + 0.05, 0);
      group.add(topEra);
    } else if (isArmata) {
      // Malakhit — wraps turret + glacis
      for (const side of [-1, 1]) {
        const eraWrap = new THREE.Mesh(new THREE.BoxGeometry(tank.l * 0.55, tH * 0.6, 0.35), M.eraLight);
        eraWrap.position.set(tx, turretY, side * (tank.tw * 0.45));
        group.add(eraWrap);
      }
      for (let i = 0; i < 4; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, W * 1.5), M.eraLight);
        era.position.set(-L + 0.4 + i * 0.65, H + 0.6, 0);
        group.add(era);
      }
    } else if (isK2) {
      for (let i = 0; i < 4; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, W * 1.3), M.eraLight);
        era.position.set(-L + 0.4 + i * 0.6, H + 0.58, 0);
        group.add(era);
      }
      for (const side of [-1, 1]) {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.7, tH * 0.7, 0.5), M.eraLight);
        cheek.position.set(tx + tank.l * 0.28, turretY, side * (tank.tw * 0.42));
        group.add(cheek);
      }
    } else if (isZTZ) {
      for (let i = 0; i < 5; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, W * 1.3), M.era);
        era.position.set(-L + 0.3 + i * 0.55, H + 0.58, 0);
        group.add(era);
      }
      for (const side of [-1, 1]) {
        const eraT = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.3), M.era);
        eraT.position.set(tx + tank.l * 0.22, turretY, side * (tank.tw * 0.48));
        group.add(eraT);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, W * 1.4), M.era);
        era.position.set(-L + 0.8 + i * 0.65, H + 0.55, 0);
        group.add(era);
      }
    }
  }

  // === APS UNITS ===
  if (tank.aps) {
    if (isT90M) {
      // Arena-M radome
      const radome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.aps);
      radome.scale.set(1.4, 0.6, 1.4);
      radome.position.set(tx, turretY + tH / 2 + 0.3, 0);
      group.add(radome);
      for (const side of [-1, 1]) {
        const launcher = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.9), M.aps);
        launcher.position.set(tx + tank.l * 0.25, turretY + tH / 2, side * (tank.tw * 0.42));
        group.add(launcher);
      }
    } else if (isArmata) {
      // Afghanit roof panels + side radar
      for (let i = 0; i < 4; i++) {
        const af = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.3), M.aps);
        af.position.set(tx - 0.35 + i * 0.35, turretY + tH * 0.45, 0);
        group.add(af);
      }
      for (const side of [-1, 1]) {
        const radar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.7), M.aps);
        radar.position.set(tx + tank.l * 0.25, turretY + 0.1, side * (tank.tw * 0.48));
        group.add(radar);
      }
    } else if (isK2) {
      for (const side of [-1, 1]) {
        const kaps = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.22), M.aps);
        kaps.position.set(tx + tank.l * 0.15, turretY + tH * 0.3, side * (tank.tw * 0.5));
        group.add(kaps);
      }
    } else if (isZTZ) {
      for (const side of [-1, 1]) {
        const gl5 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.28), M.aps);
        gl5.position.set(tx + tank.l * 0.08, turretY + tH / 2 + 0.1, side * (tank.tw * 0.3));
        group.add(gl5);
      }
    } else if (isMerkava) {
      const windSensor = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 8), M.aps);
      windSensor.position.set(tx - tank.l * 0.3, turretY + tH / 2 + 0.25, 0);
      group.add(windSensor);
      for (const side of [-1, 1]) {
        const trophy = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.18), M.aps);
        trophy.position.set(tx + tank.l * 0.32, turretY + tH * 0.3, side * (tank.tw * 0.48));
        group.add(trophy);
      }
    } else if (isAbrams) {
      // Trophy APS (SEPv3 optional)
      for (const side of [-1, 1]) {
        const trophy = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.2), M.aps);
        trophy.position.set(tx + tank.l * 0.38, turretY + tH * 0.35, side * (tank.tw * 0.48));
        group.add(trophy);
      }
    } else {
      for (const side of [-1, 1]) {
        const aps = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.25), M.aps);
        aps.position.set(tx + tank.l * 0.42, turretY + tH * 0.4, side * (tank.tw * 0.48));
        group.add(aps);
      }
    }
  }

  // === TAIL LIGHTS ===
  for (const side of [-1, 1]) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.15, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xff3300, emissive: 0xff3300, emissiveIntensity: 0.5 })
    );
    light.position.set(tank.L / 2 + 0.05, 0.8, side * (W * 0.8));
    group.add(light);
  }

  // === HEADLIGHTS ===
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffaa, emissive: 0xffffaa, emissiveIntensity: 0.4 })
    );
    hl.rotation.z = Math.PI / 2;
    hl.position.set(-tank.L / 2 - 0.05, 0.8, side * (W * 0.7));
    group.add(hl);
  }

  // === ANTENNAS ===
  for (let i = 0; i < 2; i++) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.5, 4), M.metal);
    ant.position.set(tx - tank.l * 0.35 + i * 0.3, turretY + tH / 2 + 1.2, 0);
    group.add(ant);
  }

  // === HULL MG (Abrams loader) ===
  if (isAbrams) {
    const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 6), M.barrel);
    mg.rotation.z = Math.PI / 2;
    mg.position.set(tx + tank.l * 0.08, turretY + tH / 2 + 0.3, -tank.tw * 0.22);
    group.add(mg);
    const mgMount = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), M.dark);
    mgMount.position.set(tx + tank.l * 0.08 - 0.35, turretY + tH / 2 + 0.25, -tank.tw * 0.22);
    group.add(mgMount);
  }

  // === ARMATA RWS ===
  if (isArmata) {
    const rws = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.45), M.dark);
    rws.position.set(tx + tank.l * 0.05, turretY + tH * 0.5 + 0.12, 0);
    group.add(rws);
    const rwsGun = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), M.barrel);
    rwsGun.rotation.z = Math.PI / 2;
    rwsGun.position.set(tx + tank.l * 0.05 + 0.4, turretY + tH * 0.5 + 0.12, 0);
    group.add(rwsGun);
  }

  // === MAUS secondary gun ===
  if (isMaus) {
    const secBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 12), M.barrel);
    secBarrel.rotation.z = Math.PI / 2;
    secBarrel.position.set(barrelStartX + 0.8, barrelY - 0.25, 0);
    group.add(secBarrel);
  }

  // === SIDE SKIRT ERA PANELS (for tanks with side ERA) ===
  if (isT90M || isZTZ) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const sideEra = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.15), M.era);
        sideEra.position.set(-L + 1.5 + i * 1.2, H * 0.8, side * (W + 0.22));
        group.add(sideEra);
      }
    }
  }

  // === STORAGE BASKETS (western tanks) ===
  if (isWestern || isK2 || isType10) {
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, tank.tw * 0.7), M.track);
    basket.position.set(tx - tank.l * 0.62, turretY - 0.1, 0);
    group.add(basket);
  }

  // === CROSSHAIR LASER RANGEFINDER BOX ===
  if (isWestern || isK2 || isType10 || isLeclerc) {
    const lrf = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.1), M.metal);
    lrf.position.set(tx + tank.l * 0.38, turretY + tH / 2 + 0.02, tank.tw * 0.35);
    group.add(lrf);
  }
}

// === PROJECTILE MODELS ===
function buildProjectile(group: THREE.Group, proj: Proj) {
  disposeChildren(group);
  const color = proj.c ?? "#888780";
  const col = new THREE.Color(color);

  const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.8, emissive: col, emissiveIntensity: 0.15 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xffd980, roughness: 0.2, metalness: 0.9, emissive: 0xff8800, emissiveIntensity: 0.3 });
  const finMat = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.7), roughness: 0.4, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.6 });

  if (proj.ty === "ke") {
    // APFSDS — long thin dart with sabot and fins
    const dartLen = 1.5;
    const dartR = 0.04;

    // penetrator rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(dartR, dartR, dartLen, 12), bodyMat);
    rod.rotation.z = Math.PI / 2;
    group.add(rod);

    // pointed tip
    const tip = new THREE.Mesh(new THREE.ConeGeometry(dartR, 0.3, 12), tipMat);
    tip.rotation.z = -Math.PI / 2;
    tip.position.x = dartLen / 2 + 0.15;
    group.add(tip);

    // sabot petals (3 around the rod)
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const sabot = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.1), finMat);
      sabot.position.set(-dartLen * 0.2, Math.sin(angle) * 0.06, Math.cos(angle) * 0.06);
      sabot.rotation.x = angle;
      group.add(sabot);
    }

    // fin assembly at rear
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, 0.18), finMat);
      fin.position.set(-dartLen / 2 + 0.1, Math.sin(angle) * 0.05, Math.cos(angle) * 0.05);
      fin.rotation.x = angle;
      group.add(fin);
    }

    // tracer glow
    const tracer = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glowMat);
    tracer.position.x = -dartLen / 2 - 0.1;
    group.add(tracer);

  } else if (proj.ty === "hc" && proj.sl) {
    // ATGM missile — cylindrical body with nose cone, fins, and exhaust
    const bodyLen = 1.2;
    const bodyR = 0.09;

    // main body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR, bodyLen, 12), bodyMat);
    body.rotation.z = Math.PI / 2;
    group.add(body);

    // nose cone
    const nose = new THREE.Mesh(new THREE.ConeGeometry(bodyR, 0.35, 12), tipMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = bodyLen / 2 + 0.17;
    group.add(nose);

    // tandem charge (small front charge for ERA defeat)
    if (proj.tan) {
      const tandem = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 0.6, bodyR * 0.6, 0.2, 8), finMat);
      tandem.rotation.z = Math.PI / 2;
      tandem.position.x = bodyLen / 2 + 0.42;
      group.add(tandem);
    }

    // folding fins (4 at rear)
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 0.15), finMat);
      fin.position.set(-bodyLen / 2 + 0.1, Math.sin(angle) * bodyR, Math.cos(angle) * bodyR);
      fin.rotation.x = angle;
      group.add(fin);
    }

    // canard fins (front, for guidance)
    if (proj.top) {
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.1), finMat);
        canard.position.set(bodyLen / 2 - 0.15, Math.sin(angle) * bodyR, Math.cos(angle) * bodyR);
        canard.rotation.x = angle;
        group.add(canard);
      }
    }

    // exhaust glow
    const exhaust = new THREE.Mesh(new THREE.ConeGeometry(bodyR * 0.7, 0.4, 8), glowMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.x = -bodyLen / 2 - 0.2;
    group.add(exhaust);

  } else if (proj.ty === "hc" && (proj.he ?? 0) > 3 && !proj.sl) {
    // HE-FRAG shell — fat body with rounded nose
    const bodyLen = 0.9;
    const bodyR = 0.12;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR * 0.95, bodyLen, 16), bodyMat);
    body.rotation.z = Math.PI / 2;
    group.add(body);

    // rounded nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(bodyR, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), tipMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = bodyLen / 2;
    group.add(nose);

    // driving band
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 1.1, bodyR * 1.1, 0.08, 12), finMat);
    band.rotation.z = Math.PI / 2;
    band.position.x = bodyLen / 2 - 0.2;
    group.add(band);

    // base fins (small)
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.01, 0.08), finMat);
      fin.position.set(-bodyLen / 2 + 0.05, Math.sin(angle) * bodyR, Math.cos(angle) * bodyR);
      fin.rotation.x = angle;
      group.add(fin);
    }

  } else if (proj.ty === "hc") {
    // HEAT shell — ogive body with shaped charge nose
    const bodyLen = 1.0;
    const bodyR = 0.1;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR, bodyLen, 12), bodyMat);
    body.rotation.z = Math.PI / 2;
    group.add(body);

    // shaped charge cone nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(bodyR, 0.4, 12), tipMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = bodyLen / 2 + 0.2;
    group.add(nose);

    // driving band
    const band = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 1.12, bodyR * 1.12, 0.07, 12), finMat);
    band.rotation.z = Math.PI / 2;
    band.position.x = bodyLen / 2 - 0.15;
    group.add(band);

    // stabilizer fins
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 0.1), finMat);
      fin.position.set(-bodyLen / 2 + 0.08, Math.sin(angle) * bodyR, Math.cos(angle) * bodyR);
      fin.rotation.x = angle;
      group.add(fin);
    }

  } else if (proj.ty === "ap") {
    // AP shell — large ogive with blunt cap
    const bodyLen = 1.3;
    const bodyR = 0.15;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR * 0.9, bodyLen, 16), bodyMat);
    body.rotation.z = Math.PI / 2;
    group.add(body);

    // ballistic cap
    const cap = new THREE.Mesh(new THREE.ConeGeometry(bodyR, 0.4, 16), tipMat);
    cap.rotation.z = -Math.PI / 2;
    cap.position.x = bodyLen / 2 + 0.2;
    group.add(cap);

    // driving bands (2)
    for (let i = 0; i < 2; i++) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 1.12, bodyR * 1.12, 0.06, 12), finMat);
      band.rotation.z = Math.PI / 2;
      band.position.x = bodyLen / 2 - 0.15 - i * 0.15;
      group.add(band);
    }

  } else if (proj.ty === "mx") {
    // Cruise missile / large missile — long body with wings and tail
    const bodyLen = 2.0;
    const bodyR = 0.15;

    const body = new THREE.Mesh(new THREE.CylinderGeometry(bodyR, bodyR * 0.8, bodyLen, 12), bodyMat);
    body.rotation.z = Math.PI / 2;
    group.add(body);

    // nose
    const nose = new THREE.Mesh(new THREE.ConeGeometry(bodyR, 0.5, 12), tipMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = bodyLen / 2 + 0.25;
    group.add(nose);

    // wings (large)
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.8), finMat);
      wing.position.set(0, 0, side * 0.4);
      group.add(wing);
    }

    // tail fins
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.25), finMat);
      fin.position.set(-bodyLen / 2 + 0.15, Math.sin(angle) * bodyR, Math.cos(angle) * bodyR);
      fin.rotation.x = angle;
      group.add(fin);
    }

    // engine exhaust
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(bodyR * 0.6, bodyR * 0.3, 0.3, 8), glowMat);
    exhaust.rotation.z = Math.PI / 2;
    exhaust.position.x = -bodyLen / 2 - 0.15;
    group.add(exhaust);

  } else {
    // fallback: simple sphere
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), bodyMat);
    group.add(ball);
  }
}
