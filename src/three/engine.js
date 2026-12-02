import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

/* ==========================================================================
   A tiny declarative 3D diagram engine.

   A scene is plain data (see src/data/scene-helpers.js):
     { cam:[x,y,z], target:[x,y,z], zoom, grid,
       entities:[{id,type,label,sub,pos,size,color,tags}],
       links:[{from,to,label,style}],
       flows:[{route:[ids],rate,kind}] }

   The engine turns that into meshes with ink outlines, crisp HTML labels and
   animated packets, and animates the camera between scenes.
   ========================================================================== */

const INK = 0x1d1b18;

const COLOR_VARS = {
  green: '--green-2',
  violet: '--violet-2',
  orange: '--orange-2',
  blue: '--blue',
  mint: '--mint',
  pink: '--pink',
  sand: '--sand',
  rust: '--rust',
};

const PACKET_COLORS = {
  req: 0x2f86ce,
  irq: 0xe8834d,
  read: 0x2a9d8f,
  write: 0x7c63d0,
  key: 0xd9577a,
  fault: 0xc0392b,
  pkt: 0x2f86ce,
  boot: 0xa4824e,
  build: 0x7fc278,
  walk: 0x7c63d0,
  alloc: 0xe8834d,
  free: 0x2a9d8f,
  switch: 0x2f86ce,
  run: 0x7fc278,
  wake: 0xe8834d,
  sig: 0xd9577a,
  reap: 0xa4824e,
  cow: 0xd9577a,
  exec: 0x7c63d0,
  create: 0x7fc278,
  commit: 0x2a9d8f,
  lookup: 0xa4824e,
  uevent: 0xd9577a,
  print: 0x2a9d8f,
  bytes: 0x2f86ce,
  line: 0x2f86ce,
  loop: 0x7fc278,
  debug: 0xd9577a,
  ref: 0x2f86ce,
  flush: 0xe8834d,
  load: 0x7c63d0,
  map: 0x2a9d8f,
  read_ahead: 0x2f86ce,
};

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function readPalette() {
  const cs = getComputedStyle(document.documentElement);
  const out = {};
  for (const [name, v] of Object.entries(COLOR_VARS)) {
    out[name] = (cs.getPropertyValue(v) || '#cccccc').trim() || '#cccccc';
  }
  out.ink = (cs.getPropertyValue('--ink') || '#1d1b18').trim();
  out.line = (cs.getPropertyValue('--line-strong') || '#c6bbac').trim();
  return out;
}

function makeLabel(entity, palette) {
  const el = document.createElement('div');
  el.className = 'lbl';
  const main = document.createElement('span');
  main.className = 'lbl__t';
  main.textContent = entity.label || '';
  el.appendChild(main);
  if (entity.sub) {
    const sub = document.createElement('span');
    sub.className = 'lbl__s';
    sub.textContent = entity.sub;
    el.appendChild(sub);
  }
  if (entity.tags && entity.tags.length) {
    const tags = document.createElement('span');
    tags.className = 'lbl__tags';
    for (const t of entity.tags) {
      const tag = document.createElement('i');
      tag.textContent = t;
      tags.appendChild(tag);
    }
    el.appendChild(tags);
  }
  return new CSS2DObject(el);
}

function buildEntity(spec, palette) {
  const group = new THREE.Group();
  const color = new THREE.Color(palette[spec.color] || palette.sand);
  const size = spec.size || [1, 1, 1];
  let geometry;

  switch (spec.type) {
    case 'cyl':
      geometry = new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, size[1], 40);
      break;
    case 'sphere':
      geometry = new THREE.SphereGeometry(size[0] / 2, 32, 20);
      break;
    case 'cone':
      geometry = new THREE.ConeGeometry(size[0] / 2, size[1], 32);
      break;
    case 'torus':
      geometry = new THREE.TorusGeometry(size[0] / 2, size[1] * 0.18, 16, 48);
      break;
    case 'slab':
      geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
      break;
    case 'box':
    default:
      geometry = new RoundedBoxGeometry(size[0], size[1], size[2], 3, 0.09);
      break;
  }

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);

  // Ink outline — the visual signature of the whole course.
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 28),
    new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.85 })
  );
  group.add(edges);

  group.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);

  const label = makeLabel(spec, palette);
  const top = (spec.type === 'sphere' ? size[0] / 2 : size[1] / 2) + 0.32;
  label.position.set(0, top, 0);
  group.add(label);

  group.userData.entity = spec;
  group.userData.label = label;
  return group;
}

function curveFor(a, b, index) {
  const start = a.position.clone();
  const end = b.position.clone();
  const mid = start.clone().add(end).multiplyScalar(0.5);
  const dir = end.clone().sub(start);
  const len = dir.length() || 1;
  const lift = Math.min(1.5, 0.35 + len * 0.09);
  mid.y += lift;
  // Alternate the sideways bow so parallel links do not overlap.
  const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar((index % 2 ? 1 : -1) * 0.25);
  mid.add(side);
  return new THREE.QuadraticBezierCurve3(start, mid, end);
}

export function createSceneEngine(host, labelHost, options = {}) {
  const palette = readPalette();
  const scene = new THREE.Scene();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearAlpha(0);
  host.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer({ element: labelHost });
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.inset = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';

  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
  const HALF_H = 7.4;
  let target = new THREE.Vector3(0, 0.6, 0);
  let desiredTarget = target.clone();
  let desiredPos = new THREE.Vector3(12, 9, 14);
  let desiredZoom = 1;

  const root = new THREE.Group();
  scene.add(root);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(9, 14, 7);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(-8, 6, -9);
  scene.add(fill);

  let grid = null;
  let entityGroups = new Map();
  let linkRecords = [];
  let packets = [];
  let flows = [];
  const motionQuery =
    typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = !!(motionQuery && motionQuery.matches);
  let paused = options.paused || reduceMotion;
  const onMotionChange = (e) => {
    reduceMotion = e.matches;
  };
  if (motionQuery && motionQuery.addEventListener) {
    motionQuery.addEventListener('change', onMotionChange);
  }
  let raf = 0;
  let last = performance.now();
  let anim = null;
  let currentSpec = null;
  let build = null;
  let buildLimit = Infinity;
  let entityOrder = new Map();
  let disposed = false;

  function clearRoot() {
    for (const child of [...root.children]) {
      root.remove(child);
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
        if (obj.isCSS2DObject && obj.element && obj.element.parentNode) {
          obj.element.parentNode.removeChild(obj.element);
        }
      });
    }
    entityGroups = new Map();
    linkRecords = [];
    packets = [];
    flows = [];
    grid = null;
  }

  function buildGrid(spec) {
    if (spec.grid === false) return;
    const g = new THREE.GridHelper(44, 44, palette.line, palette.line);
    g.material.transparent = true;
    g.material.opacity = 0.16;
    g.position.y = -0.02;
    root.add(g);
    grid = g;
  }

  function setScene(spec, { instant = false } = {}) {
    if (!spec || disposed) return;
    currentSpec = spec;
    clearRoot();
    buildGrid(spec);

    (spec.entities || []).forEach((e) => {
      const g = buildEntity(e, palette);
      root.add(g);
      entityGroups.set(e.id, g);
    });

    let li = 0;
    (spec.links || []).forEach((l) => {
      const a = entityGroups.get(l.from);
      const b = entityGroups.get(l.to);
      if (!a || !b) return;
      const curve = curveFor(a, b, li++);
      const style = l.style || 'solid';
      let obj;
      if (style === 'solid') {
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 40, 0.028, 6, false),
          new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.55 })
        );
        obj = tube;
      } else {
        const pts = curve.getPoints(64);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineDashedMaterial({
          color: INK,
          dashSize: 0.22,
          gapSize: 0.16,
          transparent: true,
          opacity: 0.6,
        });
        obj = new THREE.Line(geo, mat);
        obj.computeLineDistances();
      }
      root.add(obj);

      let labelEl = null;
      if (l.label) {
        const mid = curve.getPointAt(0.5);
        const el = document.createElement('div');
        el.className = 'lbl lbl--link';
        el.textContent = l.label;
        const label = new CSS2DObject(el);
        label.position.copy(mid);
        root.add(label);
        labelEl = el;
      }
      const baseOpacity = obj.material.opacity != null ? obj.material.opacity : 0.55;
      obj.material.opacity = 0;
      obj.visible = false;
      linkRecords.push({ spec: l, curve, obj, len: curve.getLength(), baseOpacity, labelEl });
    });

    (spec.flows || []).forEach((f) => {
      flows.push({ ...f, acc: 0, n: 0 });
    });

    /* ---- step-by-step build plan: entities, then links, then packets ---- */
    const entityList = [...entityGroups.values()];
    entityOrder = new Map(entityList.map((g, i) => [g.userData.entity.id, i]));
    buildLimit = entityList.length || 1;
    const entityStep = 0.07;
    const entityDur = 0.36;
    const linksStart = entityList.length ? (entityList.length - 1) * entityStep + entityDur * 0.55 : 0;
    const linkStep = 0.05;
    const linkDur = 0.3;
    const flowsStart =
      Math.max(0, entityList.length - 1) * entityStep + entityDur * 0.5 + linkDur;

    const showAll = () => {
      entityList.forEach((g, i) => {
        const on = i < buildLimit;
        g.visible = on;
        g.scale.setScalar(on ? 1 : 0.001);
        const el = g.userData.label && g.userData.label.element;
        if (el) {
          el.style.opacity = on ? '1' : '0';
          el.style.visibility = on ? 'visible' : 'hidden';
        }
      });
      linkRecords.forEach((r) => {
        const on =
          (entityOrder.get(r.spec.from) || 0) < buildLimit &&
          (entityOrder.get(r.spec.to) || 0) < buildLimit;
        r.obj.visible = on;
        r.obj.material.opacity = on ? r.baseOpacity : 0;
        if (r.labelEl) {
          r.labelEl.style.opacity = on ? '1' : '0';
          r.labelEl.style.visibility = on ? 'visible' : 'hidden';
        }
      });
    };

    if (instant || reduceMotion) {
      showAll();
      build = null;
    } else {
      entityList.forEach((g) => {
        g.visible = false;
        g.scale.setScalar(0.001);
        const el = g.userData.label && g.userData.label.element;
        if (el) {
          el.style.opacity = '0';
          el.style.visibility = 'hidden';
        }
      });
      linkRecords.forEach((r) => {
        r.obj.visible = false;
        r.obj.material.opacity = 0;
        if (r.labelEl) {
          r.labelEl.style.opacity = '0';
          r.labelEl.style.visibility = 'hidden';
        }
      });
      build = {
        t: 0,
        entityList,
        entityStep,
        entityDur,
        linksStart,
        linkStep,
        linkDur,
        flowsStart,
        total: flowsStart + 0.2,
        active: true,
      };
    }

    desiredTarget = new THREE.Vector3(...(spec.target || [0, 0.6, 0]));
    desiredPos = new THREE.Vector3(...(spec.cam || [12, 9, 14]));
    desiredZoom = spec.zoom || 1;

    if (instant || reduceMotion) {
      target.copy(desiredTarget);
      camera.position.copy(desiredPos);
      camera.zoom = desiredZoom;
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      anim = null;
    } else {
      anim = {
        fromPos: camera.position.clone(),
        fromTarget: target.clone(),
        fromZoom: camera.zoom,
        start: performance.now(),
        dur: 620,
      };
      root.scale.setScalar(0.965);
    }
  }

  function spawnPacket(flow, link) {
    const kind = flow.kind || 'pkt';
    const color = PACKET_COLORS[kind] || PACKET_COLORS.pkt;
    const geo = new THREE.SphereGeometry(0.085, 12, 10);
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    packets.push({ mesh, route: flow.route, seg: 0, d: 0, speed: 2.6 + (flow.n % 3) * 0.25, link });
  }

  function linkBetween(from, to) {
    return linkRecords.find((r) => r.spec.from === from && r.spec.to === to);
  }

  function stepPackets(dt) {
    for (const f of flows) {
      if (
        buildLimit < (entityOrder.size || 1) &&
        !f.route.every((id) => (entityOrder.get(id) || 0) < buildLimit)
      ) {
        continue;
      }
      f.acc += dt * (f.rate || 1);
      while (f.acc >= 1) {
        f.acc -= 1;
        f.n += 1;
        const first = linkBetween(f.route[0], f.route[1]);
        if (first) spawnPacket(f, first);
      }
    }

    const keep = [];
    for (const p of packets) {
      const rec = p.link;
      if (!rec || !root.children.includes(rec.obj)) continue;
      p.d += p.speed * dt;
      if (p.d >= rec.len) {
        p.seg += 1;
        p.d = 0;
        if (p.seg >= p.route.length - 1) {
          root.remove(p.mesh);
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
          continue;
        }
        p.link = linkBetween(p.route[p.seg], p.route[p.seg + 1]);
        if (!p.link) {
          root.remove(p.mesh);
          p.mesh.geometry.dispose();
          p.mesh.material.dispose();
          continue;
        }
      }
      const t = Math.max(0, Math.min(1, p.d / (p.link.len || 1)));
      const pt = p.link.curve.getPointAt(t);
      p.mesh.position.copy(pt);
      keep.push(p);
    }
    packets = keep;
  }

  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    const aspect = w / h;
    camera.left = -HALF_H * aspect;
    camera.right = HALF_H * aspect;
    camera.top = HALF_H;
    camera.bottom = -HALF_H;
    camera.updateProjectionMatrix();
  }

  function applyLimitStatic() {
    entityGroups.forEach((g, id) => {
      const i = entityOrder.get(id) || 0;
      const on = i < buildLimit;
      g.visible = on;
      g.scale.setScalar(on ? 1 : 0.001);
      const el = g.userData.label && g.userData.label.element;
      if (el) {
        el.style.opacity = on ? '1' : '0';
        el.style.visibility = on ? 'visible' : 'hidden';
      }
    });
    linkRecords.forEach((r) => {
      const on =
        (entityOrder.get(r.spec.from) || 0) < buildLimit &&
        (entityOrder.get(r.spec.to) || 0) < buildLimit;
      r.obj.visible = on;
      r.obj.material.opacity = on ? r.baseOpacity : 0;
      if (r.labelEl) {
        r.labelEl.style.opacity = on ? '1' : '0';
        r.labelEl.style.visibility = on ? 'visible' : 'hidden';
      }
    });
  }

  function updateBuild() {
    if (!build) {
      applyLimitStatic();
      return;
    }
    const t = build.t;
    const limit = buildLimit;
    build.entityList.forEach((g, i) => {
      const k = i < limit ? Math.max(0, Math.min(1, (t - i * build.entityStep) / build.entityDur)) : 0;
      const e = easeOutCubic(k);
      g.visible = k > 0;
      g.scale.setScalar(0.001 + e * 0.999);
      const el = g.userData.label && g.userData.label.element;
      if (el) {
        el.style.opacity = String(e);
        el.style.visibility = k > 0 ? 'visible' : 'hidden';
      }
    });
    linkRecords.forEach((r) => {
      const fromIdx = entityOrder.get(r.spec.from) || 0;
      const toIdx = entityOrder.get(r.spec.to) || 0;
      const revealAt = Math.max(fromIdx, toIdx) * build.entityStep + build.entityDur * 0.5;
      const k =
        fromIdx < limit && toIdx < limit
          ? Math.max(0, Math.min(1, (t - revealAt) / build.linkDur))
          : 0;
      r.obj.visible = k > 0;
      r.obj.material.opacity = r.baseOpacity * k;
      if (r.labelEl) {
        r.labelEl.style.opacity = String(k);
        r.labelEl.style.visibility = k > 0 ? 'visible' : 'hidden';
      }
    });
    const target =
      limit >= build.entityList.length
        ? build.total
        : (limit - 1) * build.entityStep + build.entityDur;
    if (t >= target) build.active = false;
  }

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (reduceMotion) {
      camera.position.copy(desiredPos);
      target.copy(desiredTarget);
      camera.zoom = desiredZoom;
      camera.updateProjectionMatrix();
      root.scale.setScalar(1);
      anim = null;
    } else if (anim) {
      const t = Math.min(1, (now - anim.start) / anim.dur);
      const k = easeInOut(t);
      camera.position.lerpVectors(anim.fromPos, desiredPos, k);
      target.lerpVectors(anim.fromTarget, desiredTarget, k);
      camera.zoom = anim.fromZoom + (desiredZoom - anim.fromZoom) * k;
      camera.updateProjectionMatrix();
      root.scale.setScalar(0.965 + 0.035 * k);
      if (t >= 1) anim = null;
    } else {
      camera.position.lerp(desiredPos, 0.18);
      target.lerp(desiredTarget, 0.18);
      camera.zoom += (desiredZoom - camera.zoom) * 0.18;
      camera.updateProjectionMatrix();
      root.scale.setScalar(root.scale.x + (1 - root.scale.x) * 0.2);
    }

    if (build && build.active) {
      if (!paused) build.t += dt;
      updateBuild();
    }

    if (!paused && !reduceMotion && !(build && build.active)) stepPackets(dt);

    camera.lookAt(target);
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  /* ---- interaction: drag to pan, wheel to zoom, double-click to fit ---- */
  let drag = null;
  const el = renderer.domElement;

  function worldPerPixel() {
    const h = host.clientHeight || 1;
    return (2 * HALF_H) / camera.zoom / h;
  }

  el.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
    el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    const wpp = worldPerPixel();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    const shift = right.multiplyScalar(-dx * wpp).add(up.multiplyScalar(dy * wpp));
    desiredTarget.add(shift);
    target.add(shift);
    camera.position.add(shift);
    desiredPos.add(shift);
  });
  const endDrag = () => {
    drag = null;
    el.style.cursor = 'grab';
  };
  el.addEventListener('pointerup', endDrag);
  el.addEventListener('pointercancel', endDrag);
  el.style.cursor = 'grab';

  el.addEventListener(
    'wheel',
    (e) => {
      /* let the page scroll normally; only Ctrl/⌘ + wheel zooms the stage */
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0014);
      desiredZoom = Math.max(0.45, Math.min(3.2, desiredZoom * factor));
    },
    { passive: false }
  );

  el.addEventListener('dblclick', () => fit());

  function fit() {
    if (!currentSpec) return;
    desiredTarget = new THREE.Vector3(...(currentSpec.target || [0, 0.6, 0]));
    desiredPos = new THREE.Vector3(...(currentSpec.cam || [12, 9, 14]));
    desiredZoom = currentSpec.zoom || 1;
  }

  function replay() {
    if (!currentSpec) return;
    for (const p of packets) {
      root.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    packets = [];
    for (const f of flows) {
      f.acc = 0;
      f.n = 0;
    }
    if (currentSpec) setScene(currentSpec, { instant: false });
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(host);
  resize();
  raf = requestAnimationFrame(frame);

  return {
    setScene,
    fit,
    replay,
    setPaused(v) {
      paused = !!v;
    },
    isPaused: () => paused,
    setBuildStep(n) {
      const total = entityOrder.size || 1;
      buildLimit = Math.max(1, Math.min(total, n | 0));
      if (!build) {
        applyLimitStatic();
        return;
      }
      const target =
        buildLimit >= total
          ? build.total
          : (buildLimit - 1) * build.entityStep + build.entityDur;
      build.t = Math.min(build.t, target);
      build.active = true;
      updateBuild();
    },
    setReducedMotion(v) {
      reduceMotion = !!v;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      if (motionQuery && motionQuery.removeEventListener) {
        motionQuery.removeEventListener('change', onMotionChange);
      }
      clearRoot();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      labelRenderer.domElement.innerHTML = '';
    },
  };
}