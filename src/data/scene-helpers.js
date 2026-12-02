/* Scene helpers — tiny constructors so lesson data stays readable.
   A scene is a declarative description of a 3D diagram; src/three/engine.js
   turns it into meshes, ink outlines, labels and animated packets. */

export const box = (id, label, pos, size, color, extra = {}) => ({
  id, type: 'box', label, pos, size, color, ...extra,
});
export const cyl = (id, label, pos, size, color, extra = {}) => ({
  id, type: 'cyl', label, pos, size, color, ...extra,
});
export const sphere = (id, label, pos, size, color, extra = {}) => ({
  id, type: 'sphere', label, pos, size, color, ...extra,
});
export const slab = (id, label, pos, size, color, extra = {}) => ({
  id, type: 'slab', label, pos, size, color, ...extra,
});
export const torus = (id, label, pos, size, color, extra = {}) => ({
  id, type: 'torus', label, pos, size, color, ...extra,
});
export const cone = (id, label, pos, size, color, extra = {}) => ({
  id, type: 'cone', label, pos, size, color, ...extra,
});
export const link = (from, to, label, extra = {}) => ({ from, to, label, ...extra });
export const flow = (route, rate, kind = 'pkt', extra = {}) => ({ route, rate, kind, ...extra });