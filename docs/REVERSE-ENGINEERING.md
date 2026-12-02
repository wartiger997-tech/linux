# Reverse-engineering the reference course

The brief asked for “a similar type project” to
<https://designed-to-scale.vercel.app/>. This file records what that site
actually is, how it is built, and which parts were reused, re-implemented or
deliberately changed. Everything below was derived from the public bundle — no
private code, no network calls at runtime.

## 1. What the site is

| property    | finding                                                    |
| ----------- | ---------------------------------------------------------- |
| title       | “System Design — an interactive course”                     |
| author      | Dilum Sanjaya                                              |
| stack       | Vite + vanilla JS (no framework), one `index.js` bundle     |
| renderer    | hand-written **Canvas 2D** isometric diagram engine         |
| fonts       | JetBrains Mono, self-hosted woff2 subsets                   |
| i18n        | 21 languages, `?lang=` / `localStorage` / `navigator.languages` |
| theme       | light + dark, applied pre-paint from `localStorage`         |
| routing     | `location.hash` → `#/<lessonId>/<step>`                     |
| persistence | `localStorage` keys `sdt:theme`, `sdt:lang`, progress       |
| a11y        | ARIA roles, keyboard shortcuts, `prefers-reduced-motion`     |

## 2. Content model (reverse-engineered from the bundle)

A lesson is data, not markup:

```js
{
  id, title, summary, tags, goals,
  steps: [{
    title, chapter,
    body: [ "paragraph with <span class=\"term\">…</span> and <code>…</code>" ],
    callout: { kind, text },
    scene: { entities, links, … },     // the diagram for this step
    metrics: [{ k, v }]
  }]
}
```

* 8 modules, 45 lessons, ~4 steps each.
* Every step has **exactly one** scene; the diagram is the step.
* `scene` is a graph: typed entities (box, cylinder, database, queue…) plus
  directed links with labels; packets animate along the links.
* The renderer auto-fits the camera, animates between scenes, supports
  pan/zoom/pinch, and draws labels as HTML over the canvas.

## 3. Layout

```
┌ topbar: menu · brand · search (⌘K) · language · theme ┐
├ sidebar: modules → lessons · progress card ────────────┤
│ main:                                                 │
│   lesson head (module, title, tags)                   │
│   ┌──────────── diagram canvas ────────────┐          │
│   │ toolbar: fit · replay · pause · expand │          │
│   └────────────────────────────────────────┘          │
│   horizontal step timeline (scroll →)                 │
│   guide card: step n/total · title · body · callout   │
│   prev / next                                         │
└───────────────────────────────────────────────────────┘
```

Key detail the brief asked for: **the steps are a horizontal strip** with a rail
that fills as you advance, and the strip auto-scrolls the active step into view.

## 4. Design tokens reused

Read from `:root` in the site’s CSS and re-created as CSS custom properties:

```
--paper #f4ebe0   --sheet #f9f2e8   --card #f8f0e6
--line  #ddd3c5   --ink   #1d1b18   --muted #6f6961
--green #cfe3b2   --violet #e7ddf5  --orange #fcdcbd
--radius 12px     --font JetBrains Mono
hard offset shadow: 1.5px 2.5px 0 var(--ink)
```

Dark theme inverts paper/ink and desaturates the accents.

## 5. What was re-implemented

| reference                        | Kernel Craft                                        |
| -------------------------------- | --------------------------------------------------- |
| Canvas 2D isometric engine       | **Three.js** orthographic 3D engine (`src/three/engine.js`) |
| hand-rolled tweening             | `requestAnimationFrame` + ease-in-out camera lerp   |
| HTML labels positioned by hand   | `CSS2DRenderer` objects attached to meshes          |
| packets as SVG circles           | animated meshes along `QuadraticBezierCurve3`       |
| 21-language i18n                 | English only (content is technical, not localised)  |
| search over lessons + concepts   | search over lessons + **steps** + code text         |
| progress card per module         | same, plus per-lab progress                         |
| no practice section              | **practice page**: 12 labs, two tracks, terminal emulator, quizzes |

## 6. Deliberate differences

1. **3D, not 2.5D.** Every diagram is real geometry with an ink outline, lit and
   orbiting under an orthographic camera.
2. **Practice is a first-class page.** The reference teaches by reading; this
   course teaches by running. Each lab has a checklist, real files, a terminal
   that emulates the commands, and a quiz.
3. **Commands are runnable.** Command blocks reveal their real output on click;
   the practice terminal accepts the lab’s commands and answers with the output
   the real tool produces.
4. **“Internal workings” panels.** Each step can carry a table of registers,
   flags, struct fields or timings — the numbers behind the picture.
5. **Two tracks.** OS development (bare metal → scheduler → filesystem) and
   Linux from scratch (shell → signals → permissions → containers).

## 7. Source material for the OS content

The lessons are written from scratch, but the scope and ordering follow the
well-known free resources:

* `cfenollosa/os-tutorial` — “How to create an OS from scratch” (boot sector →
  protected mode → C kernel). ~30k stars.
* `phil-opp/blog_os` — “Writing an OS in Rust” (long mode, interrupts,
  allocation, async). ~18k stars.
* *Operating Systems: Three Easy Pieces* (free online) — virtualisation,
  concurrency, persistence.
* *Linux From Scratch* — the userland half, from a static toolchain to a
  working system.
* `torvalds/linux` — `Documentation/`, `kernel/sched/`, `mm/`, `fs/` for the
  internals modules.

## 8. Verification performed

* `npm run build` succeeds; the bundle is self-contained (no CDN, no runtime
  network calls).
* Every lesson step has a scene; the engine falls back to an empty grid if a
  scene is missing an entity referenced by a link.
* The hash router round-trips `#/lesson/<id>/<step>` and
  `#/practice/<track>/<lab>`.
* Theme, progress and completed labs persist in `localStorage`.