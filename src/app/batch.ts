import * as T from 'three';
import type { Thing } from './stage.ts';

// A crowd of 100 paper people is 100 of the same few shapes. Drawing each one on its own is slow on a phone,
// so every shape is drawn once for the whole crowd. The pieces keep moving on their own; this only copies
// where they are, and what colour, just before each picture.

const white = new T.MeshLambertMaterial({ color: '#ffffff' }), none = new T.Matrix4().makeScale(0, 0, 0);
const parts = new WeakMap<T.BufferGeometry, T.BufferGeometry[]>();
/** One geometry for each material group, sharing the same points. */
function split(g: T.BufferGeometry): T.BufferGeometry[] {
  let out = parts.get(g); if (out) return out;
  const part = (start: number, count: number) => { const p = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) p.setAttribute(k, g.getAttribute(k)); if (g.index) p.setIndex(g.index); p.setDrawRange(start, count); return p; };
  parts.set(g, (out = g.groups.map(x => part(x.start, x.count)))); return out;
}
interface Row { mesh: T.InstancedMesh; from: { mesh: T.Mesh; thing: Thing; mat: T.MeshLambertMaterial | null }[] }

export class Batch {
  rows: Row[] = []; things: Thing[]; scene: T.Scene;
  constructor(scene: T.Scene, things: Thing[]) {
    this.scene = scene; this.things = things; const piles = new Map<string, { geo: T.BufferGeometry; mat: T.Material; cast: boolean; from: Row['from'] }>();
    const pile = (geo: T.BufferGeometry, mat: T.Material, cast: boolean, from: Row['from'][0]) => { const k = geo.uuid + mat.uuid + cast; let p = piles.get(k); if (!p) piles.set(k, (p = { geo, mat, cast, from: [] })); p.from.push(from); };
    for (const thing of things) thing.root.traverse(o => {
      const mesh = o as T.Mesh; if (!mesh.isMesh) return; const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as T.MeshLambertMaterial[];
      if (mats.some(m => m.map) || thing.b.faces) return; // dice carry their own printed faces
      mesh.layers.set(1); // still there to be touched, no longer drawn
      if (mesh === thing.hole) { pile(mesh.geometry, mats[0], false, { mesh, thing, mat: null }); return; }
      if (mats.length === 1) { pile(mesh.geometry, white, mesh.castShadow, { mesh, thing, mat: mats[0] }); return; }
      split(mesh.geometry).forEach((g, i) => { const own = mats[i], shared = own.userData.shared; pile(g, shared ? own : white, mesh.castShadow, { mesh, thing, mat: shared ? null : own }); });
    });
    for (const p of piles.values()) { const mesh = new T.InstancedMesh(p.geo, p.mat, p.from.length); mesh.frustumCulled = false; mesh.castShadow = p.cast; mesh.receiveShadow = true; if (p.from[0].mat) mesh.setColorAt(0, p.from[0].mat.color); scene.add(mesh); this.rows.push({ mesh, from: p.from }); }
  }
  /** Copy every piece across. Returns false once the whole crowd has gone. */
  sync(): boolean {
    if (this.things.every(t => t.gone)) { for (const r of this.rows) { this.scene.remove(r.mesh); r.mesh.dispose(); } return false; }
    for (const { mesh, from } of this.rows) {
      from.forEach((f, i) => { mesh.setMatrixAt(i, f.thing.gone || !f.thing.root.visible || !f.mesh.visible ? none : f.mesh.matrixWorld); if (f.mat) mesh.setColorAt(i, f.mat.color); });
      mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return true;
  }
}
