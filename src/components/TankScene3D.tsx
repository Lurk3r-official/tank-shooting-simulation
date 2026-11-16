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

function buildTank(group: THREE.Group, tank: typeof TANKS[0]) {
  // clear
  while (group.children.length > 0) {
    const c = group.children[0];
    group.remove(c);
    if (c instanceof THREE.Mesh) { c.geometry.dispose(); (c.material as THREE.Material).dispose(); }
  }

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x4a5a3c, roughness: 0.7, metalness: 0.3 });
  const turretMat = new THREE.MeshStandardMaterial({ color: 0x556644, roughness: 0.7, metalness: 0.3 });
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x333a2a, roughness: 0.5, metalness: 0.6 });
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });

  const L = tank.L * 0.5, W = tank.W * 0.5, H = tank.H;

  // hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(tank.L, H, tank.W), hullMat);
  hull.position.y = H / 2 + 0.5;
  group.add(hull);

  // tracks
  for (const side of [-1, 1]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(tank.L + 0.5, 0.6, 0.6), trackMat);
    track.position.set(0, 0.3, side * (W + 0.1));
    group.add(track);
  }

  // wheels
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.5, 12);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const wheel = new THREE.Mesh(wheelGeo, trackMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(-L + 0.5 + i * (tank.L - 1) / 6, 0.35, side * (W + 0.1));
      group.add(wheel);
    }
  }

  // turret
  const turret = new THREE.Mesh(new THREE.BoxGeometry(tank.l, tank.th + 0.3, tank.tw), turretMat);
  turret.name = "turret";
  const tx = (tank.x - tank.L / 2) * 0.5;
  turret.position.set(tx, H + 0.5 + (tank.th + 0.3) / 2, 0);
  group.add(turret);

  // barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(tank.bw * 0.08, tank.bw * 0.08, tank.bl, 8), barrelMat);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(tx + tank.bl / 2 + tank.l / 2, H + 0.5 + (tank.th + 0.3) / 2, 0);
  group.add(barrel);

  // ERA blocks (visual)
  if (tank.era) {
    const eraMat = new THREE.MeshStandardMaterial({ color: 0xa8642e, roughness: 0.6 });
    for (let i = 0; i < 5; i++) {
      const era = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, W * 1.4), eraMat);
      era.position.set(-L + 1 + i * 0.7, H + 0.55, 0);
      group.add(era);
    }
    // turret ERA
    for (const side of [-1, 1]) {
      const eraT = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.4), eraMat);
      eraT.position.set(tx + tank.l * 0.4, H + 1.2, side * (tank.tw * 0.4));
      group.add(eraT);
    }
  }

  // APS (visual indicator)
  if (tank.aps) {
    const apsMat = new THREE.MeshStandardMaterial({ color: 0x1d9e75, emissive: 0x1d9e75, emissiveIntensity: 0.3 });
    for (const side of [-1, 1]) {
      const aps = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), apsMat);
      aps.position.set(tx + tank.l * 0.45, H + 1.4, side * (tank.tw * 0.5));
      group.add(aps);
    }
  }
}
