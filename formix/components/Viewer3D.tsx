'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw } from 'lucide-react';
import { useI18n } from '@/components/LanguageProvider';

interface Props {
  positions: Float32Array | null;
  color?: string | null; // neutral until a filament color is picked
  className?: string;
}

/** Interactive viewer. Model space is Z-up (STL/3MF/OBJ convention); we rotate into three's Y-up. */
export function Viewer3D({ positions, color, className = '' }: Props) {
  const { t } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ setModel: (p: Float32Array | null) => void; setColor: (c: string) => void; reset: () => void } | null>(null);
  const [webgl, setWebgl] = useState(true);
  const latest = useRef({ positions, color });
  latest.current = { positions, color };

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebgl(false);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x20242c, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(1, 2, 1.5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8fa8ff, 0.5);
    fill.position.set(-2, 0.5, -1);
    scene.add(fill);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.screenSpacePanning = true;

    const material = new THREE.MeshStandardMaterial({ color: '#9aa3b2', roughness: 0.55, metalness: 0.05, flatShading: true });
    let mesh: THREE.Mesh | null = null;
    let grid: THREE.GridHelper | null = null;
    let home = { pos: new THREE.Vector3(120, 90, 120), target: new THREE.Vector3() };

    const clear = () => {
      if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh = null; }
      if (grid) { scene.remove(grid); grid.geometry.dispose(); (grid.material as THREE.Material).dispose(); grid = null; }
    };
    const setModel = (p: Float32Array | null) => {
      clear();
      if (!p) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.computeVertexNormals();
      g.computeBoundingBox();
      const b = g.boundingBox!;
      g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -b.min.z); // center on plate, sit on z=0
      mesh = new THREE.Mesh(g, material);
      mesh.rotation.x = -Math.PI / 2; // Z-up -> Y-up
      scene.add(mesh);
      const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
      const radius = Math.max(Math.hypot(sx, sy, sz) / 2, 1);
      grid = new THREE.GridHelper(Math.ceil((Math.max(sx, sy) * 2.2) / 10) * 10, 20, 0x3a404b, 0x272c35);
      scene.add(grid);
      const dist = radius / Math.sin((camera.fov * Math.PI) / 360) * 1.05;
      home = { pos: new THREE.Vector3(dist * 0.6, dist * 0.5 + sz / 2, dist * 0.7), target: new THREE.Vector3(0, sz / 2, 0) };
      camera.near = radius / 100;
      camera.far = dist * 20;
      camera.updateProjectionMatrix();
      reset();
    };
    const reset = () => {
      camera.position.copy(home.pos);
      controls.target.copy(home.target);
      controls.update();
    };
    api.current = { setModel, setColor: (c) => material.color.set(c), reset };

    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      controls.update();
      renderer.render(scene, camera);
    };
    loop();

    setModel(latest.current.positions);
    material.color.set(latest.current.color || '#9aa3b2');

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      clear();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, []);

  useEffect(() => { api.current?.setModel(positions); }, [positions]);
  useEffect(() => { api.current?.setColor(color || '#9aa3b2'); }, [color]);

  return (
    <div className={`relative overflow-hidden rounded-lg border border-ink-700 bg-ink-900 ${className}`}>
      <div ref={host} className="absolute inset-0" role="img" aria-label="3D model preview" />
      {!webgl && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-mist">{t.viewer.noWebgl}</p>}
      {positions && (
        <>
          <button type="button" onClick={() => api.current?.reset()} className="btn-secondary absolute end-3 top-3 !min-h-[40px] bg-ink-900/80 !px-3 backdrop-blur" aria-label={t.viewer.reset} title={t.viewer.reset}>
            <RotateCcw size={16} />
            <span className="hidden sm:inline">{t.viewer.reset}</span>
          </button>
          <p className="pointer-events-none absolute inset-x-3 bottom-2 text-center text-xs text-ink-500">{t.viewer.hint}</p>
        </>
      )}
    </div>
  );
}
