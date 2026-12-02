import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 04 — PROCESSES & SCHEDULING
   The task struct, the context switch, the scheduler and the syscall that
   makes a new process.
   ========================================================================== */

export const m4 = {
  id: 'processes',
  num: 4,
  title: 'Processes & Scheduling',
  tone: 'blue',
  color: '#2f86ce',
  blurb: 'Turn one CPU into many: a task struct, a saved stack, a scheduler and fork().',
  lessons: [
    {
      id: 'task-struct',
      title: 'The Task Struct',
      tags: ['process', 'data structures'],
      summary: 'Everything the kernel needs to know about a program that is or is not running.',
      goals: [
        'List the fields a PCB must have.',
        'Distinguish the three scheduler queues.',
        'Explain what “context” actually means.',
      ],
      steps: [
        {
          title: 'A process is a struct plus a stack',
          chapter: 'pcb',
          body: [
            'A <span class="term">process</span> is a program plus everything it needs to run: its memory, its open files, its registers, its stack, its parent, its exit status. The kernel keeps all of that in one structure, the <span class="term">PCB</span> (process control block) — <code>task_struct</code> in Linux.',
            'The stack is not inside the struct. Each task has a kernel stack (8 or 16 KB) and a user stack mapped in its own address space. The struct holds a pointer to the saved kernel stack; the saved registers live at the bottom of that stack.',
            'The minimum viable PCB is small: a state, a stack pointer, a page-table pointer, a parent pointer and a list node. Everything else — signals, credentials, namespaces — is added as the kernel grows.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('pcb', 'task_struct', [-5.2, 0.9, 0], [2.8, 1.6, 2.8], 'blue'),
              slab('state', 'state', [-5.2, 2.2, 0], [2.4, 0.4, 2.4], 'green'),
              slab('cr3', 'cr3', [-5.2, 1.6, 0], [2.4, 0.4, 2.4], 'orange'),
              slab('rsp', 'rsp', [-5.2, 1.0, 0], [2.4, 0.4, 2.4], 'violet'),
              slab('kstack', 'kernel stack', [-1.4, 0.9, 0], [2, 2.6, 2], 'sand'),
              box('user', 'user memory', [2.4, 0.9, 0], [2.4, 1.4, 2.4], 'mint'),
              box('files', 'fd table', [5.6, 0.9, 0], [2, 1.2, 2], 'pink'),
            ],
            links: [link('pcb', 'kstack', 'rsp →'), link('pcb', 'user', 'cr3 →'), link('pcb', 'files', 'owns')],
            flows: [],
          },
          internals: {
            title: 'Minimum PCB fields',
            rows: [
              ['state', '<code>RUNNING · READY · SLEEPING · ZOMBIE</code>'],
              ['rsp', 'saved kernel stack pointer'],
              ['cr3', 'page-table root for this address space'],
              ['parent', 'who waits for us; who we wait for'],
              ['exit_code', 'what <code>wait()</code> returns'],
              ['list', 'node in the run queue / sleep queue'],
            ],
            note: 'Everything else is a feature. The five fields above are the kernel.',
          },
        },
        {
          title: 'Three queues',
          chapter: 'queues',
          body: [
            'The scheduler keeps tasks in <span class="term">queues</span>. The <span class="term">run queue</span> holds tasks that could run right now. A <span class="term">sleep queue</span> holds tasks waiting for an event, each with a deadline or a condition. The <span class="term">zombie</span> list holds tasks that have exited but whose parent has not collected the status.',
            'A task moves between queues: <code>read()</code> on an empty buffer moves it from running to sleeping; the keyboard interrupt moves it back to ready. The state field is the queue membership, and the queue is the list node.',
            'Keeping the queues separate is what makes the scheduler cheap: it only ever looks at the run queue, which is small, instead of scanning every task in the system.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              slab('run', 'run queue · READY', [-4.6, 0.7, 0], [3, 0.7, 3], 'green'),
              box('r1', 'A', [-5.2, 1.6, 0], [0.9, 0.7, 0.9], 'green'),
              box('r2', 'B', [-4.0, 1.6, 0], [0.9, 0.7, 0.9], 'green'),
              slab('sleep', 'sleep queue', [0, 0.7, 0], [3, 0.7, 3], 'orange'),
              box('s1', 'C', [-0.6, 1.6, 0], [0.9, 0.7, 0.9], 'orange'),
              box('s2', 'D', [0.6, 1.6, 0], [0.9, 0.7, 0.9], 'orange'),
              slab('z', 'zombies', [4.6, 0.7, 0], [3, 0.7, 3], 'pink'),
              box('z1', 'E', [4.6, 1.6, 0], [0.9, 0.7, 0.9], 'pink'),
              box('cpu', 'CPU', [0, 3.4, -1.6], [3, 1, 2], 'blue'),
            ],
            links: [link('run', 'cpu', 'dispatch'), link('s1', 'run', 'wake', { style: 'dashed' }), link('cpu', 'sleep', 'block'), link('z1', 'run', 'reap', { style: 'dotted' })],
            flows: [flow(['run', 'cpu'], 0.8, 'run'), flow(['s1', 'run', 'cpu'], 0.35, 'wake')],
          },
          callout: {
            kind: 'note',
            text: 'A zombie is not a running process. It is a <b>record</b> waiting to be read by <code>wait()</code>. If the parent never waits, the zombie is reparented to init and reaped.',
          },
        },
        {
          title: 'What “context” means',
          chapter: 'context',
          body: [
            'The <span class="term">context</span> of a task is the complete set of state that must be restored for it to continue as if nothing happened: the general-purpose registers, the instruction pointer, the stack pointer, the flags, the floating-point state, and the address space.',
            'On x86-64 the integer context is 17 quadwords: <code>rax, rbx, rcx, rdx, rsi, rdi, rbp, rsp, r8–r15, rip, rflags</code>. The FPU state is 512 bytes and is usually restored lazily. The address space is a single <code>CR3</code> write.',
            'The context switch is therefore: save the current task’s registers onto its kernel stack, read the next task’s saved stack pointer, restore its registers, write its <code>CR3</code>, and <code>ret</code>. That is the entire mechanism.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 1, 0],
            entities: [
              slab('old', 'task A stack', [-5.4, 0.9, 0], [2.4, 2.4, 2.4], 'sand'),
              slab('new', 'task B stack', [5.4, 0.9, 0], [2.4, 2.4, 2.4], 'blue'),
              box('save', 'save', [-1.8, 1.4, 0], [1.8, 1.1, 1.8], 'green'),
              box('load', 'load', [1.8, 1.4, 0], [1.8, 1.1, 1.8], 'orange'),
              cyl('regs', 'registers', [0, 3.3, 0], [1.8, 1.8, 1.8], 'violet'),
            ],
            links: [link('old', 'save', 'push'), link('save', 'regs', 'into'), link('regs', 'load', 'from'), link('load', 'new', 'pop')],
            flows: [flow(['old', 'save', 'regs', 'load', 'new'], 0.4, 'switch')],
          },
          internals: {
            title: 'x86-64 integer context (17 slots)',
            rows: [
              ['0–6', '<code>r15 r14 r13 r12 rbp rbx r11</code>'],
              ['7–10', '<code>r10 r9 r8 rax</code>'],
              ['11', '<code>rcx</code>'],
              ['12', '<code>rdx</code>'],
              ['13', '<code>rsi</code>'],
              ['14', '<code>rdi</code>'],
              ['15', 'saved <code>CR3</code> (or loaded separately)'],
              ['16', '<code>ret</code> target = <code>rip</code>'],
            ],
            note: 'The order is fixed by the switcher. Save and restore must agree exactly.',
          },
        },
      ],
    },

    {
      id: 'context-switch',
      title: 'The Context Switch',
      tags: ['assembly', 'scheduling'],
      summary: 'Two stacks, a handful of pushes, and the moment one program becomes another.',
      goals: [
        'Write <code>switch_to</code> in assembly.',
        'Explain the role of the kernel stack in the switch.',
        'Show why <code>CR3</code> must be written before <code>ret</code>.',
      ],
      steps: [
        {
          title: 'The switch in twelve instructions',
          chapter: 'code',
          body: [
            'The switch is a function with two pointer arguments: the address of the current task’s saved <code>rsp</code> slot, and the next task’s saved <code>rsp</code> slot. It pushes the callee-saved registers, stores <code>rsp</code>, loads the new <code>rsp</code>, pops the registers, and returns.',
            'Only the <span class="term">callee-saved</span> registers need saving: <code>rbx, rbp, r12–r15</code>. The caller-saved ones are already dead by the time the switch happens, because the switch is called from C and the compiler has spilled whatever it needs.',
            'The return address is on the stack, so <code>ret</code> goes to whoever called <code>switch_to</code> — which is the scheduler, in the new task’s kernel stack. That is the trick: the new task “returns” into the middle of its own past.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 1, 0],
            entities: [
              box('sched', 'schedule()', [-5.6, 1, 0], [2.4, 1.3, 2.4], 'green'),
              slab('cur', 'current rsp', [-2, 1, 0], [2, 1.8, 2], 'sand'),
              box('push', 'push r15…', [1.4, 1, 0], [2, 1.2, 2], 'orange'),
              box('swap', 'swap rsp', [4.4, 1, 0], [2, 1.2, 2], 'violet'),
              slab('next', 'next rsp', [4.4, 3.2, 0], [2.4, 1.8, 2], 'blue'),
            ],
            links: [link('sched', 'cur', 'read'), link('cur', 'push', 'save'), link('push', 'swap', 'then'), link('swap', 'next', 'load')],
            flows: [flow(['sched', 'cur', 'push', 'swap', 'next'], 0.45, 'switch')],
          },
          code: [
            {
              file: 'switch.S',
              lang: 'asm',
              text: `; void switch_to(u64 **old_rsp, u64 *new_rsp)
; rdi = &current->rsp, rsi = next->rsp
global switch_to
switch_to:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    push r15

    mov  [rdi], rsp        ; save the current stack pointer

    mov  rsp, rsi          ; load the next stack pointer
    pop  r15
    pop  r14
    pop  r13
    pop  r12
    pop  rbx
    pop  rbp
    ret                    ; "returns" into the next task`,
            },
            {
              file: 'sched.c',
              lang: 'c',
              text: `extern void switch_to(u64 **old_rsp, u64 *new_rsp);

static task_t *current = 0;

void schedule(void) {
    task_t *next = pick_next_task();
    if (!next || next == current) return;

    u64 *old_sp = (u64 *)&current->rsp;
    current = next;

    /* switch address space before the ret, so the new task
       never executes a single instruction on the old CR3 */
    write_cr3(next->cr3);

    switch_to(old_sp, (u64 *)next->rsp);
}`,
            },
          ],
          callout: {
            kind: 'warn',
            text: 'Write <code>CR3</code> <b>before</b> <code>switch_to</code>. If you switch it after, the new task runs one instruction with the old page tables — and if that instruction touches its own stack, it faults.',
          },
        },
        {
          title: 'The first task is special',
          chapter: 'bootstrap',
          body: [
            'There is no “previous task” the first time the scheduler runs. The trick is to build a fake stack for the new task that looks exactly like a stack saved by <code>switch_to</code>: the six callee-saved registers, then a return address pointing at a small assembly stub.',
            'The stub calls the task’s entry function and then calls <code>exit()</code> if it ever returns. Without the stub, a task whose function returns would <code>ret</code> into garbage.',
            'This is also how <code>fork</code> creates a task: allocate a kernel stack, write the frame, and let the scheduler “switch” to a task that has never run.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 1, 0],
            entities: [
              slab('stack', 'new kernel stack', [-5, 1, 0], [2.6, 3, 2.6], 'blue'),
              slab('r15', 'r15', [-5, 3.0, 0], [2.2, 0.4, 2.2], 'sand'),
              slab('rbp', 'rbp', [-5, 2.4, 0], [2.2, 0.4, 2.2], 'sand'),
              slab('ret', 'ret → stub', [-5, 1.8, 0], [2.2, 0.4, 2.2], 'orange'),
              box('stub', 'task_entry', [-1.4, 1, 0], [2.2, 1.2, 2.2], 'green'),
              box('fn', 'entry()', [2, 1, 0], [2, 1.2, 2], 'violet'),
              box('exit', 'exit()', [5.2, 1, 0], [1.8, 1.1, 1.8], 'pink'),
            ],
            links: [link('ret', 'stub', 'returns to'), link('stub', 'fn', 'call'), link('fn', 'exit', 'if it returns')],
            flows: [flow(['stub', 'fn'], 0.7, 'run')],
          },
          code: [
            {
              file: 'task.c',
              lang: 'c',
              text: `extern void task_trampoline(void);

task_t *task_create(void (*entry)(void)) {
    task_t *t = kmalloc(sizeof(task_t));
    t->kstack = kmalloc(KSTACK_SIZE);
    t->cr3 = clone_pagedir();
    t->state = READY;

    u64 *sp = (u64 *)((u8 *)t->kstack + KSTACK_SIZE);
    *--sp = 0;              /* r15 */
    *--sp = 0;              /* r14 */
    *--sp = 0;              /* r13 */
    *--sp = 0;              /* r12 */
    *--sp = 0;              /* rbx */
    *--sp = 0;              /* rbp */
    *--sp = (u64)task_trampoline;   /* the "return address" */

    t->rsp = sp;
    list_push(&run_queue, &t->node);
    return t;
}

void task_trampoline(void) {
    current->entry();
    task_exit(0);
    for (;;) { }
}`,
            },
          ],
        },
        {
          title: 'Switching is not free',
          chapter: 'cost',
          body: [
            'A switch costs a few hundred cycles for the registers, plus the cost of the cache and TLB being wrong afterwards. Switching <code>CR3</code> invalidates the TLB (unless the kernel uses PCIDs), so the new task starts with a cold TLB and takes a storm of page walks.',
            'That is why schedulers have a <span class="term">timeslice</span>: switching every instruction would be correct and useless. Linux’s default slice is a few milliseconds; a hobby kernel usually picks 10–20 ms.',
            'The trade-off is latency versus throughput. A short slice makes the system feel responsive but wastes time switching; a long slice does more work per switch but makes interactive tasks wait.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              slab('slice', 'timeslice · 10 ms', [-4.6, 0.6, 0], [4, 0.8, 3], 'green'),
              box('a', 'task A', [-5.4, 1.8, 0], [1.6, 1, 1.6], 'green'),
              box('b', 'task B', [-3.2, 1.8, 0], [1.6, 1, 1.6], 'blue'),
              box('c', 'task C', [0, 1.8, 0], [1.6, 1, 1.6], 'violet'),
              box('tlb', 'cold TLB', [3.6, 0.9, 0], [2.6, 1.3, 2.6], 'pink'),
              box('walk', 'page walk', [3.6, 3.1, 0], [2.4, 1, 2.4], 'orange'),
            ],
            links: [link('a', 'b', 'switch'), link('b', 'c', 'switch'), link('c', 'tlb', 'flush'), link('tlb', 'walk', 'cost')],
            flows: [],
          },
          metrics: [
            { k: 'register save', v: '~50 cycles' },
            { k: 'CR3 switch', v: 'TLB flush' },
            { k: 'typical slice', v: '10–20 ms' },
          ],
          commands: [
            { cmd: 'grep -E "voluntary|nonvoluntary" /proc/self/status', out: 'voluntary_ctxt_switches:        12\nnonvoluntary_ctxt_switches:     3' },
          ],
        },
      ],
    },

    {
      id: 'scheduling',
      title: 'Scheduling',
      tags: ['policy'],
      summary: 'Round robin, priorities and the idea of a fair share — how the run queue becomes an order.',
      goals: [
        'Implement round-robin with a timeslice.',
        'Explain priority inversion and why it matters.',
        'Describe what a fair scheduler tries to approximate.',
      ],
      steps: [
        {
          title: 'Round robin',
          chapter: 'rr',
          body: [
            'The simplest scheduler is a FIFO queue with a timer. Each task gets the CPU until its slice expires, then goes to the back of the queue. Every task gets an equal share, and the maximum wait is <code>n × slice</code>.',
            'Round robin is fair and trivial, and it is what most hobby kernels ship with. It has two weaknesses: a task that blocks on I/O stops using its slice (which is fine), and a CPU-hungry task still delays interactive work by up to a full slice.',
            'Adding a per-task <code>slice_left</code> counter is enough to make it preemptive: the timer decrements it, and when it hits zero the task is requeued.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('q', 'run queue', [-5.4, 0.9, 0], [2.6, 1.3, 2.6], 'blue'),
              box('a', 'A', [-2.2, 0.9, 0], [1.2, 1, 1.2], 'green'),
              box('b', 'B', [-0.6, 0.9, 0], [1.2, 1, 1.2], 'orange'),
              box('c', 'C', [1.0, 0.9, 0], [1.2, 1, 1.2], 'violet'),
              box('cpu', 'CPU', [4.4, 0.9, 0], [2.2, 1.2, 2.2], 'pink'),
              cyl('timer', 'slice', [0, 3.2, 0], [1.6, 1.6, 1.6], 'sand'),
            ],
            links: [link('q', 'a', 'pop'), link('a', 'cpu', 'run'), link('timer', 'cpu', '0 → requeue'), link('cpu', 'q', 'push', { style: 'dashed' })],
            flows: [flow(['a', 'cpu', 'q'], 0.7, 'rr')],
          },
          code: [
            {
              file: 'sched.c',
              lang: 'c',
              text: `task_t *pick_next_task(void) {
    task_t *t = list_first(&run_queue);
    if (t && --t->slice_left == 0) {
        t->slice_left = TIMESLICE;
        list_move_to_tail(&run_queue, &t->node);
        t = list_first(&run_queue);
    }
    return t;
}

void timer_handler(void) {
    ticks++;
    if (current && --current->slice_left == 0) need_resched = 1;
}`,
            },
          ],
          internals: {
            title: 'Round-robin properties',
            rows: [
              ['fairness', 'equal share for equal-priority tasks'],
              ['max wait', '<code>(n-1) × slice</code>'],
              ['overhead', 'one switch per slice per task'],
              ['starvation', 'none'],
              ['weakness', 'interactive latency bounded by the slice'],
            ],
            note: 'Good enough to learn on. Not good enough to ship.',
          },
        },
        {
          title: 'Priorities and inversion',
          chapter: 'priority',
          body: [
            'Real systems have tasks that matter more: the audio thread, the mouse cursor, the network interrupt. A priority scheduler picks the highest-priority runnable task, and the timer only preempts within the same priority.',
            'The classic failure is <span class="term">priority inversion</span>: a low-priority task holds a lock that a high-priority task needs, and a medium-priority task keeps the CPU busy, so the high-priority task waits behind the low-priority one. The fix is <span class="term">priority inheritance</span>: the lock holder temporarily inherits the waiter’s priority.',
            'Linux solved this in the real-time scheduler with <code>PI futexes</code>. The lesson is general: any shared resource can invert priorities, and the fix is always to make the holder look as urgent as the waiter.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('hi', 'high · audio', [-5.2, 2.6, 0], [2.4, 1.2, 2.4], 'pink'),
              box('med', 'medium · worker', [-5.2, 0.9, 0], [2.4, 1.2, 2.4], 'sand'),
              box('lo', 'low · disk', [-1.6, 0.9, 0], [2.4, 1.2, 2.4], 'green'),
              box('lock', 'lock held', [1.8, 0.9, 0], [2, 1.2, 2], 'orange'),
              box('wait', 'blocked on lock', [1.8, 3.1, 0], [2.6, 1, 2.4], 'violet'),
            ],
            links: [link('lo', 'lock', 'holds'), link('hi', 'wait', 'needs'), link('med', 'lock', 'ignores', { style: 'dotted' })],
            flows: [],
          },
          callout: {
            kind: 'warn',
            text: 'Priority inversion is not a scheduling bug you can tune away. It is a <b>correctness</b> bug in the locking protocol.',
          },
          commands: [
            { cmd: 'chrt -f 50 sleep 1 && chrt -p $$', out: 'pid 1234’s current scheduling policy: SCHED_OTHER\npid 1234’s current scheduling priority: 0' },
          ],
        },
        {
          title: 'Fair shares',
          chapter: 'fairness',
          body: [
            'A <span class="term">fair</span> scheduler does not count slices; it tracks how much CPU each task has received and always runs the one that has received the least. The <span class="term">CFS</span> does this with a red-black tree keyed by <code>vruntime</code>, and the leftmost node is the next task.',
            'The result is that a task’s share is proportional to its weight, and no task waits longer than a bounded interval. Nice values are just weights: <code>nice -20</code> is 1.25× the default, <code>nice +19</code> is 1/50×.',
            'You do not need a tree to get the idea. A simple “virtual runtime” counter, incremented by the slice length divided by the weight, and a linear scan for the minimum, behaves almost the same for a handful of tasks.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 1, 0],
            entities: [
              slab('tree', 'vruntime tree', [-4.8, 0.9, 0], [3, 2.6, 3], 'violet'),
              box('n1', 'A · 12 ms', [-4.8, 2.2, 0], [1.4, 0.7, 1.4], 'green'),
              box('n2', 'B · 9 ms', [-4.8, 1.3, 0], [1.4, 0.7, 1.4], 'blue'),
              box('n3', 'C · 15 ms', [-4.8, 0.4, 0], [1.4, 0.7, 1.4], 'orange'),
              box('pick', 'leftmost = B', [0, 1.4, 0], [2.6, 1.2, 2.4], 'pink'),
              box('cpu', 'CPU', [4, 1.4, 0], [2, 1.1, 2], 'sand'),
            ],
            links: [link('tree', 'pick', 'leftmost'), link('pick', 'cpu', 'run')],
            flows: [flow(['pick', 'cpu'], 0.6, 'run')],
          },
          commands: [
            { cmd: 'nice -n 10 ./compile > /dev/null &', out: '[1] 4321' },
            { cmd: 'ps -o pid,ni,comm -C cc1', out: '    PID  NI COMMAND\n   4321  10 cc1' },
          ],
        },
      ],
    },

    {
      id: 'syscalls-fork',
      title: 'Syscalls, fork and exec',
      tags: ['syscall', 'process'],
      summary: 'The dispatch table, the user frame, and the three calls that make a Unix process.',
      goals: [
        'Build a syscall dispatcher with argument validation.',
        'Implement <code>fork</code> with copy-on-write.',
        'Explain why <code>exec</code> replaces the address space.',
      ],
      steps: [
        {
          title: 'Dispatch and validation',
          chapter: 'dispatch',
          body: [
            'The syscall entry point saves the user frame, reads the call number, and indexes a table of handlers. The handler returns a value in <code>rax</code>, and the stub restores the frame and executes <code>sysret</code>.',
            'Validation is not optional. Every pointer comes from user space, so the kernel must check that it is mapped, that the length does not run off the end of the mapping, and that the operation is permitted. The classic bug is a <code>read(fd, buf, -1)</code> that walks the entire address space.',
            'Linux copies small arguments with <code>copy_from_user</code>, which returns the number of bytes it could not copy instead of faulting. The kernel never dereferences a user pointer directly.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('user', 'user rax=1', [-5.6, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              slab('gate', 'syscall', [-2.4, 0.9, 0], [1.6, 1.8, 2.4], 'orange'),
              box('table', 'table[256]', [1, 0.9, 0], [2.2, 1.2, 2.2], 'violet'),
              box('copy', 'copy_from_user', [4.2, 0.9, 0], [2.6, 1.3, 2.6], 'blue'),
              box('handler', 'sys_write', [4.2, 3.1, 0], [2.4, 1, 2.4], 'pink'),
            ],
            links: [link('user', 'gate', 'syscall'), link('gate', 'table', 'rax'), link('table', 'copy', 'args'), link('copy', 'handler', 'safe')],
            flows: [flow(['user', 'gate', 'table', 'copy', 'handler'], 0.8, 'req')],
          },
          code: [
            {
              file: 'syscall.c',
              lang: 'c',
              text: `typedef long (*syscall_fn)(u64, u64, u64, u64, u64, u64);

static syscall_fn table[256];

void syscall_init(void) {
    table[0] = sys_read;
    table[1] = sys_write;
    table[2] = sys_open;
    table[3] = sys_close;
    table[57] = sys_fork;
    table[59] = sys_execve;
    table[60] = sys_exit;
    /* … */
}

long syscall_dispatch(u64 n, u64 a1, u64 a2, u64 a3, u64 a4, u64 a5, u64 a6) {
    if (n >= 256 || !table[n]) return -ENOSYS;
    return table[n](a1, a2, a3, a4, a5, a6);
}

long sys_write(u64 fd, u64 buf, u64 len, u64, u64, u64) {
    if (!user_range_ok(buf, len)) return -EFAULT;
    char *p = (char *)buf;
    for (u64 i = 0; i < len; i++) tty_putc((u8)p[i]);
    return (long)len;
}`,
            },
          ],
          internals: {
            title: 'Validation checklist for every syscall',
            rows: [
              ['range', 'is <code>buf..buf+len</code> inside a user mapping?'],
              ['alignment', 'does the type require alignment the user may not have?'],
              ['permission', 'does the caller’s credential allow this?'],
              ['resource', 'is there a free fd / frame / inode?'],
              ['error', 'return <code>-errno</code>, never a user pointer'],
            ],
            note: 'A syscall that trusts a pointer is a local privilege escalation.',
          },
        },
        {
          title: 'fork without copying',
          chapter: 'fork',
          body: [
            '<code>fork</code> creates a new task whose memory is a copy of the caller’s. Copying every page would be slow and wasteful, because most pages are never written. <span class="term">Copy-on-write</span> maps the pages read-only in both tasks and lets the first write fault; the handler then copies just that page.',
            'The implementation is a page-table clone with every entry marked read-only, plus a <code>refcount</code> per frame. The write fault handler checks the refcount, allocates a new frame, copies 4 KB, and maps it writable.',
            'The child returns 0 from <code>fork</code>; the parent returns the child’s pid. That single return value is how a program knows which one it is.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('parent', 'parent', [-5.4, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('child', 'child', [-5.4, 3.1, 0], [2.2, 1.2, 2.2], 'blue'),
              slab('pt', 'page tables', [-2, 0.9, 0], [2.2, 1.6, 2.2], 'violet'),
              slab('frame', 'shared frame · RO', [1.4, 0.9, 0], [2.6, 1.6, 2.6], 'sand'),
              box('fault', 'write fault', [4.6, 0.9, 0], [2.2, 1.2, 2.2], 'pink'),
              slab('copy', 'new frame · copy', [4.6, 3.1, 0], [2.4, 1.4, 2.4], 'orange'),
            ],
            links: [link('parent', 'pt', 'has'), link('child', 'pt', 'has'), link('pt', 'frame', 'maps RO'), link('frame', 'fault', 'write'), link('fault', 'copy', 'copy')],
            flows: [flow(['child', 'pt', 'frame', 'fault', 'copy'], 0.5, 'cow')],
          },
          code: [
            {
              file: 'fork.c',
              lang: 'c',
              text: `long sys_fork(u64 a1, u64 a2, u64 a3, u64 a4, u64 a5, u64 a6) {
    task_t *child = task_create(0);
    child->cr3 = clone_pagedir_cow(current->cr3);
    child->parent = current;
    child->state = READY;

    /* the child's frame is a copy of the parent's, with rax = 0 */
    frame_t *f = child_frame(child);
    copy_frame(f, current_frame(current));
    f->rax = 0;

    list_push(&run_queue, &child->node);
    return child->pid;          /* parent sees the pid */
}

/* called from the page-fault handler */
void cow_break(u64 addr) {
    frame_t *fr = frame_of(addr);
    if (fr->refcount <= 1) { make_writable(addr); return; }

    frame_t *n = frame_alloc();
    memcpy((void *)n, (void *)fr, PAGE_SIZE);
    fr->refcount--;
    n->refcount = 1;
    map_page(addr, n, WRITABLE);
}`,
            },
          ],
          callout: {
            kind: 'key',
            text: 'Copy-on-write is why <code>fork</code> is cheap and why <code>exec</code> can throw the copy away immediately. The kernel is betting you will not write much.',
          },
        },
        {
          title: 'exec replaces everything',
          chapter: 'exec',
          body: [
            '<code>execve</code> does not create a process; it replaces the calling process’s memory with a new program. The old address space is torn down, the new ELF is mapped, the stack is built with <code>argv</code> and <code>envp</code>, and execution starts at the ELF entry point.',
            'File descriptors survive <code>exec</code> unless they are marked <code>FD_CLOEXEC</code>. That is how a shell redirects output for a child: <code>dup2</code> the pipe onto fd 1, then <code>exec</code> the program, and the program writes into the pipe without knowing.',
            '<code>fork</code> + <code>exec</code> + <code>wait</code> is the Unix process model in three lines. Everything else — shells, pipelines, job control — is built from those three calls.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('old', 'old program', [-5.4, 0.9, 0], [2.4, 1.3, 2.4], 'sand'),
              box('exec', 'execve', [-2, 0.9, 0], [2, 1.2, 2], 'orange'),
              box('elf', 'new ELF', [1.4, 0.9, 0], [2.2, 1.2, 2.2], 'blue'),
              box('stack', 'argv + envp', [4.6, 0.9, 0], [2.4, 1.2, 2.4], 'violet'),
              box('fds', 'open fds survive', [0, 3.2, 0], [3.4, 1, 2], 'green'),
            ],
            links: [link('old', 'exec', 'call'), link('exec', 'elf', 'map'), link('elf', 'stack', 'build'), link('fds', 'elf', 'kept', { style: 'dashed' })],
            flows: [flow(['old', 'exec', 'elf', 'stack'], 0.5, 'exec')],
          },
          code: [
            {
              file: 'shell.c (the whole idea)',
              lang: 'c',
              text: `pid_t pid = fork();
if (pid == 0) {
    /* child */
    execve(argv[0], argv, environ);
    _exit(127);                 /* exec failed */
}

/* parent */
int status;
waitpid(pid, &status, 0);`,
            },
          ],
          commands: [
            { cmd: 'strace -f -e trace=clone,execve,wait4 ./shell', out: 'clone(child_stack=NULL, flags=CLONE_CHILD_CLEARTID|CLONE_CHILD_SETTID|SIGCHLD) = 4322\n[pid 4322] execve("/bin/ls", ["ls"], 0x7ffc…) = 0\n[pid 4322] +++ exited with 0 +++\nwait4(-1, [{WIFEXITED(s) && WEXITSTATUS(s) == 0}], 0, NULL) = 4322' },
          ],
        },
      ],
    },
  ],
};