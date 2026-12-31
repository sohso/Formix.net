'use client';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useI18n } from '@/components/LanguageProvider';

const LAYER_MM = 0.2;
const HEIGHT_MM = 60;

/** A torus knot being "printed": a clipping plane rises through it and the model shows layer lines. */
export default function HeroScene() {
  const { t } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.localClippingEnabled = true;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 1.2, 9);
    camera.lookAt(0, 0.4, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1d24, 1.2));
    const d = new THREE.DirectionalLight(0xffffff, 2);
    d.position.set(3, 5, 4);
    scene.add(d);

    const geo = new THREE.TorusKnotGeometry(1.5, 0.52, 260, 40, 2, 3);
    geo.computeBoundingBox();
    const minY = geo.boundingBox!.min.y, maxY = geo.boundingBox!.max.y;
    const plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), maxY);

    const mat = new THREE.MeshStandardMaterial({ color: '#e9edf5', roughness: 0.5, metalness: 0.05, clippingPlanes: [plane] });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = (modelMatrix * vec4(position, 1.0)).y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vY;')
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb *= 0.86 + 0.14 * step(0.5, fract(vY * 22.0));');
    };
    const knot = new THREE.Mesh(geo, mat);
    const ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x3d6dff, wireframe: true, transparent: true, opacity: 0.07 }));
    const group = new THREE.Group();
    group.add(ghost, knot);
    scene.add(group);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: 0x3d6dff }));
    scene.add(bar);
    const grid = new THREE.GridHelper(8, 16, 0x3a404b, 0x20242c);
    grid.position.y = minY - 0.02;
    scene.add(grid);

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resize = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    const start = performance.now();
    const CYCLE = 9000, PRINT = 6500;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const ph = reduce ? 1 : ((now - start) % CYCLE) / PRINT;
      const p = Math.min(1, ph);
      const y = minY + (maxY - minY) * p;
      plane.constant = reduce ? maxY + 1 : y;
      bar.position.y = y;
      bar.visible = !reduce && p < 1;
      group.rotation.y = reduce ? 0.6 : (now - start) / 6000;
      bar.rotation.y = 0;
      if (label.current) label.current.textContent = `${Math.max(1, Math.round(p * (HEIGHT_MM / LAYER_MM)))} / ${HEIGHT_MM / LAYER_MM}`;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="relative h-[340px] w-full sm:h-[440px] lg:h-[520px]">
      <div ref={host} className="absolute inset-0" aria-hidden />
      <p className="absolute bottom-2 start-0 text-sm text-mist tabular-nums" dir="ltr">
        <span dir={undefined}>{t.hero.layer}</span> <span ref={label}>1 / 300</span> <span className="text-ink-500">0.2 mm</span>
      </p>
    </div>
  );
}
