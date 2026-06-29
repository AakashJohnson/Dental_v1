// 3D geographic map of India — extruded GeoJSON states with a dark HUD style,
// teal theme, college/hospital scatter points, ripples, hover lift and a rotating
// base ring. Adapted to React + three.js from the "three-scope-map" skill recipe.
// 作者全平台ID：宋夏天Dazzle；公众号：送你整个夏天
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const STATUS_COLOR = {
  Recognised: '#4F46E5',
  Permitted: '#3B82F6',
  'Under Inspection': '#FCD34D',
  Deficient: '#FB7185',
  Suspended: '#E11D48',
};

// Equirectangular projection centred on India.
const CENTER = { lng: 81, lat: 22.5 };
const SCALE = 0.92;
const projX = (lng) => (lng - CENTER.lng) * SCALE;
const projY = (lat) => (lat - CENTER.lat) * SCALE;
const DEPTH = 0.55;

export default function IndiaMap3D({ colleges = [], height = 460, className = '' }) {
  const mountRef = useRef(null);
  const [tip, setTip] = useState(null); // { x, y, c }
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;
    let raf, controls, renderer;
    let disposed = false;

    let W = mount.clientWidth || 640;
    let H = height;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, W / H, 0.1, 1000);
    camera.position.set(0, 24, 21);

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    mount.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 16;
    controls.maxDistance = 44;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
    controls.enablePan = false;
    controls.target.set(0, 0, 0);

    scene.add(new THREE.AmbientLight(0x88c8c0, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 0.8);
    key.position.set(10, 24, 12);
    scene.add(key);
    const rim = new THREE.PointLight(0x818CF8, 1.1, 120);
    rim.position.set(-14, 16, -10);
    scene.add(rim);

    const mapGroup = new THREE.Group();
    mapGroup.rotation.x = -Math.PI / 2; // lay flat: XY → XZ, depth → +Y
    scene.add(mapGroup);

    // ── HUD base ring under the map ──
    const ringGroup = new THREE.Group();
    scene.add(ringGroup);
    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(15.5, 15.9, 96),
      new THREE.MeshBasicMaterial({ color: 0x4F46E5, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    ring1.rotation.x = -Math.PI / 2; ring1.position.y = -0.4;
    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(13.6, 13.72, 96),
      new THREE.MeshBasicMaterial({ color: 0x3B82F6, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = -0.4;
    // dashed chase arc
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(16.1, 16.25, 96, 1, 0, Math.PI / 3),
      new THREE.MeshBasicMaterial({ color: 0xA5B4FC, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
    );
    arc.rotation.x = -Math.PI / 2; arc.position.y = -0.38;
    ringGroup.add(ring1, ring2, arc);

    const markerMeshes = [];
    const ripples = [];

    function ringToShape(ring) {
      const shape = new THREE.Shape();
      ring.forEach(([lng, lat], i) => {
        const x = projX(lng), y = projY(lat);
        if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
      });
      return shape;
    }

    function buildStates(geo) {
      const topMat = new THREE.MeshPhongMaterial({
        color: 0x0c2b30, emissive: 0x0a3a38, emissiveIntensity: 0.35,
        transparent: true, opacity: 0.92, shininess: 30, specular: 0x4F46E5,
      });
      const sideMat = new THREE.MeshBasicMaterial({ color: 0x4338CA, transparent: true, opacity: 0.5 });
      const lineMat = new THREE.LineBasicMaterial({ color: 0x818CF8, transparent: true, opacity: 0.55 });

      geo.features.forEach((f) => {
        const g = f.geometry; if (!g) return;
        const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
        polys.forEach((poly) => {
          const outer = poly[0];
          if (!outer || outer.length < 4) return;
          const shape = ringToShape(outer);
          const geom = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false });
          const mesh = new THREE.Mesh(geom, [topMat, sideMat]);
          mapGroup.add(mesh);
          // teal outline along the top edge
          const pts = outer.map(([lng, lat]) => new THREE.Vector3(projX(lng), projY(lat), DEPTH + 0.01));
          const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
          mapGroup.add(line);
        });
      });
    }

    function addMarkers() {
      colleges.forEach((c) => {
        const lat = c.geoLocation?.lat, lng = c.geoLocation?.lng;
        if (lat == null || lng == null) return;
        const x = projX(lng), y = projY(lat);
        const color = new THREE.Color(STATUS_COLOR[c.status] || '#4F46E5');
        // pin (cone) standing on the surface (pre-rotation: along +Z)
        const pinH = 0.9 + Math.min(1.2, (c.chairs || 100) / 220);
        const pin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.13, pinH, 12),
          new THREE.MeshBasicMaterial({ color })
        );
        pin.rotation.x = Math.PI / 2; // cylinder axis (Y) → +Z
        pin.position.set(x, y, DEPTH + pinH / 2);
        pin.userData.college = c;
        mapGroup.add(pin); markerMeshes.push(pin);
        // glowing head
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 16, 16),
          new THREE.MeshBasicMaterial({ color })
        );
        head.position.set(x, y, DEPTH + pinH);
        head.userData.college = c;
        mapGroup.add(head); markerMeshes.push(head);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
        glow.scale.set(0.9, 0.9, 0.9); glow.position.copy(head.position);
        mapGroup.add(glow);
        // ripple ring on the surface
        const rg = new THREE.Mesh(
          new THREE.RingGeometry(0.2, 0.3, 32),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })
        );
        rg.position.set(x, y, DEPTH + 0.02);
        mapGroup.add(rg);
        ripples.push({ mesh: rg, phase: Math.random() });
      });
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hovered = null;
    function onMove(e) {
      const r = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(markerMeshes, false);
      if (hits.length) {
        const c = hits[0].object.userData.college;
        setTip({ x: e.clientX - r.left, y: e.clientY - r.top, c });
        hovered = c;
        renderer.domElement.style.cursor = 'pointer';
      } else if (hovered) {
        hovered = null; setTip(null); renderer.domElement.style.cursor = 'grab';
      }
    }
    renderer.domElement.addEventListener('pointermove', onMove);

    fetch('/maps/india-states.geojson')
      .then((r) => r.json())
      .then((geo) => {
        if (disposed) return;
        buildStates(geo);
        addMarkers();
        setReady(true);
      })
      .catch(() => setFailed(true));

    const clock = new THREE.Clock();
    function animate() {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      controls.update();
      arc.rotation.z = t * 0.5;
      ripples.forEach((rp, i) => {
        const k = (t * 0.7 + rp.phase) % 1;
        const s = 1 + k * 5;
        rp.mesh.scale.set(s, s, s);
        rp.mesh.material.opacity = 0.55 * (1 - k);
      });
      renderer.render(scene, camera);
    }
    animate();

    function onResize() {
      W = mount.clientWidth || W;
      camera.aspect = W / H; camera.updateProjectionMatrix();
      renderer.setSize(W, H);
    }
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onMove);
      controls.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement);
    };
  }, [colleges, height]);

  return (
    <div className={`relative ${className}`} style={{ height }}>
      <div ref={mountRef} className="h-full w-full" style={{ cursor: 'grab' }} />
      {!ready && !failed && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-xs text-white/60">Loading 3D map…</div>
      )}
      {failed && (
        <div className="absolute inset-0 grid place-items-center text-xs text-white/60">3D map unavailable (WebGL)</div>
      )}
      {tip && (
        <div className="pointer-events-none absolute z-20 max-w-[200px] -translate-x-1/2 -translate-y-full rounded-lg border border-white/15 bg-[#0b1f23]/95 px-3 py-2 text-xs text-white shadow-xl backdrop-blur"
          style={{ left: tip.x, top: tip.y - 12 }}>
          <p className="font-semibold leading-tight">{tip.c.name}</p>
          <p className="mt-0.5 text-white/60">{tip.c.city}{tip.c.state ? `, ${tip.c.state}` : ''}</p>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: STATUS_COLOR[tip.c.status] || '#4F46E5' }} />
            <span className="text-white/75">{tip.c.status}</span>
            {tip.c.grade && <span className="ml-auto rounded bg-white/10 px-1.5 font-mono text-[10px]">Grade {tip.c.grade}</span>}
          </div>
          {(tip.c.chairs || tip.c.beds) && (
            <p className="mt-1 font-mono text-[10px] text-white/55">{tip.c.chairs || 0} chairs · {tip.c.beds || 0} beds</p>
          )}
        </div>
      )}
    </div>
  );
}

export { STATUS_COLOR };
