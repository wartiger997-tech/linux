import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 03 — KERNEL CORE
   The four services a kernel builds first: a timer, an input path, a frame
   allocator and a heap.
   ========================================================================== */

export const m3 = {
  id: 'kernel',
  num: 3,
  title: 'Kernel Core',
  tone: 'violet',
  color: '#7c63d0',
  blurb: 'Time, input, frames and heaps: the four services everything above the kernel is built from.',
  lessons: [
    {
      id: 'timer-tick',
      title: 'The Timer and the Tick',
      tags: ['interrupts', 'time'],
      summary: 'A chip that beeps 100 times a second, and the counter that turns beeps into preemption.',
      goals: [
        'Program the PIT to fire at a chosen frequency.',
        'Explain what a tick counter is used for.',
        'Trigger a reschedule from the timer handler.',
      ],
      steps: [
        {
          title: 'The 8253/8254 PIT',
          chapter: 'hardware',
          body: [
            'The <span class="term">PIT</span> is a timer chip with three channels. Channel 0 is wired to IRQ 0, and its output is a square wave whose frequency is <code>1193182 / divisor</code>. To get 100 ticks a second you write a divisor of 11931. To get 1000 you write 1193.',
            'Programming it is three <code>outb</code> calls: command byte <code>0x36</code> to channel 0 (mode 3, lobyte/hibyte), then the divisor low byte, then the high byte. The chip starts counting immediately.',
            'The frequency is a trade-off. A high rate gives better time resolution and more preemption points, but every tick costs a kernel entry. Linux uses 250 or 1000 Hz depending on the configuration; hobby kernels usually pick 100 Hz and move on.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.8, 0],
            entities: [
              box('pit', 'PIT · 8254', [-5.2, 0.8, 0], [2.6, 1.4, 2.6], 'orange', { tags: ['channel 0'] }),
              box('irq0', 'IRQ 0', [-1.6, 0.8, 0], [2, 1.2, 2], 'green'),
              box('idt', 'IDT[32]', [1.8, 0.8, 0], [2, 1.2, 2], 'violet'),
              box('tick', 'tick counter', [5.2, 0.8, 0], [2.2, 1.2, 2.2], 'blue'),
              box('sched', 'schedule()', [1.8, 3.2, 0], [3, 1.1, 2.4], 'mint'),
            ],
            links: [link('pit', 'irq0', 'pulse'), link('irq0', 'idt', 'vector 32'), link('idt', 'tick', '++'), link('tick', 'sched', 'every tick')],
            flows: [flow(['pit', 'irq0', 'idt', 'tick'], 1.4, 'irq')],
          },
          code: [
            {
              file: 'timer.c',
              lang: 'c',
              text: `#define PIT_BASE 0x40
#define PIT_CMD  0x43
#define PIT_HZ   1193182u

static volatile u64 ticks = 0;

void pit_init(u32 hz) {
    u32 div = PIT_HZ / hz;
    outb(PIT_CMD, 0x36);          /* channel 0, mode 3, lobyte/hibyte */
    outb(PIT_BASE, div & 0xFF);
    outb(PIT_BASE, (div >> 8) & 0xFF);
}

void timer_handler(void) {
    ticks++;
    if (ticks % 10 == 0) {        /* 10 Hz housekeeping */
        /* flush caches, reap zombies, wake sleepers */
    }
    schedule();                   /* may switch tasks */
}

u64 uptime_ticks(void) { return ticks; }`,
            },
          ],
          internals: {
            title: 'PIT command byte 0x36',
            rows: [
              ['bits 1:0', 'channel 0'],
              ['bits 4:3', 'access mode = 11 (lobyte then hibyte)'],
              ['bits 6:5', 'mode 3 — square wave generator'],
              ['bit 7', '0 — not BCD'],
              ['divisor', '<code>1193182 / hz</code>, 16-bit'],
            ],
            note: 'A divisor of 0 means 65536, not “off”. The chip is always running once programmed.',
          },
        },
        {
          title: 'Ticks are not seconds',
          chapter: 'accounting',
          body: [
            'The tick counter is the kernel’s clock. It drives <code>uptime</code>, timeouts, sleep, and the scheduler’s notion of “how long has this task been running”. It is not a wall clock: it does not know about time zones, and it stops when the CPU is halted.',
            'For real time you need the <span class="term">RTC</span> (CMOS) or the <span class="term">TSC</span>. The RTC gives seconds since 1970 with a 100-year window; the TSC is a counter that increments at a constant rate and is what modern kernels use for high-resolution timers.',
            'A common bug is to compute a timeout as <code>ticks + ms</code> instead of <code>ticks + ms * hz / 1000</code>. At 100 Hz the difference is a factor of 100, and the task sleeps for a second instead of ten milliseconds.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.8, 0],
            entities: [
              cyl('tick', 'tick counter', [-5, 0.8, 0], [2.4, 2.4, 2.4], 'violet'),
              box('uptime', 'uptime', [-1.4, 0.8, 0], [2, 1.2, 2], 'green'),
              box('sleep', 'sleep(ms)', [1.8, 0.8, 0], [2.2, 1.2, 2.2], 'orange'),
              box('rtc', 'RTC / CMOS', [5.2, 0.8, 0], [2.2, 1.2, 2.2], 'blue'),
              box('tsc', 'TSC', [1.8, 3.1, 0], [2.2, 1, 2.2], 'mint'),
            ],
            links: [link('tick', 'uptime', 'drives'), link('tick', 'sleep', 'timeout'), link('rtc', 'uptime', 'wall clock'), link('tsc', 'sleep', 'hrtimer', { style: 'dashed' })],
            flows: [],
          },
          internals: {
            title: 'Converting between units',
            rows: [
              ['ticks → ms', '<code>ms = ticks * 1000 / hz</code>'],
              ['ms → ticks', '<code>ticks = ms * hz / 1000</code>'],
              ['hz = 100', '1 tick = 10 ms'],
              ['hz = 1000', '1 tick = 1 ms'],
              ['jiffies', 'Linux’s name for the tick counter'],
            ],
            note: 'Always keep the units in the name: <code>timeout_ticks</code>, not <code>timeout</code>.',
          },
          commands: [
            { cmd: 'cat /proc/uptime', out: '1234.56 4321.09' },
            { cmd: 'getconf CLK_TCK', out: '100' },
          ],
        },
        {
          title: 'Rescheduling from the handler',
          chapter: 'preemption',
          body: [
            'The timer handler runs in ring 0 with interrupts disabled by the CPU. If it decides to switch tasks, it cannot just call <code>schedule()</code> and return — the return would go to the new task with the old task’s interrupt frame still on the stack.',
            'The usual solution is to set a <span class="term">need_resched</span> flag in the handler and do the actual switch at the end of the interrupt stub, after the frame is saved. The stub pops the frame of the <em>next</em> task instead of the current one.',
            'This is why the context switch is inseparable from the interrupt code. The frame layout is the ABI between them, and changing one without the other is how you get a kernel that crashes every 10 ms.',
          ],
          scene: {
            cam: [11, 9, 13], target: [0, 1, 0],
            entities: [
              box('taskA', 'task A', [-5.6, 1, 0], [2.4, 1.4, 2.4], 'green'),
              box('irq', 'timer IRQ', [-2, 1, 0], [2.2, 1.3, 2.2], 'orange'),
              box('flag', 'need_resched = 1', [1.6, 1, 0], [2.6, 1.3, 2.6], 'pink'),
              box('stub', 'stub epilogue', [5.2, 1, 0], [2.2, 1.3, 2.2], 'violet'),
              box('taskB', 'task B', [5.2, 3.2, 0], [2.4, 1.1, 2.4], 'blue'),
            ],
            links: [link('taskA', 'irq', 'interrupted'), link('irq', 'flag', 'set'), link('flag', 'stub', 'check'), link('stub', 'taskB', 'iret to', { style: 'dashed' })],
            flows: [flow(['taskA', 'irq', 'flag', 'stub', 'taskB'], 0.5, 'switch')],
          },
          callout: {
            kind: 'warn',
            text: 'Never call a blocking function from an interrupt handler. The handler owns the current stack and the current task; sleeping there deadlocks the machine.',
          },
        },
      ],
    },

    {
      id: 'keyboard-input',
      title: 'Keyboards, Scancodes and Ring Buffers',
      tags: ['drivers', 'input'],
      summary: 'A PS/2 controller, a table of 101 scancodes, and a buffer that turns electrical noise into a line of text.',
      goals: [
        'Read a scancode from port 0x60 and translate it.',
        'Explain why the buffer must be a ring.',
        'Deliver a character to the process that is reading stdin.',
      ],
      steps: [
        {
          title: 'IRQ 1 and port 0x60',
          chapter: 'hardware',
          body: [
            'The keyboard controller is the <span class="term">i8042</span>. When a key is pressed it puts a <span class="term">scancode</span> in the output register at port <code>0x60</code> and raises IRQ 1. Reading port <code>0x60</code> acknowledges the byte; reading the status register at <code>0x64</code> tells you whether the buffer is full.',
            'Scancodes are not ASCII. Set 1 (the default) assigns <code>0x1E</code> to <code>A</code>, <code>0x1F</code> to <code>S</code>, and <code>0x0E</code> to backspace. A key release sends the same code with the high bit set (<code>0x9E</code> for <code>A</code>). That is how the driver detects “held” versus “pressed”.',
            'The translation table is 128 entries of “character or 0”. Shift, caps lock and ctrl are tracked in a modifier variable and applied before the lookup. Extended keys (arrows, function keys) send a <code>0xE0</code> prefix first.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.8, 0],
            entities: [
              box('kbd', 'keyboard', [-5.6, 0.8, 0], [2.2, 1.2, 2.2], 'green'),
              box('i8042', 'i8042 · 0x60', [-2.2, 0.8, 0], [2.4, 1.3, 2.4], 'orange'),
              box('irq1', 'IRQ 1', [1.2, 0.8, 0], [1.8, 1.1, 1.8], 'pink'),
              box('table', 'scancode table', [4.4, 0.8, 0], [2.4, 1.3, 2.4], 'violet'),
              box('buf', 'ring buffer', [0, 3.1, 0], [4, 1, 2.2], 'blue'),
            ],
            links: [link('kbd', 'i8042', 'scancode'), link('i8042', 'irq1', 'interrupt'), link('irq1', 'table', 'translate'), link('table', 'buf', 'push')],
            flows: [flow(['kbd', 'i8042', 'irq1', 'table', 'buf'], 0.9, 'key')],
          },
          code: [
            {
              file: 'keyboard.c',
              lang: 'c',
              text: `static const char map[128] = {
    /* 0x00-0x1F */ 0,27,'1','2','3','4','5','6','7','8','9','0','-','=',8,
    /* 0x10-0x1F */ 9,'q','w','e','r','t','y','u','i','o','p','[',']',10,
    /* 0x20-0x2F */ 0,'a','s','d','f','g','h','j','k','l',';','\\'',0,'\`',
    /* 0x30-0x3F */ 0,'\\\\','z','x','c','v','b','n','m',',','.','/',0,'*',
};

static char kbd_buf[256];
static u32 kbd_head = 0, kbd_tail = 0;

void kbd_push(char c) {
    u32 next = (kbd_head + 1) & 255;
    if (next == kbd_tail) return;      /* full: drop, never overwrite */
    kbd_buf[kbd_head] = c;
    kbd_head = next;
}

int kbd_pop(char *out) {
    if (kbd_tail == kbd_head) return 0; /* empty */
    *out = kbd_buf[kbd_tail];
    kbd_tail = (kbd_tail + 1) & 255;
    return 1;
}

void keyboard_handler(void) {
    u8 sc = inb(0x60);
    if (sc & 0x80) return;              /* key release */
    char c = map[sc & 0x7F];
    if (c) kbd_push(c);
}`,
            },
          ],
          callout: {
            kind: 'tip',
            text: 'A ring buffer with <b>head == tail</b> meaning empty, and “one slot wasted” meaning full, needs no lock in a single-producer single-consumer case.',
          },
        },
        {
          title: 'From scancode to read()',
          chapter: 'delivery',
          body: [
            'A process that calls <code>read(0, buf, n)</code> wants a line, not a scancode. The tty layer sits between the driver and the process: it does line discipline (canonical mode buffers until newline, raw mode passes bytes through), echo, and signal generation (<code>Ctrl-C</code> → <code>SIGINT</code>).',
            'If no process is waiting, the character stays in the tty buffer. If one is waiting, the tty wakes it. The wakeup is the important part: a blocked <code>read</code> is a task sitting in the sleep queue, and the driver marks it runnable.',
            'This is the first place where “the kernel has a queue of things that want to run” becomes concrete. The scheduler is not a separate subsystem; it is what every driver calls when it has something for a sleeping task.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('drv', 'driver', [-5.6, 0.9, 0], [2.2, 1.3, 2.2], 'orange'),
              slab('tty', 'tty · line discipline', [-2, 0.9, 0], [3, 1.6, 2.6], 'violet'),
              box('buf', 'tty buffer', [1.8, 0.9, 0], [2.2, 1.3, 2.2], 'blue'),
              box('proc', 'sleeping read()', [5.2, 0.9, 0], [2.4, 1.3, 2.4], 'green'),
              box('sched', 'scheduler', [1.8, 3.2, 0], [3, 1.1, 2.2], 'mint'),
            ],
            links: [link('drv', 'tty', 'byte'), link('tty', 'buf', 'canonical'), link('buf', 'proc', 'wake'), link('proc', 'sched', 'enqueue', { style: 'dashed' })],
            flows: [flow(['drv', 'tty', 'buf', 'proc'], 0.7, 'key')],
          },
          internals: {
            title: 'Canonical vs raw mode',
            rows: [
              ['canonical', 'line buffered; <code>read</code> returns at <code>\\n</code>; erase and kill processed'],
              ['raw', 'bytes delivered immediately; no echo, no signals'],
              ['echo', 'driver writes the character back to the screen'],
              ['signals', '<code>Ctrl-C</code> = <code>0x03</code> → <code>SIGINT</code> to the foreground group'],
              ['window size', '<code>TIOCGWINSZ</code> ioctl, sent as <code>SIGWINCH</code>'],
            ],
            note: '<code>stty raw -echo</code> is the fastest way to see the difference.',
          },
          commands: [
            { cmd: 'stty -a | head -3', out: 'speed 38400 baud; rows 40; columns 120; line = 0;\nintr = ^C; quit = ^\\\\; erase = ^?; kill = ^U; eof = ^D;' },
          ],
        },
        {
          title: 'The buffer is the driver',
          chapter: 'design',
          body: [
            'Every input driver has the same shape: an interrupt handler that produces bytes, a buffer, and a read path that consumes them. The only thing that changes is the producer. A mouse produces deltas, a network card produces packets, a disk produces sectors.',
            'Getting the buffer right is most of the work. Too small and you drop input under load; too large and latency grows. A power-of-two ring with a “full” check is the standard answer, and it is the same structure Linux uses in its tty flip buffers.',
            'The lesson generalises: a driver is a <span class="term">producer</span>, a buffer is the <span class="term">contract</span>, and the read path is the <span class="term">consumer</span>. Keep the three separate and the driver becomes easy to test.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.8, 0],
            entities: [
              box('prod', 'producer · IRQ', [-5.4, 0.8, 0], [2.4, 1.3, 2.4], 'orange'),
              slab('ring', 'ring buffer · 256', [0, 0.8, 0], [4.4, 1.8, 2.6], 'violet'),
              box('cons', 'consumer · read()', [5.2, 0.8, 0], [2.4, 1.3, 2.4], 'green'),
              box('full', 'full?', [0, 3.2, 0], [2, 1, 2], 'pink'),
              box('empty', 'empty?', [-3, 3.2, 0], [2, 1, 2], 'blue'),
            ],
            links: [link('prod', 'ring', 'push'), link('ring', 'cons', 'pop'), link('ring', 'full', 'check'), link('ring', 'empty', 'check')],
            flows: [flow(['prod', 'ring', 'cons'], 1.0, 'byte')],
          },
          metrics: [
            { k: 'buffer', v: '256 B' },
            { k: 'drop policy', v: 'newest wins' },
            { k: 'lock', v: 'none (SPSC)' },
          ],
        },
      ],
    },

    {
      id: 'frame-allocator',
      title: 'Frames and the Frame Allocator',
      tags: ['memory', 'allocator'],
      summary: 'A bitmap, a free list and a buddy: how the kernel owns every byte of RAM.',
      goals: [
        'Track free frames with a bitmap.',
        'Implement a first-fit allocator over the e820 map.',
        'Explain why the buddy allocator splits and merges.',
      ],
      steps: [
        {
          title: 'A bitmap over physical memory',
          chapter: 'bitmap',
          body: [
            'The simplest frame allocator is an array of bits, one per 4 KB frame. A set bit means used. Allocation scans for the first zero bit, sets it, and returns the frame number. Freeing clears the bit. That is the whole thing.',
            'The bitmap itself needs memory: one bit per 4 KB is 1/32768 of RAM, so 4 GB costs 128 KB. It lives in the kernel image or in a reserved region, and it is initialised from the e820 map with the kernel’s own frames marked used.',
            'The bitmap is fast enough for a hobby kernel and has one lovely property: it is obvious. When allocation returns the wrong frame, you can print the bitmap and see exactly which bit is wrong.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.6, 0],
            entities: [
              slab('ram', 'RAM · 4 GB', [0, 0.4, 0], [12, 0.6, 6], 'blue'),
              slab('bm', 'bitmap · 128 KB', [0, 2.6, -2], [10, 0.5, 1.6], 'violet'),
              box('used', 'used', [-4, 1.3, 1.6], [1.6, 0.7, 1.6], 'pink'),
              box('free', 'free', [-1.6, 1.3, 1.6], [1.6, 0.7, 1.6], 'green'),
              box('free2', 'free', [0.8, 1.3, 1.6], [1.6, 0.7, 1.6], 'green'),
              box('used2', 'used', [3.2, 1.3, 1.6], [1.6, 0.7, 1.6], 'pink'),
              box('scan', 'first-fit scan', [0, 4.2, 0], [3.4, 1, 2], 'orange'),
            ],
            links: [link('bm', 'used', '1'), link('bm', 'free', '0'), link('scan', 'bm', 'scan'), link('scan', 'free', 'alloc')],
            flows: [flow(['scan', 'bm', 'free'], 0.6, 'alloc')],
          },
          code: [
            {
              file: 'pmm.c',
              lang: 'c',
              text: `#define PAGE_SHIFT 12
#define PAGE_SIZE  (1u << PAGE_SHIFT)
#define MAX_FRAMES (4u * 1024u * 1024u / PAGE_SIZE)   /* 4 GB */

static u8 frame_map[MAX_FRAMES / 8];

static void frame_set(u32 f) { frame_map[f >> 3] |=  (1u << (f & 7)); }
static void frame_clr(u32 f) { frame_map[f >> 3] &= ~(1u << (f & 7)); }
static int  frame_test(u32 f){ return frame_map[f >> 3] &   (1u << (f & 7)); }

u32 frame_alloc(void) {
    for (u32 f = 0; f < MAX_FRAMES; f++) {
        if (!frame_test(f)) { frame_set(f); return f; }
    }
    return 0xFFFFFFFFu;            /* out of memory */
}

void frame_free(u32 f) {
    if (f < MAX_FRAMES) frame_clr(f);
}`,
            },
          ],
          internals: {
            title: 'Cost of the bitmap',
            rows: [
              ['1 GB', '32 KB of bitmap'],
              ['4 GB', '128 KB'],
              ['64 GB', '2 MB'],
              ['granularity', '4 KB — the smallest unit the MMU can map'],
              ['fragmentation', 'none at this level; the buddy allocator adds it'],
            ],
            note: 'The bitmap answers “is this frame free?”; it does not answer “give me 16 contiguous frames”.',
          },
        },
        {
          title: 'The buddy allocator',
          chapter: 'buddy',
          body: [
            'The <span class="term">buddy</span> allocator solves contiguous allocation. Memory is divided into blocks of size 2^k. To allocate 2^k, look for a free block of that size; if none exists, split a block of 2^(k+1) in half and recurse. To free, merge with your “buddy” if it is also free, and repeat.',
            'Splitting and merging keep the heap from fragmenting: any free block can be reconstructed by merging buddies, so the allocator can always satisfy a request if the total free memory is large enough.',
            'The cost is internal fragmentation: a request for 1 page may consume a 2-page block. Linux’s buddy allocator works at the page level and hands the blocks to higher-level allocators (slab, page cache) that carve them into objects.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              slab('root', 'order 4 · 16 pages', [0, 0.5, 0], [8, 0.6, 4], 'blue'),
              slab('l1', 'order 3', [-4, 1.6, 0], [3.6, 0.5, 3], 'green'),
              slab('l1b', 'order 3', [4, 1.6, 0], [3.6, 0.5, 3], 'sand'),
              slab('l2', 'order 2', [-4, 2.7, 0], [1.6, 0.5, 2.6], 'green'),
              slab('l2b', 'order 2', [-1.8, 2.7, 0], [1.6, 0.5, 2.6], 'sand'),
              slab('l3', 'order 1', [-4, 3.8, 0], [0.7, 0.5, 2.2], 'green'),
              slab('l3b', 'order 1', [-2.9, 3.8, 0], [0.7, 0.5, 2.2], 'sand'),
              box('alloc', 'alloc(1 page)', [4, 3.6, 0], [3, 1, 2], 'orange'),
            ],
            links: [link('root', 'l1', 'split'), link('root', 'l1b', 'split'), link('l1', 'l2', 'split'), link('l1', 'l2b', 'split'), link('l2', 'l3', 'split'), link('l2', 'l3b', 'split'), link('alloc', 'l3', 'wants', { style: 'dashed' })],
            flows: [],
          },
          internals: {
            title: 'Buddy arithmetic',
            rows: [
              ['index of buddy', '<code>idx ^ 1</code> — one bit flip'],
              ['split', 'free 2^k → two 2^(k-1) blocks'],
              ['merge', 'if buddy free, clear both and retry at 2^(k+1)'],
              ['order', '<code>k</code> where block size = 2^k pages'],
              ['max order', '10 on x86-64 Linux (4 MB blocks)'],
            ],
            note: 'The XOR is the whole trick. If you remember one line of allocator code, remember that one.',
          },
        },
        {
          title: 'Zones and the DMA problem',
          chapter: 'zones',
          body: [
            'Not all memory is equally usable. Some devices can only address the first 16 MB (<span class="term">ZONE_DMA</span>), some the first 4 GB (<span class="term">ZONE_DMA32</span>), and the rest is <span class="term">ZONE_NORMAL</span>. The allocator keeps a free list per zone per order.',
            'On a hobby kernel this matters the first time a driver returns garbage: the card wrote to a frame above 4 GB and the address wrapped. The fix is to allocate from the right zone.',
            'Zones are also how the kernel handles memory hotplug and NUMA: each node has its own zones, and the allocator prefers a local node to keep memory latency low.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.7, 0],
            entities: [
              slab('dma', 'ZONE_DMA · 16 MB', [-4.6, 0.6, 0], [3, 0.7, 3], 'pink'),
              slab('dma32', 'ZONE_DMA32 · 4 GB', [0, 0.6, 0], [3, 0.7, 3], 'orange'),
              slab('normal', 'ZONE_NORMAL', [4.6, 0.6, 0], [3, 0.7, 3], 'green'),
              box('dev', 'device', [0, 3, 0], [3, 1.1, 2.2], 'blue'),
              box('alloc', 'alloc_zone()', [-4.6, 3, 0], [2.6, 1, 2.2], 'violet'),
            ],
            links: [link('dev', 'dma', 'can address', { style: 'dashed' }), link('alloc', 'dma', 'from'), link('alloc', 'normal', 'from')],
            flows: [],
          },
          commands: [
            { cmd: 'cat /proc/zoneinfo | grep -E "Node|pages free" | head -6', out: 'Node 0, zone      DMA\n        pages free     3970\nNode 0, zone    DMA32\n        pages free     45231' },
          ],
        },
      ],
    },

    {
      id: 'kmalloc-heap',
      title: 'kmalloc: Slabs and the Kernel Heap',
      tags: ['memory', 'allocator'],
      summary: 'Frames are too big for a 32-byte inode: the slab allocator carves them into objects of exactly the right size.',
      goals: [
        'Explain why a slab cache beats a general heap for fixed-size objects.',
        'Describe the per-CPU free list.',
        'Build a simple <code>kmalloc</code> on top of the frame allocator.',
      ],
      steps: [
        {
          title: 'Objects, not pages',
          chapter: 'why',
          body: [
            'The frame allocator hands out 4 KB. A <code>task_struct</code> is 2 KB, an inode is 128 bytes, a network packet header is 64. Rounding every request up to 4 KB wastes most of RAM and makes the cache miss rate terrible.',
            'A <span class="term">slab</span> is a page (or a group of pages) carved into fixed-size slots. The cache keeps a list of <span class="term">full</span>, <span class="term">partial</span> and <span class="term">empty</span> slabs, and allocation pops a slot from a partial slab. Freeing pushes it back.',
            'Because every object in a cache is the same size, there is no fragmentation within the slab, and the free list is an intrusive linked list stored inside the free objects themselves — no extra memory.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              slab('page', 'page · 4 KB', [-5, 0.7, 0], [3, 0.7, 3], 'blue'),
              slab('s0', 'slot 0 · used', [-5, 1.5, 0], [0.6, 0.5, 2.6], 'green'),
              slab('s1', 'slot 1 · free', [-4.2, 1.5, 0], [0.6, 0.5, 2.6], 'sand'),
              slab('s2', 'slot 2 · used', [-3.4, 1.5, 0], [0.6, 0.5, 2.6], 'green'),
              slab('s3', 'slot 3 · free', [-2.6, 1.5, 0], [0.6, 0.5, 2.6], 'sand'),
              box('cache', 'kmem_cache · 32 B', [1.4, 0.9, 0], [3, 1.3, 2.6], 'violet'),
              box('req', 'kmalloc(32)', [5.2, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
            ],
            links: [link('page', 'cache', 'carved into'), link('cache', 'req', 'pop slot'), link('s1', 'cache', 'free list', { style: 'dashed' })],
            flows: [flow(['cache', 'req'], 0.8, 'alloc'), flow(['s1', 'cache'], 0.4, 'free')],
          },
          internals: {
            title: 'Slab states',
            rows: [
              ['empty', 'all slots free — can be returned to the page allocator'],
              ['partial', 'some slots used — allocation prefers these'],
              ['full', 'no free slots — allocation goes to another slab'],
              ['object size', 'rounded up to a power of two or a DMA-friendly size'],
              ['colour', 'slabs are offset by a few bytes to avoid cache-line aliasing'],
            ],
            note: 'Linux calls the per-size caches <code>kmalloc-32</code>, <code>kmalloc-64</code>, … and <code>dentry</code>, <code>inode_cache</code> for the big ones.',
          },
        },
        {
          title: 'Per-CPU caches',
          chapter: 'concurrency',
          body: [
            'Two CPUs allocating at the same time must not pop the same slot. A single lock around the slab would work but would serialise the hottest path in the kernel.',
            'The answer is a <span class="term">per-CPU</span> free list: each CPU keeps its own partial slab and its own array of free objects. Allocation touches only the local list, so it needs no lock at all. When the local list is empty, the CPU refills from the shared list under a lock — once per batch, not once per object.',
            'This is the same trick as the tcache in user-space malloc, and the same reason it is fast: the common case is a pointer swap on a local array.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('cpu0', 'CPU 0 cache', [-5.2, 0.9, 0], [2.6, 1.4, 2.6], 'green'),
              box('cpu1', 'CPU 1 cache', [-5.2, 3.1, 0], [2.6, 1.4, 2.6], 'blue'),
              slab('shared', 'shared partial slabs', [0, 0.9, 0], [3.4, 1.8, 2.6], 'violet'),
              box('lock', 'lock', [3.6, 0.9, 0], [1.8, 1.1, 1.8], 'pink'),
              box('page', 'page allocator', [6.4, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
            ],
            links: [link('cpu0', 'shared', 'refill'), link('cpu1', 'shared', 'refill'), link('shared', 'lock', 'under'), link('lock', 'page', 'get page')],
            flows: [flow(['cpu0', 'shared'], 0.4, 'refill')],
          },
          callout: {
            kind: 'key',
            text: 'The fast path is <b>lock-free</b> because it is <b>local</b>. Locality is the oldest optimisation in the kernel.',
          },
        },
        {
          title: 'A kmalloc you can write',
          chapter: 'code',
          body: [
            'A minimal <code>kmalloc</code> is a bump pointer over a set of pages, with a free list for freed blocks. It is not production quality — it cannot coalesce, and it fragments — but it is enough to build a filesystem and a process table on top of.',
            'The important detail is alignment: <code>malloc</code> must return memory aligned to the largest scalar type (16 bytes on x86-64), and page allocations must be page-aligned. The frame allocator already gives you page alignment for free.',
            'Once you have <code>kmalloc</code> and <code>kfree</code>, the kernel stops being a collection of static arrays. Every subsystem above this point allocates: tasks, inodes, buffers, sockets.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.8, 0],
            entities: [
              box('frame', 'frame_alloc()', [-5.4, 0.8, 0], [2.4, 1.3, 2.4], 'orange'),
              slab('heap', 'kernel heap', [-1.6, 0.8, 0], [3.4, 1.8, 2.6], 'blue'),
              box('free', 'free list', [2.2, 0.8, 0], [2.2, 1.2, 2.2], 'sand'),
              box('kmalloc', 'kmalloc(n)', [5.4, 0.8, 0], [2.2, 1.2, 2.2], 'green'),
              box('kfree', 'kfree(p)', [2.2, 3.1, 0], [2.2, 1, 2.2], 'violet'),
            ],
            links: [link('frame', 'heap', 'pages'), link('kmalloc', 'heap', 'carve'), link('kfree', 'free', 'push'), link('free', 'kmalloc', 'pop', { style: 'dashed' })],
            flows: [flow(['kmalloc', 'heap'], 0.9, 'alloc'), flow(['kfree', 'free'], 0.5, 'free')],
          },
          code: [
            {
              file: 'heap.c',
              lang: 'c',
              text: `#define HEAP_PAGES 64
static u8 *heap = 0;
static u32 heap_used = 0;

typedef struct block {
    struct block *next;
    u32 size;                      /* payload bytes */
    u8  free;
} block_t;

static block_t *free_list = 0;

void heap_init(void) {
    for (u32 i = 0; i < HEAP_PAGES; i++) {
        u32 f = frame_alloc();
        if (f == 0xFFFFFFFFu) break;
        map_page((u64)i * 0x1000, f);      /* identity map for now */
    }
    heap = (u8 *)0;
    heap_used = 0;
}

void *kmalloc(u32 n) {
    n = (n + 15) & ~15u;                   /* 16-byte alignment */
    for (block_t **pp = &free_list; *pp; pp = &(*pp)->next) {
        block_t *b = *pp;
        if (b->free && b->size >= n) {
            *pp = b->next;
            b->free = 0;
            return (u8 *)(b + 1);
        }
    }
    u32 need = n + sizeof(block_t);
    u8 *p = (u8 *)heap + heap_used;
    heap_used += (need + 15) & ~15u;
    block_t *b = (block_t *)p;
    b->size = n;
    b->free = 0;
    return (u8 *)(b + 1);
}

void kfree(void *p) {
    if (!p) return;
    block_t *b = (block_t *)((u8 *)p - sizeof(block_t));
    b->free = 1;
    b->next = free_list;
    free_list = b;
}`,
            },
          ],
          commands: [
            { cmd: 'cat /proc/slabinfo | head -5', out: 'slabinfo - version: 2.1\n# name            <active_objs> <num_objs> <objsize> <objperslab> : tunables\nkmalloc-64            12450     12672     64   63 : tunables' },
            { cmd: 'grep -E "Slab|KernelStack" /proc/meminfo', out: 'Slab:              84512 kB\nKernelStack:       16384 kB' },
          ],
        },
      ],
    },
  ],
};