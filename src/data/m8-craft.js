import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 08 — CRAFT
   The workflow, the design decisions, and a capstone you can actually finish.
   ========================================================================== */

export const m8 = {
  id: 'craft',
  num: 8,
  title: 'Craft',
  tone: 'green',
  color: '#7fc278',
  blurb: 'How to work: build, boot, debug, decide, and ship a Unix-like shell as the capstone.',
  lessons: [
    {
      id: 'build-boot-debug',
      title: 'Build, Boot, Debug',
      tags: ['workflow', 'debugging'],
      summary: 'The loop you will repeat a thousand times, and the four tools that make it fast.',
      goals: [
        'Set up a one-command build-and-run loop.',
        'Debug with gdb over a serial port.',
        'Read a triple fault from the QEMU log.',
      ],
      steps: [
        {
          title: 'The loop',
          chapter: 'loop',
          body: [
            'The development loop is: edit, <code>make run</code>, observe, repeat. Anything that adds a manual step will be skipped when you are tired, so make the loop one command and make the output readable.',
            'Keep the serial log. A kernel that prints to <code>0x3F8</code> can be read from the terminal, from a file, and from CI. A kernel that prints only to VGA cannot be debugged after a crash.',
            'Commit often, and keep a <code>known-good</code> tag. When a change breaks the boot, <code>git diff known-good</code> is the fastest way to find the one line that did it.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('edit', 'edit', [-5.6, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              box('make', 'make run', [-3, 0.9, 0], [2, 1.1, 2], 'orange'),
              box('qemu', 'qemu', [-0.4, 0.9, 0], [1.8, 1.1, 1.8], 'blue'),
              box('serial', 'serial log', [2.2, 0.9, 0], [2.2, 1.2, 2.2], 'violet'),
              box('gdb', 'gdb', [5, 0.9, 0], [1.8, 1.1, 1.8], 'pink'),
              cyl('loop', 'repeat', [0, 3.2, 0], [1.8, 1.8, 1.8], 'sand'),
            ],
            links: [link('edit', 'make', 'save'), link('make', 'qemu', 'build'), link('qemu', 'serial', 'prints'), link('serial', 'gdb', 'inspect'), link('gdb', 'edit', 'fix', { style: 'dashed' })],
            flows: [flow(['edit', 'make', 'qemu', 'serial'], 0.6, 'loop')],
          },
          code: [
            {
              file: 'Makefile (run targets)',
              lang: 'make',
              text: `run: os.img
	qemu-system-x86_64 -drive format=raw,file=os.img \\
	    -serial stdio -display none -no-reboot

run-gui: os.img
	qemu-system-x86_64 -drive format=raw,file=os.img -serial stdio

debug: os.img
	qemu-system-x86_64 -drive format=raw,file=os.img \\
	    -s -S -serial stdio &
	sleep 1
	gdb -q kernel.elf \\
	    -ex "target remote localhost:1234" \\
	    -ex "break kmain" \\
	    -ex "continue"`,
            },
          ],
          commands: [
            { cmd: 'make run', out: '[kernel] kmain at 0x101020\n[kernel] 32 frames free\n[kernel] timer 100 Hz' },
          ],
        },
        {
          title: 'gdb over a serial port',
          chapter: 'gdb',
          body: [
            'QEMU’s <code>-s</code> opens a gdbstub on port 1234 and <code>-S</code> freezes the CPU at reset. <code>target remote :1234</code> connects, <code>break kmain</code> sets a symbol breakpoint, and <code>continue</code> runs until it hits.',
            'The useful commands are <code>info registers</code>, <code>x/8i $rip</code>, <code>bt</code> and <code>frame</code>. Because the kernel is freestanding, there is no libc backtrace — but the stack frames are real, and <code>bt</code> works if the frame pointer is preserved.',
            'Compile with <code>-g</code> and without optimisation (<code>-O0</code>) while debugging. Optimised code jumps around, and the line you are looking at is not the line that ran.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('gdb', 'gdb', [-5.4, 0.9, 0], [2, 1.1, 2], 'pink'),
              box('stub', 'gdbstub :1234', [-2.2, 0.9, 0], [2.4, 1.2, 2.4], 'violet'),
              box('qemu', 'qemu -S', [1, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('cpu', 'CPU', [4, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('src', 'kernel.c', [4, 3.2, 0], [2.2, 1, 2], 'green'),
            ],
            links: [link('gdb', 'stub', 'connect'), link('stub', 'qemu', 'control'), link('qemu', 'cpu', 'step'), link('src', 'gdb', 'lines', { style: 'dashed' })],
            flows: [flow(['gdb', 'stub', 'qemu', 'cpu'], 0.5, 'debug')],
          },
          commands: [
            { cmd: 'gdb -q kernel.elf -ex "target remote :1234" -ex "break kmain" -ex continue', out: 'Breakpoint 1, kmain () at kernel.c:42\n42      serial_init();' },
            { cmd: 'gdb -q kernel.elf -ex "target remote :1234" -ex "info registers rip rsp cr3"', out: 'rip            0x101020  0x101020 <kmain>\nrsp            0x8fff0   0x8fff0\ncr3            0x1000    0x1000' },
          ],
        },
        {
          title: 'Reading a triple fault',
          chapter: 'faults',
          body: [
            'A <span class="term">triple fault</span> is the CPU’s last resort: a fault while handling a fault while handling a fault. It resets the machine. QEMU logs it with <code>-d cpu_reset</code>, and the log tells you the last interrupt vector and the address.',
            'The three usual causes are a bad IDT entry (the handler address is wrong), a stack overflow in the handler, and a GDT problem. The log distinguishes them: a vector with an error code is usually a protection fault; a reset with no vector is usually the stack.',
            'The fix is always the same: make the handler print something before it does anything else. A handler that prints is a handler you can debug.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('f1', 'fault', [-5.2, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              box('f2', 'fault in handler', [-2.2, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
              box('f3', 'fault in that handler', [0.8, 0.9, 0], [2.4, 1.3, 2.4], 'pink'),
              box('reset', 'reset', [4.2, 0.9, 0], [2, 1.1, 2], 'violet'),
              box('log', 'qemu.log', [4.2, 3.2, 0], [2.2, 1, 2], 'blue'),
            ],
            links: [link('f1', 'f2', 'while'), link('f2', 'f3', 'while'), link('f3', 'reset', 'triple'), link('reset', 'log', 'records', { style: 'dashed' })],
            flows: [],
          },
          commands: [
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=os.img -d cpu_reset,int -D qemu.log', out: '0: v=0e e=0082 i=1 cpl=0 IP=0008:0000000000101042 pc=0000000000101042 SP=0010:000000000009f000' },
            { cmd: 'tail -3 qemu.log', out: 'Triple fault\nCPU Reset (CPU 0)\n0: v=00 e=0000 i=0 cpl=0 IP=0000:0000fff0 pc=0000000000000fff0' },
          ],
          callout: {
            kind: 'warn',
            text: 'If QEMU reboots in a loop, the machine is triple-faulting. Add <code>-no-reboot</code> so it exits and you can read the log.',
          },
        },
      ],
    },

    {
      id: 'design-tiny-os',
      title: 'Designing Your Tiny OS',
      tags: ['architecture'],
      summary: 'The decisions that are hard to reverse: layout, locking, naming and the syscall ABI.',
      goals: [
        'Choose a kernel layout and justify it.',
        'Decide where the locks go.',
        'Keep the syscall ABI stable while the internals change.',
      ],
      steps: [
        {
          title: 'Layout first',
          chapter: 'layout',
          body: [
            'The first irreversible decision is where things live. A <span class="term">higher-half</span> kernel maps itself at <code>0xFFFFFFFF80000000</code> and the user space below; a <span class="term">lower-half</span> kernel sits at 1 MB and shares the low addresses with user code.',
            'Higher-half is more work — the loader must map the kernel before jumping, and the bootstrap code must be identity-mapped — but it makes the boundary clean: user pointers are always below a fixed line, and the kernel is always at the top.',
            'The second decision is the maximum sizes: tasks, open files, physical memory. Fixed arrays are simpler and fail loudly; dynamic allocation is flexible and fails subtly. Start with fixed arrays and a <code>panic()</code> when they fill.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 1, 0],
            entities: [
              slab('user', 'user space · 0x0–0x7FFF FFFF FFFF', [-4.4, 0.6, 0], [3.4, 0.8, 3], 'green'),
              slab('kernel', 'kernel · 0xFFFF8000 00000000+', [1.6, 0.6, 0], [4.4, 0.8, 3], 'violet'),
              box('line', 'the line', [-0.8, 2.4, 0], [0.4, 2.4, 2.6], 'pink'),
              box('task', 'task table', [1.6, 2.4, 0], [2, 1, 2], 'orange'),
              box('fd', 'fd table', [4.2, 2.4, 0], [1.8, 1, 1.8], 'blue'),
            ],
            links: [link('user', 'line', 'below'), link('kernel', 'line', 'above'), link('kernel', 'task', 'has'), link('kernel', 'fd', 'has')],
            flows: [],
          },
          internals: {
            title: 'Two layouts',
            rows: [
              ['lower-half', 'kernel at 1 MB; simple loader; user and kernel share low addresses'],
              ['higher-half', 'kernel at 0xFFFF800000000000; clean split; harder bootstrap'],
              ['identity map', 'the first 1–2 GB mapped 1:1 so the loader can run'],
              ['direct map', 'a linear map of all physical memory at a fixed virtual base'],
            ],
            note: 'Pick higher-half if you can. The bootstrap cost is paid once.',
          },
        },
        {
          title: 'Locks and interrupts',
          chapter: 'locking',
          body: [
            'The kernel is interruptible, so every shared structure needs a policy. The simplest is to disable interrupts around the critical section — correct, and terrible for latency if the section is long.',
            'The standard hierarchy is: a <span class="term">spinlock</span> for short sections, with interrupts disabled; a <span class="term">mutex</span> for sleeping sections; and a <span class="term">rwlock</span> when readers dominate. The rule is never to sleep while holding a spinlock.',
            'The second rule is ordering: always take locks in the same order, or you have a deadlock. Document the order in one place — the top of the file is traditional.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('irq', 'IRQ handler', [-5.4, 0.9, 0], [2.2, 1.2, 2.2], 'pink'),
              box('task', 'task', [-2.4, 0.9, 0], [2, 1.1, 2], 'green'),
              slab('lock', 'spinlock', [0.6, 0.9, 0], [2.4, 1.6, 2.2], 'orange'),
              box('data', 'shared data', [3.6, 0.9, 0], [2.2, 1.2, 2.2], 'blue'),
              box('order', 'lock order', [3.6, 3.2, 0], [2.4, 1, 2.2], 'violet'),
            ],
            links: [link('irq', 'lock', 'cli'), link('task', 'lock', 'spin'), link('lock', 'data', 'protects'), link('order', 'lock', 'documented', { style: 'dashed' })],
            flows: [],
          },
          callout: {
            kind: 'warn',
            text: 'A spinlock held across a <code>kmalloc</code> is a deadlock waiting for a slow allocation. Keep the critical section to a few instructions.',
          },
        },
        {
          title: 'Keep the ABI boring',
          chapter: 'abi',
          body: [
            'The syscall table is the one interface you cannot easily change: user programs are compiled against it. Add new calls at the end, never renumber, and never change the meaning of an existing argument.',
            'The same applies to the on-disk format and the ELF layout. A stable ABI is what lets you rewrite the scheduler without recompiling the shell.',
            'Version the things that touch the outside world — the multiboot header, the filesystem magic, the initramfs format — and keep a test that boots the old image.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('user', 'user program', [-5.6, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              slab('abi', 'syscall ABI · stable', [-2, 0.9, 0], [2.8, 1.8, 2.4], 'orange'),
              box('k1', 'scheduler v1', [1.4, 1.7, 0], [2.2, 1.1, 2.2], 'blue'),
              box('k2', 'scheduler v2', [1.4, 0.4, 0], [2.2, 1.1, 2.2], 'violet'),
              box('test', 'boot test', [4.4, 0.9, 0], [2, 1.1, 2], 'pink'),
            ],
            links: [link('user', 'abi', 'calls'), link('abi', 'k1', 'backs'), link('abi', 'k2', 'backs', { style: 'dashed' }), link('test', 'k2', 'verifies')],
            flows: [],
          },
          internals: {
            title: 'ABI stability rules',
            rows: [
              ['numbers', 'append only; never reuse'],
              ['arguments', 'never repurpose; add a new call instead'],
              ['structs', 'never reorder; append fields'],
              ['errors', 'keep <code>-errno</code> values stable'],
              ['on-disk', 'magic + version + reserved fields'],
            ],
            note: 'Boring interfaces are a feature. Excitement belongs inside the kernel.',
          },
        },
      ],
    },

    {
      id: 'capstone-shell',
      title: 'Capstone: a Unix-like Shell',
      tags: ['capstone', 'project'],
      summary: 'Put it together: a shell with pipes, redirection, jobs and builtins — the program that proves the OS works.',
      goals: [
        'Build a shell that supports pipelines and redirection.',
        'Add job control with process groups.',
        'Test it against the real <code>ls</code>, <code>grep</code> and <code>cat</code>.',
      ],
      steps: [
        {
          title: 'The architecture',
          chapter: 'design',
          body: [
            'A shell has three parts: a <span class="term">reader</span> that builds a line, a <span class="term">parser</span> that turns it into a pipeline of commands with redirections, and an <span class="term">executor</span> that forks, wires the descriptors, and waits.',
            'The parser is the only part with real complexity. A pipeline is a list of <em>simple commands</em>; a simple command is a list of words plus redirections. Splitting on <code>|</code>, <code>&lt;</code>, <code>&gt;</code> and <code>;</code> outside quotes is enough for a first version.',
            'The executor is where the OS knowledge shows: <code>pipe</code>, <code>dup2</code>, <code>close</code>, <code>fork</code>, <code>execvp</code>, <code>waitpid</code>, <code>setpgid</code>, <code>tcsetpgrp</code>.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('read', 'reader', [-5.6, 0.9, 0], [1.9, 1.1, 1.9], 'green'),
              box('parse', 'parser', [-2.8, 0.9, 0], [1.9, 1.1, 1.9], 'orange'),
              box('exec', 'executor', [0, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('fork', 'fork', [3, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
              box('wait', 'wait', [5.6, 0.9, 0], [1.8, 1.1, 1.8], 'pink'),
              slab('pipe', 'pipe', [3, 3.2, 0], [2.4, 0.8, 2], 'sand'),
            ],
            links: [link('read', 'parse', 'line'), link('parse', 'exec', 'argv'), link('exec', 'fork', 'spawn'), link('fork', 'pipe', 'wire'), link('exec', 'wait', 'reap')],
            flows: [flow(['read', 'parse', 'exec', 'fork'], 0.55, 'run')],
          },
          code: [
            {
              file: 'shell.c',
              lang: 'c',
              text: `#define MAX_ARGS 64

typedef struct {
    char *argv[MAX_ARGS];
    int   argc;
    char *in, *out;          /* redirection targets, or NULL */
} cmd_t;

typedef struct {
    cmd_t cmds[MAX_ARGS];
    int   n;
} line_t;

line_t parse(char *s);      /* split on | ; < > outside quotes */
void  run(line_t *l);       /* wire pipes, fork, exec, wait */

int main(void) {
    char *line;
    while ((line = read_line())) {
        line_t l = parse(line);
        if (l.n) run(&l);
        free(line);
    }
    return 0;
}`,
            },
          ],
        },
        {
          title: 'The executor',
          chapter: 'code',
          body: [
            'For each command in the pipeline, create a pipe to the next one, <code>fork</code>, and in the child wire stdin/stdout: <code>dup2</code> the pipe ends, then the redirection files, then <code>execvp</code>. In the parent, close the ends it does not need and remember the pid.',
            'The order matters: pipe first, then redirection, so an explicit <code>&gt;file</code> overrides the pipe. And close every descriptor you are not using, or the reader never sees EOF.',
            'The parent waits for every pid, then returns the status of the last command. That is <code>$?</code> for a pipeline.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 1, 0],
            entities: [
              box('p1', 'cmd 1', [-5.4, 1, 0], [1.9, 1.1, 1.9], 'green'),
              slab('pipe1', 'pipe', [-2.4, 1, 0], [1.8, 1.2, 1.8], 'sand'),
              box('p2', 'cmd 2', [0.4, 1, 0], [1.9, 1.1, 1.9], 'orange'),
              slab('pipe2', 'pipe', [3.2, 1, 0], [1.8, 1.2, 1.8], 'sand'),
              box('p3', 'cmd 3', [5.8, 1, 0], [1.9, 1.1, 1.9], 'violet'),
              box('out', '> file', [0.4, 3.3, 0], [2, 1, 2], 'pink'),
            ],
            links: [link('p1', 'pipe1', '1'), link('pipe1', 'p2', '0'), link('p2', 'pipe2', '1'), link('pipe2', 'p3', '0'), link('p3', 'out', 'dup2', { style: 'dashed' })],
            flows: [flow(['p1', 'pipe1', 'p2', 'pipe2', 'p3'], 0.9, 'bytes')],
          },
          code: [
            {
              file: 'run.c',
              lang: 'c',
              text: `void run(line_t *l) {
    int prev = -1;
    pid_t pids[MAX_ARGS];

    for (int i = 0; i < l->n; i++) {
        int fds[2];
        if (i < l->n - 1) pipe(fds);

        pid_t pid = fork();
        if (pid == 0) {
            if (prev != -1) { dup2(prev, 0); close(prev); }
            if (i < l->n - 1) { dup2(fds[1], 1); close(fds[0]); close(fds[1]); }

            cmd_t *c = &l->cmds[i];
            if (c->in)  { int f = open(c->in, O_RDONLY);  dup2(f, 0); close(f); }
            if (c->out) { int f = open(c->out, O_WRONLY|O_CREAT|O_TRUNC, 0644);
                          dup2(f, 1); close(f); }

            execvp(c->argv[0], c->argv);
            _exit(127);
        }
        pids[i] = pid;
        if (prev != -1) close(prev);
        if (i < l->n - 1) { close(fds[1]); prev = fds[0]; }
    }

    int status = 0;
    for (int i = 0; i < l->n; i++) {
        int st; waitpid(pids[i], &st, 0);
        if (i == l->n - 1) status = st;
    }
    last_status = WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}`,
            },
          ],
          callout: {
            kind: 'tip',
            text: 'Test with <code>./sh -c "ps aux | grep bash | wc -l"</code>. If it hangs, you left a pipe end open somewhere.',
          },
        },
        {
          title: 'Jobs, builtins and the finish line',
          chapter: 'finish',
          body: [
            'Job control is <code>setpgid</code> on each child, <code>tcsetpgrp</code> on the terminal, and a list of jobs with their pgids and states. <code>fg</code> gives the terminal back and sends <code>SIGCONT</code>; <code>bg</code> sends <code>SIGCONT</code> and leaves the terminal alone.',
            'Builtins are commands the shell implements itself: <code>cd</code>, <code>export</code>, <code>exit</code>, <code>jobs</code>, <code>fg</code>, <code>bg</code>. Everything else is a program on disk.',
            'When <code>ls</code>, <code>grep</code>, <code>cat</code> and <code>ps</code> all work through your shell, you have built a Unix. The OS underneath can be yours or Linux — the shell does not care, and that is the point.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('sh', 'your shell', [-5.6, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('ls', 'ls', [-2.6, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('grep', 'grep', [0.2, 0.9, 0], [1.8, 1.1, 1.8], 'blue'),
              box('cat', 'cat', [3, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
              box('ps', 'ps', [5.6, 0.9, 0], [1.8, 1.1, 1.8], 'pink'),
              cyl('os', 'your OS / Linux', [0, 3.3, 0], [2, 2, 2], 'sand'),
            ],
            links: [link('sh', 'ls', 'fork'), link('sh', 'grep', 'fork'), link('sh', 'cat', 'fork'), link('sh', 'ps', 'fork'), link('os', 'sh', 'runs on', { style: 'dashed' })],
            flows: [flow(['sh', 'ls'], 0.8, 'run'), flow(['sh', 'grep'], 0.6, 'run')],
          },
          code: [
            {
              file: 'builtins.c',
              lang: 'c',
              text: `int builtin(char **argv) {
    if (!strcmp(argv[0], "cd")) {
        if (!argv[1] || chdir(argv[1])) perror("cd");
        return 1;
    }
    if (!strcmp(argv[0], "export")) {
        for (int i = 1; argv[i]; i++) setenv_var(argv[i]);
        return 1;
    }
    if (!strcmp(argv[0], "exit")) exit(0);
    if (!strcmp(argv[0], "jobs")) { list_jobs(); return 1; }
    if (!strcmp(argv[0], "fg"))   { do_fg(argv[1]); return 1; }
    if (!strcmp(argv[0], "bg"))   { do_bg(argv[1]); return 1; }
    return 0;                      /* not a builtin: exec it */
}`,
            },
          ],
          commands: [
            { cmd: './sh', out: '$ ' },
            { cmd: '$ ps aux | grep bash | wc -l', out: '3' },
            { cmd: '$ sleep 30', out: '(press Ctrl-Z)' },
            { cmd: '$ jobs', out: '[1]+  Stopped                 sleep 30' },
            { cmd: '$ bg', out: '[1]+ sleep 30 &' },
          ],
          callout: {
            kind: 'key',
            text: 'The capstone is done when your shell runs <b>your</b> kernel’s <code>ls</code> on <b>your</b> filesystem. That is the whole course in one command.',
          },
        },
      ],
    },
  ],
};