// Mesh parsing + geometry analysis. Runs in the browser (preview) AND on the server (authoritative
// metrics used for pricing). Output of every parser: flat Float32Array of triangle vertices (9 floats / triangle).
import { unzipSync, strFromU8 } from 'fflate';
import type { Metrics } from '@/lib/types';

const MAX_TRIANGLES = 5_000_000;

export function parseModel(ext: string, buf: ArrayBuffer): Float32Array {
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  if ((head[0] === 0x4d && head[1] === 0x5a) || (head[0] === 0x7f && head[1] === 0x45)) {
    throw new Error('executable');
  }
  const e = ext.toLowerCase();
  const out = e === 'stl' ? parseSTL(buf) : e === 'obj' ? parseOBJ(buf) : e === '3mf' ? parse3MF(buf) : null;
  if (!out) throw new Error('unsupported');
  if (out.length < 9) throw new Error('empty');
  if (out.length / 9 > MAX_TRIANGLES) throw new Error('too_complex');
  for (let i = 0; i < out.length; i++) if (!Number.isFinite(out[i])) throw new Error('invalid_numbers');
  return out;
}

function parseSTL(buf: ArrayBuffer): Float32Array {
  const dv = new DataView(buf);
  if (buf.byteLength >= 84) {
    const n = dv.getUint32(80, true);
    if (84 + n * 50 === buf.byteLength) {
      const out = new Float32Array(n * 9);
      let o = 84;
      for (let i = 0; i < n; i++) {
        o += 12; // skip normal
        for (let k = 0; k < 9; k++, o += 4) out[i * 9 + k] = dv.getFloat32(o, true);
        o += 2;
      }
      return out;
    }
  }
  const text = new TextDecoder().decode(buf);
  const re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
  const arr: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) arr.push(+m[1], +m[2], +m[3]);
  if (arr.length % 9 !== 0) arr.length -= arr.length % 9;
  return new Float32Array(arr);
}

function parseOBJ(buf: ArrayBuffer): Float32Array {
  const lines = new TextDecoder().decode(buf).split(/\r?\n/);
  const v: number[] = [];
  const out: number[] = [];
  for (const line of lines) {
    if (line.charCodeAt(0) === 118 && line.charCodeAt(1) === 32) {
      const p = line.trim().split(/\s+/);
      v.push(+p[1], +p[2], +p[3]);
    } else if (line.charCodeAt(0) === 102 && line.charCodeAt(1) === 32) {
      const idx = line
        .trim()
        .split(/\s+/)
        .slice(1)
        .map((tok) => {
          const n = parseInt(tok.split('/')[0], 10);
          return n < 0 ? v.length / 3 + n : n - 1;
        });
      for (let i = 1; i + 1 < idx.length; i++) {
        for (const k of [idx[0], idx[i], idx[i + 1]]) out.push(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
      }
    }
  }
  if (out.some((x) => x === undefined)) throw new Error('bad_obj');
  return new Float32Array(out);
}

const UNIT_MM: Record<string, number> = { micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 };

function parse3MF(buf: ArrayBuffer): Float32Array {
  const files = unzipSync(new Uint8Array(buf), {
    filter: (f) => f.name.toLowerCase().endsWith('.model') && f.originalSize < 400 * 1024 * 1024,
  });
  const out: number[] = [];
  for (const name of Object.keys(files)) {
    const xml = strFromU8(files[name]);
    const unit = UNIT_MM[/<model[^>]*\bunit="(\w+)"/.exec(xml)?.[1] ?? 'millimeter'] ?? 1;
    const meshes = xml.match(/<mesh[\s\S]*?<\/mesh>/g) ?? [];
    for (const mesh of meshes) {
      const verts: number[] = [];
      for (const m of mesh.matchAll(/<vertex\b([^>]*)>/g)) {
        const a = m[1];
        verts.push(+(/\bx="([^"]+)"/.exec(a)?.[1] ?? NaN) * unit, +(/\by="([^"]+)"/.exec(a)?.[1] ?? NaN) * unit, +(/\bz="([^"]+)"/.exec(a)?.[1] ?? NaN) * unit);
      }
      for (const m of mesh.matchAll(/<triangle\b([^>]*)>/g)) {
        const a = m[1];
        for (const key of ['v1', 'v2', 'v3']) {
          const i = parseInt(new RegExp(`\\b${key}="(\\d+)"`).exec(a)?.[1] ?? '', 10);
          if (!(i * 3 + 2 < verts.length)) throw new Error('bad_3mf');
          out.push(verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]);
        }
      }
    }
  }
  return new Float32Array(out);
}

export function bboxOf(p: Float32Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const x = p[i + k];
      if (x < min[k]) min[k] = x;
      if (x > max[k]) max[k] = x;
    }
  }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as [number, number, number] };
}

/** Real geometry measurements from the triangle soup (signed-tetrahedron volume, face areas, overhangs). */
export function computeMetrics(p: Float32Array): Metrics {
  const { min, size } = bboxOf(p);
  const minZ = min[2];
  let vol = 0, area = 0, proj = 0, over = 0;
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i], ay = p[i + 1], az = p[i + 2];
    const bx = p[i + 3] - ax, by = p[i + 4] - ay, bz = p[i + 5] - az;
    const cx = p[i + 6] - ax, cy = p[i + 7] - ay, cz = p[i + 8] - az;
    const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
    const len = Math.hypot(nx, ny, nz);
    if (len === 0) continue;
    const a = len / 2;
    area += a;
    vol += (ax * nx + ay * ny + az * nz) / 6;
    const nzu = nz / len;
    proj += a * Math.abs(nzu) * 0.5;
    const zAvg = az + (bz + cz) / 3;
    if (nzu < -0.7071 && zAvg > minZ + 0.3) over += a * -nzu; // down-facing > 45deg, not touching the bed
  }
  const warnings: string[] = [];
  if (vol < 0) warnings.push('inverted_normals');
  if (Math.abs(vol) < 1) warnings.push('no_volume');
  return {
    triangles: p.length / 9,
    size: size.map((s) => Math.round(s * 100) / 100) as [number, number, number],
    volume_mm3: Math.abs(vol),
    surface_area_mm2: area,
    projected_area_mm2: proj,
    overhang_area_mm2: over,
    warnings,
  };
}
