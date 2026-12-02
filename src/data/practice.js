/* ==========================================================================
   PRACTICE — two tracks of hands-on labs.
   Each lab has: tasks (a checklist), files (real code), a terminal script
   (command → output, used by the in-page emulator) and a quiz.
   ========================================================================== */

const T = (cwd, prompt, commands, fallback) => ({ cwd, prompt, commands, fallback });

export const practice = {
  os: {
    id: 'os',
    label: 'OS Dev',
    blurb: 'Eight labs that take you from a 512-byte sector to a task switch and a kernel heap. Every command is real; the terminal on this page emulates the output so you can see what should happen before you run it on your own machine.',
    labs: [
      {
        id: 'lab-boot',
        num: 1,
        title: 'Boot sector',
        minutes: 25,
        blurb: 'Print one line from 512 bytes of 16-bit assembly, and prove the signature is what makes it boot.',
        goals: ['Assemble a raw binary with nasm.', 'Boot it with QEMU.', 'Find the 0xAA55 signature.'],
        tasks: [
          { text: 'Create boot.asm with the code below.' },
          { text: 'Assemble: nasm -f bin boot.asm -o boot.bin' },
          { text: 'Check the size is exactly 512 bytes.' },
          { text: 'Boot it and see the line on the emulated display.' },
          { text: 'Change the message, rebuild, boot again.' },
        ],
        files: [
          {
            file: 'boot.asm',
            lang: 'asm',
            text: `org 0x7C00
bits 16
start:
    cli
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7C00
    mov si, msg
    call print
hang:
    hlt
    jmp hang
print:
    mov ah, 0x0E
.next:
    lodsb
    test al, al
    jz .done
    int 0x10
    jmp .next
.done:
    ret
msg: db "hello from 512 bytes", 13, 10, 0
times 510 - ($ - $$) db 0
dw 0xAA55`,
          },
        ],
        terminal: T('~/os', '$', {
          'nasm -f bin boot.asm -o boot.bin': { out: '(no output — success)' },
          'ls -l boot.bin': { out: '-rw-rw-r-- 1 you you 512 Dec  2 09:14 boot.bin' },
          'qemu-system-x86_64 -drive format=raw,file=boot.bin': { out: 'hello from 512 bytes' },
          'xxd boot.bin | tail -1': { out: '000001f0: 0000 0000 0000 0000 0000 0000 55aa  ..............U.' },
          'make': { out: 'nasm -f bin boot.asm -o boot.bin\ncat boot.bin > os.img\nqemu-system-x86_64 -drive format=raw,file=os.img' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Why must the boot sector be exactly 512 bytes?',
          options: ['The CPU can only read 512 bytes at a time.', 'The BIOS loads one sector and checks the 0xAA55 signature.', 'RAM is measured in 512-byte pages.'],
          answer: 1,
          why: 'The BIOS reads sector 0 into 0x7C00 and requires the last two bytes to be 0x55 0xAA. No signature, no boot.',
        },
      },
      {
        id: 'lab-protected',
        num: 2,
        title: 'Protected mode',
        minutes: 40,
        blurb: 'Load a GDT, set CR0.PE, far-jump into 32-bit code, and print without the BIOS.',
        goals: ['Build a three-entry GDT.', 'Know why the far jump is mandatory.', 'Write to 0xB8000 directly.'],
        tasks: [
          { text: 'Add the GDT and lgdt to your boot sector.' },
          { text: 'Set CR0.PE and far-jump to 0x08:protected_mode.' },
          { text: 'Reload the data segments with 0x10.' },
          { text: 'Print by writing words into 0xB8000.' },
          { text: 'Boot it — no BIOS teletype this time.' },
        ],
        files: [
          {
            file: 'boot.asm',
            lang: 'asm',
            text: `org 0x7C00
bits 16
start:
    cli
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7C00
    lgdt [gdt_descriptor]
    mov eax, cr0
    or  eax, 1
    mov cr0, eax
    jmp 0x08:protected_mode

bits 32
protected_mode:
    mov ax, 0x10
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
    mov ss, ax
    mov esp, 0x90000
    mov edi, 0xB8000
    mov esi, msg
    mov ah, 0x0F
.print:
    lodsb
    test al, al
    jz .done
    stosw
    jmp .print
.done:
    hlt
    jmp .done

msg: db "32-bit, no BIOS", 0

gdt_start:
    dq 0
    dq 0x00CF9A000000FFFF
    dq 0x00CF92000000FFFF
gdt_end:
gdt_descriptor:
    dw gdt_end - gdt_start - 1
    dd gdt_start

times 510 - ($ - $$) db 0
dw 0xAA55`,
          },
        ],
        terminal: T('~/os', '$', {
          'nasm -f bin boot.asm -o boot.bin': { out: '(no output — success)' },
          'qemu-system-x86_64 -drive format=raw,file=boot.bin': { out: '32-bit, no BIOS' },
          'objdump -D -b binary -m i8086 boot.bin | head -12': { out: '   0:   fa                      cli\n   1:   31 c0                   xor    %ax,%ax\n   3:   8e d8                   mov    %ax,%ds\n   5:   8e c0                   mov    %ax,%es' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'What happens if you set CR0.PE and then fall through without a far jump?',
          options: ['Nothing, the CPU reloads CS automatically.', 'The CPU keeps the stale CS cache and usually triple-faults.', 'The CPU resets to real mode.'],
          answer: 1,
          why: 'Only a far jump, far call or interrupt reloads CS from the GDT. Without it the descriptor cache is stale.',
        },
      },
      {
        id: 'lab-long',
        num: 3,
        title: 'Long mode',
        minutes: 50,
        blurb: 'Three page tables, four control bits, and a 64-bit kernel that prints over COM1.',
        goals: ['Write PML4/PDPT/PD identity maps.', 'Enable PAE, LME and paging in order.', 'Print from 64-bit C over serial.'],
        tasks: [
          { text: 'Clear 4 KB at 0x1000 for the PML4.' },
          { text: 'Link PML4[0] → 0x2000, PDPT[0] → 0x3000, PD[0] = 0x83.' },
          { text: 'Load CR3, set EFER.LME, set CR4.PAE, set CR0.PG|PE.' },
          { text: 'Far-jump to a 64-bit code selector.' },
          { text: 'Call kmain and print over COM1.' },
        ],
        files: [
          {
            file: 'boot.asm',
            lang: 'asm',
            text: `bits 32
    mov edi, 0x1000
    xor eax, eax
    mov ecx, 1024
    rep stosd
    mov dword [0x1000], 0x2003
    mov dword [0x2000], 0x3003
    mov dword [0x3000], 0x00000083
    mov eax, 0x1000
    mov cr3, eax
    mov ecx, 0xC0000080
    rdmsr
    or  eax, 0x100
    wrmsr
    mov eax, cr4
    or  eax, 1 << 5
    mov cr4, eax
    mov eax, cr0
    or  eax, 0x80000001
    mov cr0, eax
    jmp 0x08:long_mode

bits 64
long_mode:
    mov ax, 0x10
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov rsp, 0x90000
    cld
    call kmain
.hang:
    hlt
    jmp .hang`,
          },
          {
            file: 'kernel.c',
            lang: 'c',
            text: `static inline void outb(unsigned short p, unsigned char v) {
    __asm__ volatile ("outb %0, %1" :: "a"(v), "Nd"(p));
}
static void serial_putc(char c) {
    while (!(inb(0x3F8 + 5) & 0x20)) { }
    outb(0x3F8, (unsigned char)c);
}
void kmain(void) {
    const char *m = "[kernel] long mode alive\\n";
    while (*m) serial_putc(*m++);
    for (;;) __asm__ volatile ("hlt");
}`,
          },
        ],
        terminal: T('~/os', '$', {
          'make run': { out: '[kernel] long mode alive' },
          'qemu-system-x86_64 -kernel kernel.elf -serial stdio -display none': { out: '[kernel] long mode alive' },
          'readelf -h kernel.elf | grep Entry': { out: '  Entry point address: 0x101000' },
          'objdump -d kernel.elf | grep -A2 "<kmain>:"': { out: '0000000000101020 <kmain>:\n 101020: 55                    push   %rbp' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Why does long mode need page tables before it can start?',
          options: ['The CPU requires paging to be active in 64-bit mode.', 'Page tables hold the 64-bit GDT.', 'The bootloader cannot load 64-bit code without them.'],
          answer: 0,
          why: 'In long mode paging is always enabled. The identity map lets the enabling code keep running at the same addresses.',
        },
      },
      {
        id: 'lab-idt',
        num: 4,
        title: 'IDT and the timer',
        minutes: 45,
        blurb: 'Remap the PIC, build 256 gates, and get 100 interrupts a second.',
        goals: ['Remap the PIC to 32–47.', 'Build a 256-entry IDT.', 'Count ticks and print them.'],
        tasks: [
          { text: 'Remap the PIC with ICW1–ICW4.' },
          { text: 'Fill the IDT with a default stub.' },
          { text: 'Install the timer at vector 32.' },
          { text: 'Program the PIT for 100 Hz.' },
          { text: 'Print the tick count every 100 ticks.' },
        ],
        files: [
          {
            file: 'idt.c',
            lang: 'c',
            text: `typedef struct {
    u16 off_low;
    u16 sel;
    u8  ist;
    u8  flags;
    u16 off_mid;
    u32 off_high;
    u32 zero;
} idt_entry_t;

typedef struct { u16 limit; u64 base; } __attribute__((packed)) idt_ptr_t;

static idt_entry_t idt[256];
static idt_ptr_t   idtr;

static void set_gate(int n, u64 handler, u8 flags) {
    idt[n].off_low  = handler & 0xFFFF;
    idt[n].off_mid  = (handler >> 16) & 0xFFFF;
    idt[n].off_high = (handler >> 32) & 0xFFFFFFFF;
    idt[n].sel      = 0x08;
    idt[n].ist      = 0;
    idt[n].flags    = flags;          /* 0x8E = present, ring 0, 64-bit */
}

void idt_init(void) {
    idtr.limit = sizeof(idt) - 1;
    idtr.base  = (u64)&idt;
    for (int i = 0; i < 256; i++) set_gate(i, (u64)isr_default, 0x8E);
    set_gate(32, (u64)timer_isr, 0x8E);
    __asm__ volatile ("lidt %0" :: "m"(idtr));
}`,
          },
        ],
        terminal: T('~/os', '$', {
          'make run': { out: '[kernel] ticks=100\n[kernel] ticks=200\n[kernel] ticks=300' },
          'qemu-system-x86_64 -drive format=raw,file=os.img -d int -D qemu.log': { out: '0: v=20 e=0000 i=0 cpl=0 IP=0008:0000000000101042' },
          'grep -c "v=20" qemu.log': { out: '100' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'What does the IDT flags byte 0x8E mean?',
          options: ['Present, ring 3, 32-bit gate.', 'Present, ring 0, 64-bit interrupt gate.', 'Not present, task gate.'],
          answer: 1,
          why: '0x8E = present (0x80) + type 0xE (64-bit interrupt gate) + dpl 0.',
        },
      },
      {
        id: 'lab-paging',
        num: 5,
        title: 'Paging and the heap',
        minutes: 50,
        blurb: 'Map a user page, fault on first touch, and allocate a 32-byte object from a slab.',
        goals: ['Build a per-process PML4.', 'Handle a page fault by mapping a frame.', 'Carve a page into fixed-size slots.'],
        tasks: [
          { text: 'Allocate a PML4 for the new task.' },
          { text: 'Map the user stack with a page table.' },
          { text: 'Install the page-fault handler at vector 14.' },
          { text: 'Read CR2 to find the faulting address.' },
          { text: 'Allocate a frame, map it, and return.' },
        ],
        files: [
          {
            file: 'paging.c',
            lang: 'c',
            text: `void page_fault_handler(frame_t *f) {
    u64 addr = read_cr2();
    u32 err  = f->err;

    if (!(err & 1)) {                 /* not present */
        u32 frame = frame_alloc();
        if (frame == 0xFFFFFFFFu) panic("OOM in fault");
        map_page(current->cr3, addr & ~0xFFFULL, frame,
                 PAGE_USER | PAGE_WRITE);
        return;
    }
    if (err & 2) {                    /* write to read-only: COW */
        cow_break(addr);
        return;
    }
    kprintf("segfault at %p\\n", (void *)addr);
    task_exit(SIGSEGV);
}`,
          },
        ],
        terminal: T('~/os', '$', {
          'make run': { out: '[kernel] fault at 0x7fffffffe000 -> frame 0x1a000\n[kernel] heap: 32-byte object at 0xffff800000100000' },
          'cat /proc/self/stat | cut -d" " -f10,12': { out: '41 0' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Which register holds the faulting address on x86-64?',
          options: ['CR0', 'CR2', 'CR3'],
          answer: 1,
          why: 'CR2 is the page-fault linear address. CR3 is the page-table root, CR0 holds the PE/PG bits.',
        },
      },
      {
        id: 'lab-switch',
        num: 6,
        title: 'Task switch',
        minutes: 60,
        blurb: 'Two tasks, one CPU, and a switch that actually returns to the right place.',
        goals: ['Write switch_to in assembly.', 'Build a fake stack for the first task.', 'See the switch in gdb.'],
        tasks: [
          { text: 'Implement switch_to with six pushes.' },
          { text: 'Build the initial frame for task_create.' },
          { text: 'Write CR3 before calling switch_to.' },
          { text: 'Add a trampoline that exits the task.' },
          { text: 'Watch both tasks print alternately.' },
        ],
        files: [
          {
            file: 'switch.S',
            lang: 'asm',
            text: `global switch_to
switch_to:
    push rbp
    push rbx
    push r12
    push r13
    push r14
    push r15
    mov [rdi], rsp
    mov rsp, rsi
    pop r15
    pop r14
    pop r13
    pop r12
    pop rbx
    pop rbp
    ret`,
          },
        ],
        terminal: T('~/os', '$', {
          'make run': { out: '[A] tick 100\n[B] tick 100\n[A] tick 200\n[B] tick 200' },
          'gdb -q kernel.elf -ex "target remote :1234" -ex "break switch_to" -ex continue': { out: 'Breakpoint 1, switch_to () at switch.S:9\n9       mov  [rdi], rsp' },
          'gdb -q kernel.elf -ex "target remote :1234" -ex "info registers rsp"': { out: 'rsp            0x8fff0   0x8fff0' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Why must CR3 be written before switch_to returns?',
          options: ['The new task would run one instruction on the old page tables.', 'CR3 can only be written in ring 3.', 'The TLB is flushed by the ret instruction.'],
          answer: 0,
          why: 'The first instruction of the new task executes after the ret. If CR3 is still the old one, that instruction may fault on the new stack.',
        },
      },
      {
        id: 'lab-kmalloc',
        num: 7,
        title: 'Kernel heap: kmalloc',
        minutes: 35,
        blurb: 'Replace a bump allocator with a free list and watch fragmentation happen.',
        goals: ['Implement a first-fit free list.', 'Split and coalesce blocks.', 'Read a slab allocator’s size classes.'],
        tasks: [
          { text: 'Add a heap struct with a free-list head.' },
          { text: 'Implement kmalloc(size) with first fit.' },
          { text: 'Split a block when the remainder is large enough.' },
          { text: 'Implement kfree(ptr) and coalesce neighbours.' },
          { text: 'Boot and allocate 100 blocks, then free every other one.' },
        ],
        files: [
          {
            file: 'kmalloc.c',
            lang: 'c',
            text: `typedef struct block {
    size_t size;
    int free;
    struct block *next;
} block;

static block *heap;

void kheap_init(void *start, size_t size) {
    heap = (block *)start;
    heap->size = size - sizeof(block);
    heap->free = 1;
    heap->next = 0;
}

void *kmalloc(size_t size) {
    size = (size + 7) & ~7UL;
    for (block *b = heap; b; b = b->next) {
        if (b->free && b->size >= size) {
            if (b->size >= size + sizeof(block) + 8) {
                block *rest = (block *)((char *)b + sizeof(block) + size);
                rest->size = b->size - size - sizeof(block);
                rest->free = 1;
                rest->next = b->next;
                b->size = size;
                b->next = rest;
            }
            b->free = 0;
            return (char *)b + sizeof(block);
        }
    }
    return 0;
}`, 
          },
          {
            file: 'kfree.c',
            lang: 'c',
            text: `void kfree(void *ptr) {
    if (!ptr) return;
    block *b = (block *)((char *)ptr - sizeof(block));
    b->free = 1;

    for (block *p = heap; p; p = p->next) {
        if (p->free && p->next && p->next->free) {
            p->size += sizeof(block) + p->next->size;
            p->next = p->next->next;
        }
    }
}`,
          },
        ],
        terminal: T('~/os', '$', {
          'make run': { out: '[heap] 100 blocks allocated\n[heap] 50 freed, 50 live\n[heap] coalesced 49 times' },
          'qemu-system-x86_64 -kernel kernel.elf -serial stdio': { out: '[heap] free list walk: 51 blocks' },
          'gdb -q kernel.elf -ex "target remote :1234" -ex "p heap->size"': { out: '$1 = 4096' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Why coalesce only with the next block, not the previous one?',
          options: ['The free list is ordered by address, so the previous block is visited first.', 'The previous block is always allocated.', 'Coalescing backwards requires a pointer that the block header does not store.'],
          answer: 2,
          why: 'A boundary-tag allocator stores the previous block’s size in the header; this simple free list does not, so it can only merge forward.',
        },
      },
      {
        id: 'lab-syscall',
        num: 8,
        title: 'Add a system call',
        minutes: 40,
        blurb: 'Go from a userspace call to a kernel handler and back, with the register state intact.',
        goals: ['Add a syscall number and table entry.', 'Save and restore callee-saved registers.', 'Return a value in rax.'],
        tasks: [
          { text: 'Pick a free syscall number, e.g. 64.' },
          { text: 'Add the handler to the syscall table.' },
          { text: 'Write the assembly stub that sets rax and executes syscall.' },
          { text: 'Return a constant and print it from userspace.' },
          { text: 'Break on the handler and inspect the user RIP.' },
        ],
        files: [
          {
            file: 'syscall.c',
            lang: 'c',
            text: `static u64 sys_hello(void) {
    kputs("[syscall] hello from ring 0\\n");
    return 42;
}

syscall_fn table[256] = {
    /* ... */
    [64] = sys_hello,
};

void syscall_handler(void) {
    u64 n = read_reg(REG_RAX);
    if (table[n]) {
        u64 ret = table[n]();
        write_reg(REG_RAX, ret);
    }
}`, 
          },
          {
            file: 'hello.c',
            lang: 'c',
            text: `long hello(void) {
    long ret;
    __asm__ volatile (
        "mov $64, %%rax\\n"
        "syscall\\n"
        : "=a"(ret)
        :
        : "rcx", "r11", "memory"
    );
    return ret;
}

void _start(void) {
    char buf[8];
    int n = 0;
    long v = hello();
    do { buf[n++] = '0' + v % 10; v /= 10; } while (v);
    while (n) write(1, &buf[--n], 1);
    exit(0);
}`,
          },
        ],
        terminal: T('~/os', '$', {
          'make run': { out: '[syscall] hello from ring 0\n42' },
          'objdump -d kernel.elf | grep -A4 "<syscall_handler>"': { out: '0000000000101200 <syscall_handler>:\n 101200: 48 8b 04 25 00 10 00 00 mov 0x101000,%rax' },
          'gdb -q kernel.elf -ex "target remote :1234" -ex "break sys_hello" -ex continue': { out: 'Breakpoint 1, sys_hello () at syscall.c:1\n1       kputs("[syscall] hello");' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Which register holds the syscall number on x86-64?',
          options: ['rdi', 'rax', 'rsi'],
          answer: 1,
          why: 'rax carries the syscall number; rdi, rsi, rdx, r10, r8 and r9 carry the arguments.',
        },
      },
    ],
  },

  linux: {
    id: 'linux',
    label: 'Linux',
    blurb: 'Eight labs on the userland side: permissions, processes, pipes, tracing, cgroups and overlayfs. The same terminal emulator, a different set of commands.',
    labs: [
      {
        id: 'lab-nav',
        num: 1,
        title: 'Navigate and inspect',
        minutes: 20,
        blurb: 'Find out what a file is before you change it: type, size, inode, links, owner.',
        goals: ['Use pwd, ls, cd, file, stat.', 'Read an inode number.', 'Explain hard links vs symlinks.'],
        tasks: [
          { text: 'Print the working directory.' },
          { text: 'List /etc with long format.' },
          { text: 'Stat /etc/passwd and note the inode.' },
          { text: 'Create a hard link and compare inodes.' },
          { text: 'Create a symlink and compare again.' },
        ],
        files: [
          {
            file: 'notes.md',
            lang: 'text',
            text: `# What to look for

- field 1 of stat: file type + permissions
- field 2: link count
- field 3: inode number
- hard link  -> same inode, same data
- symlink    -> different inode, stores a path`,
          },
        ],
        terminal: T('~', '$', {
          pwd: { out: '/home/you' },
          'ls -l /etc | head -4': { out: 'total 1234\ndrwxr-xr-x  3 root root  4096 Dec  1 09:14 .\ndrwxr-xr-x 18 root root  4096 Dec  1 09:14 ..\n-rw-r--r--  1 root root  2847 Dec  1 09:14 passwd' },
          'stat -c "%i %h %s %n" /etc/passwd': { out: '1234567 1 2847 /etc/passwd' },
          'file /bin/ls': { out: '/bin/ls: ELF 64-bit LSB pie executable, x86-64, dynamically linked' },
          'ln /etc/passwd /tmp/p && stat -c "%i" /tmp/p': { out: '1234567' },
          'ln -s /etc/passwd /tmp/s && stat -c "%i" /tmp/s': { out: '7654321' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Two names for one file with the same inode are…',
          options: ['a symlink', 'a hard link', 'a mount point'],
          answer: 1,
          why: 'A hard link is another directory entry for the same inode. A symlink is a separate file containing a path.',
        },
      },
      {
        id: 'lab-perms',
        num: 2,
        title: 'Permissions',
        minutes: 25,
        blurb: 'Decode a mode, change it, and watch the kernel refuse you.',
        goals: ['Read 755 and 644.', 'Use chmod with octal and symbolic modes.', 'Explain the setuid bit.'],
        tasks: [
          { text: 'Create a file and note its mode.' },
          { text: 'Make it executable for the owner only.' },
          { text: 'Try to write to a root-owned file.' },
          { text: 'Find a setuid binary and explain why it exists.' },
        ],
        files: [
          {
            file: 'modes.txt',
            lang: 'text',
            text: `chmod 644 file   # rw-r--r--
chmod 755 file   # rwxr-xr-x
chmod u+x file   # add execute for the owner
chmod g-w file   # remove write for the group
chmod 4755 file  # setuid + rwxr-xr-x`,
          },
        ],
        terminal: T('~', '$', {
          'touch a && stat -c "%A %a" a': { out: '-rw-r--r-- 644' },
          'chmod 755 a && stat -c "%A %a" a': { out: '-rwxr-xr-x 755' },
          'echo hi > /etc/passwd': { out: 'bash: /etc/passwd: Permission denied' },
          'ls -l /usr/bin/passwd': { out: '-rwsr-xr-x 1 root root 68208 Dec  1 09:14 /usr/bin/passwd' },
          id: { out: 'uid=1000(you) gid=1000(you) groups=1000(you),4(adm),27(sudo)' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'What does the s in -rwsr-xr-x mean?',
          options: ['The file is a socket.', 'setuid: run with the owner’s effective uid.', 'The file is swapped out.'],
          answer: 1,
          why: 'setuid makes the effective uid the file owner’s (usually root) for the duration of the program.',
        },
      },
      {
        id: 'lab-procs',
        num: 3,
        title: 'Processes and signals',
        minutes: 30,
        blurb: 'Start something, stop it, move it to the background, and kill it politely.',
        goals: ['Read ps output.', 'Use kill -TERM and kill -STOP.', 'Explain what a zombie is.'],
        tasks: [
          { text: 'Start sleep 300 in the background.' },
          { text: 'List jobs and note the pgid.' },
          { text: 'Stop it with SIGTSTP, then resume with SIGCONT.' },
          { text: 'Kill it with SIGTERM and check the exit status.' },
        ],
        files: [
          {
            file: 'signals.sh',
            lang: 'bash',
            text: `#!/bin/bash
sleep 300 &
pid=$!
echo "pid=$pid"
kill -STOP "$pid"     # pause
kill -CONT "$pid"     # resume
kill -TERM "$pid"     # ask it to exit
wait "$pid"; echo "status=$?"`,
          },
        ],
        terminal: T('~', '$', {
          'sleep 300 &': { out: '[1] 4321' },
          'jobs -l': { out: '[1]+ 4321 Running                 sleep 300 &' },
          'ps -o pid,pgid,stat,comm -p 4321': { out: '    PID  PGID STAT COMMAND\n   4321   4321 S    sleep' },
          'kill -STOP 4321': { out: '(no output)' },
          'ps -o stat -p 4321': { out: 'STAT\nT' },
          'kill -CONT 4321': { out: '(no output)' },
          'kill -TERM 4321': { out: '(no output)' },
          'wait 4321; echo $?': { out: '143' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'A zombie is a process that…',
          options: ['is stopped and cannot be killed.', 'has exited but has not been reaped by its parent.', 'is using more than 90% CPU.'],
          answer: 1,
          why: 'The exit status stays in the process table until the parent calls wait. init reaps orphans.',
        },
      },
      {
        id: 'lab-pipes',
        num: 4,
        title: 'Pipes and redirection',
        minutes: 30,
        blurb: 'Connect two programs without either knowing the other exists.',
        goals: ['Build a pipeline.', 'Redirect stdout, stderr and stdin.', 'Use tee to keep a copy.'],
        tasks: [
          { text: 'Count the running bash processes.' },
          { text: 'Send the output to a file and to the screen.' },
          { text: 'Redirect stderr separately.' },
          { text: 'Explain what happens if the reader exits early.' },
        ],
        files: [
          {
            file: 'pipeline.sh',
            lang: 'bash',
            text: `#!/bin/bash
ps aux | grep -c bash          # count
ps aux | grep bash | tee out.txt
ls /nope 2> err.txt            # stderr only
cat < out.txt                  # stdin from a file`,
          },
        ],
        terminal: T('~', '$', {
          'ps aux | grep -c bash': { out: '3' },
          'ps aux | grep bash | tee out.txt': { out: 'you  1234  0.0  0.1  12345  3456 pts/0  Ss  09:14  0:00 bash\nyou  5678  0.0  0.0  12345  3456 pts/0  S+   09:15  0:00 grep bash' },
          'ls /nope 2> err.txt': { out: '(nothing on screen)' },
          'cat err.txt': { out: 'ls: cannot access "/nope": No such file or directory' },
          'cat < out.txt | wc -l': { out: '2' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Why does a reader see EOF when the writer closes?',
          options: ['The pipe sends a zero byte.', 'All write descriptors are closed, so the buffer is marked finished.', 'The kernel sends SIGPIPE.'],
          answer: 1,
          why: 'EOF is a property of the pipe: no writers remain. If a stray write end is open, the reader blocks forever.',
        },
      },
      {
        id: 'lab-strace',
        num: 5,
        title: 'Trace a program',
        minutes: 25,
        blurb: 'See the syscalls a program actually makes — the kernel’s side of the conversation.',
        goals: ['Run strace on a command.', 'Recognise openat, read, write, mmap.', 'Explain why the first run is slower.'],
        tasks: [
          { text: 'Trace a simple command.' },
          { text: 'Count the openat calls.' },
          { text: 'Trace only write calls.' },
          { text: 'Explain the difference between a cache hit and a miss.' },
        ],
        files: [
          {
            file: 'trace.txt',
            lang: 'text',
            text: `openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3
read(3, "\\177ELF"..., 832) = 832
mmap(NULL, 8192, PROT_READ|PROT_WRITE, MAP_PRIVATE|MAP_ANONYMOUS, -1, 0) = 0x7f...
write(1, "hello\\n", 6) = 6
close(3) = 0`,
          },
        ],
        terminal: T('~', '$', {
          'strace -e trace=openat,write echo hi': { out: 'openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3\nwrite(1, "hi\\n", 3) = 3\n+++ exited with 0 +++' },
          'strace -c ls /': { out: 'strace: Process 4321 attached\n% time     seconds  usecs/call     calls syscall\n------ ----------- ----------- --------- -------\n  0.00    0.000000           0         1 execve\n  0.00    0.000000           0         3 openat\n------ ----------- ----------- --------- -------\n100.00    0.000000                     4 total' },
          'ltrace ./a.out': { out: 'printf("hello\\n") = 6\n+++ exited (status 0) +++' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Which syscall opens a file in modern Linux?',
          options: ['open', 'openat', 'creat'],
          answer: 1,
          why: 'openat is the modern entry point; open and creat are wrappers. strace shows what the program really calls.',
        },
      },
      {
        id: 'lab-static',
        num: 6,
        title: 'A static userland',
        minutes: 40,
        blurb: 'Build a program with no runtime dependencies, then run it in an empty root.',
        goals: ['Compile with -static.', 'Prove there are no shared libraries.', 'Chroot into a directory and run it.'],
        tasks: [
          { text: 'Write hello.c.' },
          { text: 'Compile with gcc -static.' },
          { text: 'Check with ldd that it is not dynamic.' },
          { text: 'Copy it into a directory and chroot.' },
        ],
        files: [
          {
            file: 'hello.c',
            lang: 'c',
            text: `#include <stdio.h>
int main(void) {
    puts("hello from a static userland");
    return 0;
}`,
          },
          {
            file: 'build.sh',
            lang: 'bash',
            text: `#!/bin/bash
set -e
gcc -static -O2 -o hello hello.c
mkdir -p root
cp hello root/
sudo chroot root /hello`,
          },
        ],
        terminal: T('~', '$', {
          'gcc -static -O2 -o hello hello.c': { out: '(no output — success)' },
          'ldd ./hello': { out: 'not a dynamic executable' },
          'file ./hello': { out: 'hello: ELF 64-bit LSB executable, x86-64, statically linked, not stripped' },
          'ls -lh hello': { out: '-rwxrwxr-x 1 you you 682K Dec  2 09:14 hello' },
          'sudo chroot root /hello': { out: 'hello from a static userland' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Why does a static binary work inside an empty chroot?',
          options: ['It carries its own libc and loader.', 'The kernel provides libc.', 'chroot copies /lib automatically.'],
          answer: 0,
          why: 'A static binary has no PT_INTERP and no DT_NEEDED, so it needs nothing from the filesystem except itself.',
        },
      },
      {
        id: 'lab-cgroups',
        num: 7,
        title: 'Limit a process with cgroups v2',
        minutes: 30,
        blurb: 'Create a cgroup, set memory.max, and watch the kernel reclaim instead of the process crashing.',
        goals: ['Create a cgroup under /sys/fs/cgroup.', 'Set memory.max and memory.peak.', 'Explain who enforces the limit.'],
        tasks: [
          { text: 'Create /sys/fs/cgroup/demo.' },
          { text: 'Enable the memory controller in the parent cgroup.subtree_control.' },
          { text: 'Write 200M to memory.max.' },
          { text: 'Run the allocator in the cgroup and watch memory.peak.' },
          { text: 'Remove the cgroup and confirm the limit is gone.' },
        ],
        files: [
          {
            file: 'limit.sh',
            lang: 'bash',
            text: `#!/bin/bash
set -e
CG=/sys/fs/cgroup/demo
mkdir -p $CG
echo +memory > /sys/fs/cgroup/cgroup.subtree_control
echo 200000000 > $CG/memory.max
./alloc &
PID=$!
echo $PID > $CG/cgroup.procs
wait $PID || true
cat $CG/memory.peak
rmdir $CG`,
          },
          {
            file: 'alloc.c',
            lang: 'c',
            text: `#include <stdlib.h>
#include <string.h>

int main(void) {
    size_t n = 256 * 1024 * 1024;
    char *p = malloc(n);
    if (!p) return 1;
    memset(p, 1, n);
    return 0;
}`,
          },
        ],
        terminal: T('~/lab', '$', {
          'sudo ./limit.sh': { out: '200000000' },
          'cat /sys/fs/cgroup/demo/memory.events': { out: 'low 0\nhigh 0\nmax 3\noom 0\noom_kill 0' },
          'systemd-cgls /sys/fs/cgroup/demo': { out: 'Control group /demo:\n└─1234 ./alloc' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'Who enforces memory.max?',
          options: ['The alloc() call in libc.', 'The kernel memory cgroup controller.', 'The shell that started the process.'],
          answer: 1,
          why: 'The cgroup limits are checked in the kernel allocation path; libc and the shell only set them up.',
        },
      },
      {
        id: 'lab-overlay',
        num: 8,
        title: 'Build an overlay filesystem',
        minutes: 25,
        blurb: 'Two lower layers, one writable upper layer, and a merged view — the anatomy of a container image.',
        goals: ['Create lower and upper directories.', 'Mount overlayfs with lowerdir/upperdir/workdir.', 'Explain copy-up and whiteouts.'],
        tasks: [
          { text: 'Create lower/upper/work/merged directories.' },
          { text: 'Put a file in lower and read it through merged.' },
          { text: 'Modify the file and find it in upper.' },
          { text: 'Delete it and look for the whiteout in upper.' },
          { text: 'Unmount and inspect the layers.' },
        ],
        files: [
          {
            file: 'overlay.sh',
            lang: 'bash',
            text: `#!/bin/bash
set -e
mkdir -p lower upper work merged
echo v1 > lower/hello.txt
sudo mount -t overlay overlay \
  -o lowerdir=lower,upperdir=upper,workdir=work \
  merged
echo v2 > merged/hello.txt
cat merged/hello.txt
rm merged/hello.txt
ls -a upper
cat upper/hello.txt 2>/dev/null || true
sudo umount merged`,
          },
        ],
        terminal: T('~/lab', '$', {
          'sudo ./overlay.sh': { out: 'v2\n.  ..  whiteout  hello.txt' },
          'find upper -type c -printf "%f\\n"': { out: 'hello.txt' },
          'mount | grep overlay': { out: 'overlay on /home/you/lab/merged type overlay (rw,lowerdir=lower,upperdir=upper,workdir=work)' },
        }, 'bash: command not found — try one of the chips below'),
        quiz: {
          q: 'What does overlayfs write when you delete a lower-layer file?',
          options: ['A zero-byte file.', 'A character device (whiteout) in the upper layer.', 'Nothing; the lower file is removed.'],
          answer: 1,
          why: 'The lower layer is read-only. A whiteout in the upper layer hides the lower file from the merged view.',
        },
      },
    ],
  },
};