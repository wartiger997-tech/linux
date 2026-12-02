/* ==========================================================================
   Entity dossier — the “deep info” shown for the entity selected in the
   horizontal build strip. Everything is derived from the scene data, so new
   lessons get a useful card without writing prose for every entity.
   ========================================================================== */

const TYPE_INFO = {
  box: 'A rectangular block. The course uses boxes for CPUs, memory regions, buffers and control structures — anything with a fixed shape and a role in the diagram.',
  cyl: 'A cylinder. Cylinders stand for processes, queues and anything that stacks, waits or is scheduled.',
  sphere: 'A sphere. Spheres are packets, tokens or discrete resources that move between the other entities.',
  slab: 'A flat slab. Slabs represent disks, pages, frames and on-disk structures — storage with a large surface and little height.',
  torus: 'A ring. Rings are circular buffers, wait queues and rotations: the same slot comes around again.',
  cone: 'A cone. Cones are signals, interrupts and one-way events: they originate somewhere and travel toward a handler.',
};

const TYPE_LABEL = {
  box: 'block',
  cyl: 'cylinder',
  sphere: 'sphere',
  slab: 'slab',
  torus: 'ring',
  cone: 'cone',
};

export function describeEntity(entity, scene = {}, index = 0, total = 1) {
  const links = scene.links || [];
  const flows = scene.flows || [];
  const id = entity.id;

  const connections = links
    .filter((l) => l.from === id || l.to === id)
    .map((l) => {
      const outgoing = l.from === id;
      return {
        direction: outgoing ? 'out' : 'in',
        other: outgoing ? l.to : l.from,
        label: l.label || 'link',
      };
    });

  const routes = flows
    .filter((f) => (f.route || []).includes(id))
    .map((f) => ({
      kind: f.kind || 'pkt',
      route: (f.route || []).join(' → '),
      rate: f.rate || 1,
    }));

  const type = entity.type || 'box';
  const description =
    entity.info ||
    `${entity.label || id} is ${TYPE_INFO[type] || TYPE_INFO.box}`;

  return {
    type,
    typeLabel: TYPE_LABEL[type] || 'block',
    description,
    role: entity.sub || '',
    tags: entity.tags || [],
    connections,
    routes,
    position: entity.pos || [0, 0, 0],
    size: entity.size || [],
    index,
    total,
  };
}