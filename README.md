# Kernel Craft

An interactive 3D course on **operating systems and Linux, from scratch** — 9
modules, 35 lessons, 105 horizontal steps and 16 hands-on labs. Every idea is a
diagram you step through: boot sectors, page tables, task switches, shells,
pipes, namespaces and cgroups.

The visual language is modelled on
[designed-to-scale.vercel.app](https://designed-to-scale.vercel.app/) (warm paper,
ink outlines, one accent per module, a horizontal step strip), but the renderer
is **Three.js** and every scene is generated from declarative data. See
[`docs/REVERSE-ENGINEERING.md`](docs/REVERSE-ENGINEERING.md) for the full
analysis of the reference site and what was reused vs. re-implemented.

## Quick start

```sh
npm install
npm run dev        # http://localhost:5173
```

Production build:

```sh
npm run build      # → dist/
npm run preview    # serve dist/ on :4173
```

## Deploy on Vercel

The repo is a static Vite build, so no server is required.

1. Push the repo to GitHub/GitLab/Bitbucket.
2. In Vercel: **Add New → Project → Import** the repo.
3. Framework preset: **Vite**. Build command `npm run build`, output directory
   `dist` (already set in [`vercel.json`](vercel.json)).
4. Deploy. Hash routing (`#/lesson/<id>/<step>`) means every route is served by
   `index.html`; the SPA rewrite in `vercel.json` covers direct hits too.

Or from the CLI:

```sh
npx vercel        # preview
npx vercel --prod # production
```

## Controls

| key | action |
| --- | --- |
| `/` or `Ctrl/⌘ K` | search lessons and steps |
| `←` / `→` | previous / next step |
| `Space` | pause or resume the 3D animation |
| `R` | replay the current scene |
| `Esc` | close search |

Progress, theme and completed labs persist in `localStorage`.

## Improvements

- **Smaller first load** — Three.js is code-split into a lazy `three` chunk and
  the stage loads only when a lesson is opened.
- **Reduced motion** — `prefers-reduced-motion` starts the scene paused and
  disables camera tweens and packet animation; the OS setting is respected live.
- **Per-step progress** — visited steps tick off in the horizontal timeline,
  the last step is remembered, and **Resume** jumps straight back to it.
- **Reset progress** — a reset control in the sidebar clears lessons, labs and
  visited steps (with confirmation).
- **Accessible search** — combobox/listbox ARIA, arrow-key navigation,
  `aria-activedescendant`, match highlighting, a focus trap, Escape to close and
  focus restoration to the trigger.
- **Mobile menu** — a tappable scrim and Escape close the sidebar drawer.
- **Graceful degradation** — WebGL failures show a readable fallback, and a
  top-level error boundary prevents blank pages.
- **SEO/social** — Open Graph, Twitter card and `color-scheme` metadata.
- **Step-by-step diagram build** — a horizontal strip under the stage reveals
  one entity per step (entities grow in, then their links draw, then packets
  flow). Press **▶ build step by step** to auto-advance, or click any chip.
- **Entity dossier** — the selected step shows deep info for that entity: type,
  role, generated explanation, incoming/outgoing connections, packet routes,
  shape/position and tags.

## What is inside

| module | lessons | focus |
| ------ | ------- | ----- |
| 1 Foundations | 4 | what an OS is, boot, rings, interrupts, memory |
| 2 Bare-Metal Boot | 4 | toolchain, protected mode, long mode, first C kernel |
| 3 Kernel Core | 4 | timer, input, frame allocator, heap |
| 4 Processes & Scheduling | 4 | task struct, context switch, scheduler, fork/exec |
| 5 Files & Devices | 3 | VFS, on-disk layout, page cache |
| 6 Linux From Scratch | 4 | shells, signals, permissions, pipes, TTY |
| 7 Linux Internals | 3 | boot chain, modules/udev, namespaces/cgroups |
| 8 Craft | 3 | build/debug workflow, design decisions, capstone |
| 9 Real Workloads | 6 | web server, database, compiler, container, logs, audio |

Practice tracks: **OS Dev** (8 labs, boot sector → task switch → kernel heap → syscalls) and **Linux**
(8 labs, permissions → static build → cgroups → overlayfs). Each lab has real files, a terminal
emulator with real command output, a checklist and a quiz.

## Project layout

```
index.html
vercel.json
src/
  App.jsx                 app shell, routing, shortcuts, persistence
  components/             Sidebar, Timeline, Guide, SceneCanvas, Search,
                          Practice, CodeBlock, CommandBlock, ErrorBoundary
  data/                   curriculum + 8 module files + practice labs +
                          entity-info.js (dossier generator)
  three/engine.js         Three.js scene engine (meshes, ink outlines,
                          CSS2D labels, animated packets)
  styles/app.css          design tokens, light/dark themes, responsive layout
public/os-src/            downloadable starter kernel (boot.asm, kernel.c,
                          link.ld, Makefile)
scripts/                  validate.mjs, smoke.mjs, audit.mjs
docs/REVERSE-ENGINEERING.md
```

## Verification

```sh
npm run validate   # data integrity: ids, steps, scene links, labs
npm run build      # production bundle
```

Browser smoke tests (optional, requires `npm i -D puppeteer` and a running
`npm run preview`):

```sh
node scripts/smoke.mjs   # one lesson, terminal, quiz, theme
node scripts/audit.mjs   # all 105 steps + all 16 labs, zero console errors
node scripts/features.mjs# 18 checks: lazy stage, progress, a11y, reduced motion
node scripts/build-test.mjs # 8 checks: horizontal build strip + entity dossier
node scripts/scroll-test.mjs # 8 checks: page scroll, canvas wheel, progress bar
```

## Starter kernel

`public/os-src/` contains a real, buildable 64-bit kernel: a multiboot header,
identity-mapped page tables, the switch to long mode, and a `kmain` that writes
to VGA and COM1.

```sh
cd public/os-src
make        # nasm + gcc + ld → kernel.elf
make run    # qemu-system-x86_64 -kernel kernel.elf -serial stdio
```

Expected serial output:

```
[kernel] long mode, 64-bit, alive
[kernel] your OS starts here
```

## References

The course was written from scratch, but the path follows the classic hobby-OS
literature:

- [cfenollosa/os-tutorial](https://github.com/cfenollosa/os-tutorial) — step-by-step C + assembly OS
- [phil-opp/blog_os](https://github.com/phil-opp/blog_os) — writing an OS in Rust
- [littleosbook/operating-systems-book](https://github.com/littleosbook/operating-systems-book)
- [lizrice/os-in-1000-lines](https://github.com/lizrice/os-in-1000-lines)
- [Linux kernel documentation](https://docs.kernel.org/)

## License

Apache License 2.0 — see [LICENSE](LICENSE).