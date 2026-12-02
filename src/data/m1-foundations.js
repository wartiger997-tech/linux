import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 01 — FOUNDATIONS
   What an operating system is, how a machine boots, what a privilege ring
   is, and why memory needs an address space of its own.
   ========================================================================== */

export const m1 = {
  id: 'foundations',
  num: 1,
  title: 'Foundations',
  tone: 'green',
  color: '#7fc278',
  blurb: 'The four ideas every other idea depends on: the kernel/user split, the boot chain, privilege rings and virtual memory.',
  lessons: [
    {
      id: 'what-is-an-os',
      title: 'What an Operating System Is',
      tags: ['concept', 'mental model'],
      summary: 'A program that owns the hardware and lends it out — and the boundary that makes that possible.',
      goals: [
        'Name the three things an OS arbitrates: CPU time, memory and devices.',
        'Explain why user programs cannot touch hardware directly.',
        'Draw the syscall boundary from memory.',
      ],
      steps: [
        {
          title: 'One machine, many programs',
          chapter: 'orientation',
          body: [
            'A computer is a <b>single</b> CPU, a <b>single</b> bank of RAM and a handful of devices. But you run a browser, a terminal, a music player and a compiler at the same time, and none of them is aware of the others. Something has to hand out the scarce resources and stop one program from eating another’s memory. That something is the <span class="term">kernel</span>.',
            'The kernel is not a program you start; it is the program that is <em>already running</em> when the others start. Your editor does not “call the OS” in the way it calls a library function — it executes a <span class="term">system call</span>, a special CPU instruction that enters the kernel, asks for something, and returns. Everything a program can do beyond arithmetic — open a file, allocate memory, send a packet — is a request the kernel chooses to grant.',
            'That is the whole design in one sentence: <b>user programs are guests, the kernel is the host, and the syscall instruction is the only door.</b>',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              box('cpu', 'CPU', [0, 0.2, 0], [2.6, 1.1, 2.6], 'orange', { tags: ['time'] }),
              box('ram', 'RAM', [-4.4, 0.2, 1.6], [2.6, 1.1, 1.8], 'blue', { tags: ['memory'] }),
              cyl('disk', 'DISK', [4.4, 0.2, 1.6], [1.5, 1.1, 1.5], 'violet', { tags: ['storage'] }),
              box('app1', 'editor', [-4.2, 3.4, -1.6], [1.9, 0.8, 1.9], 'green'),
              box('app2', 'browser', [0, 3.4, -2.4], [1.9, 0.8, 1.9], 'green'),
              box('app3', 'shell', [4.2, 3.4, -1.6], [1.9, 0.8, 1.9], 'green'),
              slab('kernel', 'kernel', [0, 1.9, 0], [11.6, 0.34, 6.4], 'sand', { tags: ['ring 0'] }),
            ],
            links: [
              link('app1', 'kernel', 'syscall', { style: 'dashed' }),
              link('app2', 'kernel', 'syscall', { style: 'dashed' }),
              link('app3', 'kernel', 'syscall', { style: 'dashed' }),
              link('kernel', 'cpu', 'schedule'),
              link('kernel', 'ram', 'map'),
              link('kernel', 'disk', 'read'),
            ],
            flows: [flow(['app2', 'kernel', 'disk'], 0.9, 'read'), flow(['app1', 'kernel', 'ram'], 0.7, 'write')],
          },
          callout: {
            kind: 'key',
            text: 'The kernel is the only code that runs with <b>full privilege</b>. Every other program runs with almost none, and asks.',
          },
          internals: {
            title: 'What the kernel actually arbitrates',
            rows: [
              ['CPU time', 'the scheduler decides which <span class="term">task</span> runs next, and for how long'],
              ['Memory', 'the <span class="term">MMU</span> maps each task’s virtual addresses to real <span class="term">frames</span>'],
              ['Devices', 'drivers turn <code>read()</code> and <code>write()</code> into register pokes on hardware'],
              ['Names', 'the <span class="term">VFS</span> turns a path like <code>/etc/hosts</code> into an inode on a disk'],
            ],
            note: 'Four subsystems, one job: keep the guests from touching each other or the furniture.',
          },
        },
        {
          title: 'The kernel is the only program in ring 0',
          chapter: 'privilege',
          body: [
            'x86 has four <span class="term">privilege levels</span>, called rings, numbered 0 (most privileged) to 3 (least). Ring 0 can execute <code>hlt</code>, read control registers, load page tables and talk to devices. Ring 3 cannot do any of that: the CPU refuses, and raises a <span class="term">general protection fault</span>.',
            'Linux uses only two rings. The kernel runs in ring 0; every user process runs in ring 3. The transition is one-way in practice: ring 3 → ring 0 happens only through an interrupt or a syscall, and the kernel returns with <code>iret</code> or <code>sysret</code>. A user program cannot “become” the kernel; it can only ask, and the kernel decides whether the request is allowed.',
            'This is why a buggy program can corrupt its own memory but not yours. The MMU checks the ring on every memory access. Your wild pointer faults inside your own address space, the kernel kills your process, and the rest of the machine never notices.',
          ],
          scene: {
            cam: [13, 11, 15], target: [0, 1, 0],
            entities: [
              cyl('ring0', 'ring 0 · kernel', [0, 0.2, 0], [9.4, 0.7, 9.4], 'orange', { tags: ['all instructions'] }),
              cyl('ring3', 'ring 3 · user', [0, 2.2, 0], [6.2, 0.7, 6.2], 'green', { tags: ['no cli, no hlt'] }),
              sphere('you', 'your process', [0, 3.6, 0], [1.5, 1.5, 1.5], 'violet'),
              box('dev', 'device', [5.4, 0.2, 0], [1.8, 1, 2.6], 'blue'),
            ],
            links: [
              link('you', 'ring3', 'runs in'),
              link('ring3', 'ring0', 'syscall / IRQ', { style: 'dashed' }),
              link('ring0', 'dev', 'inb / outb'),
            ],
            flows: [flow(['you', 'ring3', 'ring0', 'dev'], 0.8, 'req')],
          },
          callout: {
            kind: 'warn',
            text: 'A <b>double fault</b> — a fault while handling a fault — usually means the kernel itself is broken. In user space it just means your program is.',
          },
          metrics: [
            { k: 'rings used', v: '2 of 4' },
            { k: 'user → kernel', v: 'syscall / IRQ' },
            { k: 'kernel → user', v: 'iret / sysret' },
          ],
        },
        {
          title: 'Everything else is a request',
          chapter: 'the boundary',
          body: [
            'A <span class="term">system call</span> is a very cheap function call with a very expensive consequence. On x86-64 Linux the program puts the call number in <code>rax</code>, arguments in <code>rdi, rsi, rdx, r10, r8, r9</code>, and executes <code>syscall</code>. The CPU switches to ring 0, jumps to a fixed entry point, and the kernel reads the number to decide what to do.',
            'The kernel keeps a <span class="term">syscall table</span>: an array of function pointers indexed by that number. <code>0</code> is <code>read</code>, <code>1</code> is <code>write</code>, <code>2</code> is <code>open</code>, <code>60</code> is <code>exit</code>. Adding a syscall means adding a row and a wrapper in the C library — nothing else. That table is the entire interface between your program and the machine.',
            'Because the boundary is narrow, it is also securable. The kernel validates every pointer (is it in the caller’s address space?), every length (does it overflow?), and every permission (may this user open that file?). A program that never makes a syscall is a pure calculator and can do no harm at all.',
          ],
          scene: {
            cam: [11, 8, 13], target: [0, 1, 0],
            entities: [
              box('prog', 'your program', [-5, 1.4, 0], [3, 1.4, 3], 'green', { tags: ['ring 3'] }),
              slab('door', 'syscall gate', [0, 1.4, 0], [0.5, 2.2, 3.4], 'orange', { tags: ['int 0x80 / syscall'] }),
              box('table', 'syscall table', [3.6, 1.4, 0], [2.2, 1.4, 3], 'violet'),
              box('fs', 'filesystem', [6.8, 1.4, -2], [2, 1.2, 2], 'blue'),
              box('net', 'network', [6.8, 1.4, 2], [2, 1.2, 2], 'mint'),
            ],
            links: [
              link('prog', 'door', 'rax = 2', { style: 'dashed' }),
              link('door', 'table', 'dispatch'),
              link('table', 'fs', 'open()'),
              link('table', 'net', 'sendto()'),
            ],
            flows: [flow(['prog', 'door', 'table', 'fs'], 0.7, 'req')],
          },
          internals: {
            title: 'x86-64 Linux syscall convention',
            rows: [
              ['number', '<code>rax</code> — e.g. <code>1</code> = write'],
              ['arg 1..6', '<code>rdi, rsi, rdx, r10, r8, r9</code>'],
              ['return', '<code>rax</code>; negative values are <code>-errno</code>'],
              ['clobbered', '<code>rcx, r11</code> (return address + flags)'],
              ['entry', '<code>IA32_LSTAR</code> MSR → kernel entry point'],
            ],
            note: 'The C library hides all of this. <code>printf</code> eventually becomes a <code>write</code> syscall, and nothing else.',
          },
          code: [
            {
              file: 'hello.c',
              lang: 'c',
              text: `#include <unistd.h>
#include <string.h>

int main(void) {
    const char *msg = "hello from ring 3\\n";
    /* write(1, buf, len) — fd 1 is stdout */
    write(1, msg, strlen(msg));
    return 0;
}`,
            },
            {
              file: 'the same thing, by hand',
              lang: 'asm',
              text: `; x86-64 Linux, no libc at all
; build: nasm -f elf64 raw.asm && ld -o raw raw.o
section .data
msg: db "hello from ring 3", 10
len: equ $ - msg

section .text
global _start
_start:
    mov rax, 1          ; 1 = sys_write
    mov rdi, 1          ; fd 1 = stdout
    mov rsi, msg        ; buffer
    mov rdx, len        ; length
    syscall             ; enter the kernel

    mov rax, 60         ; 60 = sys_exit
    xor rdi, rdi        ; status 0
    syscall`,
            },
          ],
          commands: [
            { cmd: 'gcc -static -o hello hello.c && ./hello', out: 'hello from ring 3' },
            { cmd: 'strace -e trace=write ./hello', out: 'write(1, "hello from ring 3\\n", 18) = 18' },
          ],
        },
      ],
    },

    {
      id: 'how-a-pc-boots',
      title: 'How a PC Boots',
      tags: ['boot', 'x86'],
      summary: 'From a blank CPU at 0xFFFFFFF0 to a kernel running in long mode — the chain of tiny programs that gets you there.',
      goals: [
        'Follow the reset vector → firmware → bootloader → kernel chain.',
        'Explain why the first 512 bytes live at 0x7C00 and run in 16-bit mode.',
        'Know what a bootloader must do before the kernel’s first line of C.',
      ],
      steps: [
        {
          title: 'Power-on: the CPU starts at the top of memory',
          chapter: 'reset',
          body: [
            'When you press the power button, the CPU does not start at address zero. On x86 it starts in <span class="term">real mode</span> at <code>0xFFFFFFF0</code>, with <code>CS = 0xF000</code> and <code>IP = 0xFFF0</code>. That address is in the last 16 bytes of the 4 GB space, and it is hard-wired to the <span class="term">reset vector</span> — a jump instruction in firmware ROM.',
            'The firmware (BIOS on old machines, UEFI on new ones) runs <span class="term">POST</span>: it checks the keyboard, counts memory, initialises the video card, and then looks for something to boot. On a BIOS machine it reads the first 512 bytes of the boot disk into memory at <code>0x7C00</code> and jumps there. That is the <span class="term">boot sector</span>.',
            '512 bytes is not much. It is enough to print a character, enough to load one more sector, and enough to switch the CPU into a mode where you can load a real program. Every hobby OS starts here, and every one of them is a study in doing more with less.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.6, 0],
            entities: [
              box('rom', 'firmware ROM', [-5.6, 0.6, 0], [2.6, 1.2, 2.6], 'violet', { tags: ['0xFFFFFFF0'] }),
              box('cpu', 'CPU', [-1.6, 0.6, 0], [2.4, 1.2, 2.4], 'orange'),
              box('disk', 'boot disk', [2.6, 0.6, 0], [2.4, 1.2, 3.4], 'blue'),
              box('sector', 'sector 0', [6.6, 0.6, 0], [2.2, 1.2, 2.2], 'green', { tags: ['0x7C00', '512 B'] }),
            ],
            links: [
              link('rom', 'cpu', 'reset'),
              link('cpu', 'disk', 'read sector 0'),
              link('disk', 'sector', 'load'),
              link('sector', 'cpu', 'jmp 0x7C00', { style: 'dashed' }),
            ],
            flows: [flow(['cpu', 'disk', 'sector'], 0.8, 'req')],
          },
          internals: {
            title: 'The first 32 bytes of a boot sector',
            rows: [
              ['0x7C00', 'where BIOS loads the sector'],
              ['0x0000', '<code>cli</code> — disable interrupts'],
              ['0x0002', '<code>xor ax, ax</code> — clear segments'],
              ['0x0004', '<code>mov ds, ax</code> … <code>es</code>, <code>ss</code>'],
              ['0x7DFE', '<code>0x55 0xAA</code> — the boot signature BIOS checks'],
            ],
            note: 'No signature, no boot. The last two bytes are the whole contract with the firmware.',
          },
        },
        {
          title: 'The 512-byte boot sector',
          chapter: 'real mode',
          body: [
            'A boot sector runs with interrupts off, in 16-bit real mode, with flat segments. You can print to the screen with BIOS interrupt <code>int 0x10</code>, read more sectors with <code>int 0x13</code>, and that is about it. There is no C, no stack frame, no <code>malloc</code> — just registers and memory you can address with <code>seg:offset</code>.',
            'The classic first program prints one line and hangs. It is worth typing out by hand, because every later stage of the boot is a variation on it: set up segments, print something, load something, jump to it.',
            'The trick that makes it useful: the boot sector can load <em>itself</em> a second stage, or a whole kernel, by asking the BIOS for more sectors. The BIOS does not care what is in them. That is how a 512-byte program ends up running a 200-kilobyte kernel.',
          ],
          scene: {
            cam: [11, 8, 13], target: [0, 0.5, 0],
            entities: [
              slab('boot', 'boot sector · 512 B', [0, 0.5, 0], [8, 0.5, 5], 'green', { tags: ['real mode', '16-bit'] }),
              box('print', 'print "hello"', [-3, 1.6, 1.4], [1.8, 0.7, 1.4], 'sand'),
              box('load', 'load sectors', [0, 1.6, 1.4], [1.8, 0.7, 1.4], 'orange'),
              box('jmp', 'jmp next stage', [3, 1.6, 1.4], [1.8, 0.7, 1.4], 'violet'),
              box('stage2', 'stage 2 / kernel', [0, 3.2, -1.6], [5.4, 1, 2], 'blue'),
            ],
            links: [
              link('print', 'load', 'then'),
              link('load', 'jmp', 'then'),
              link('jmp', 'stage2', 'far jump'),
            ],
            flows: [flow(['print', 'load', 'jmp', 'stage2'], 0.6, 'req')],
          },
          code: [
            {
              file: 'boot.asm',
              lang: 'asm',
              text: `; A 512-byte boot sector. Build:
;   nasm -f bin boot.asm -o boot.bin
;   qemu-system-x86_64 -drive format=raw,file=boot.bin
org 0x7C00
bits 16

start:
    cli                 ; no interrupts yet
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7C00      ; stack grows down from the sector

    mov si, msg
    call print

hang:
    hlt
    jmp hang

print:                  ; si -> NUL-terminated string
    mov ah, 0x0E        ; BIOS teletype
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
dw 0xAA55             ; boot signature`,
            },
          ],
          commands: [
            { cmd: 'nasm -f bin boot.asm -o boot.bin && ls -l boot.bin', out: '-rw-rw-r-- 1 you you 512 boot.bin' },
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=boot.bin', out: 'hello from 512 bytes' },
            { cmd: 'xxd boot.bin | tail -1', out: '000001f0: 0000 0000 0000 0000 0000 0000 55aa  ..............U.' },
          ],
          callout: {
            kind: 'note',
            text: 'QEMU is a full PC emulator: it gives you a CPU, a BIOS and a disk for free. <b>Never</b> test a bootloader on real hardware first.',
          },
        },
        {
          title: 'Protected mode, long mode, and the kernel',
          chapter: 'hand-off',
          body: [
            'Real mode can see 1 MB and has no memory protection. To run a modern kernel you must leave it. Setting the <span class="term">PE</span> bit in <code>CR0</code> enters <span class="term">protected mode</span>; loading a <span class="term">GDT</span> first gives you segments with privilege levels. On a 64-bit CPU you then enable <span class="term">PAE</span>, load page tables, set the <span class="term">EFER.LME</span> bit and jump to a 64-bit code segment — that is <span class="term">long mode</span>.',
            'A bootloader does all of this before your kernel starts, which is why <code>kmain</code> can be plain C. GRUB does it for you if you use the <span class="term">multiboot</span> header; writing it yourself is the single most satisfying exercise in OS development.',
            'The hand-off is a convention, not magic: the bootloader leaves the machine in a known state (protected or long mode, a stack, a memory map in a register or a struct) and jumps to a known address. Your kernel agrees to that contract and starts.',
          ],
          scene: {
            cam: [13, 10, 15], target: [0, 1, 0],
            entities: [
              box('real', 'real mode', [-5.4, 1, 0], [2.6, 1.6, 2.6], 'green', { tags: ['1 MB', 'no protection'] }),
              box('prot', 'protected', [0, 1, 0], [2.6, 1.6, 2.6], 'orange', { tags: ['GDT', '4 GB'] }),
              box('long', 'long mode', [5.4, 1, 0], [2.6, 1.6, 2.6], 'violet', { tags: ['64-bit', 'paging'] }),
              box('kernel', 'kmain()', [0, 3.4, -2], [6, 1.2, 2], 'blue'),
            ],
            links: [
              link('real', 'prot', 'CR0.PE = 1'),
              link('prot', 'long', 'EFER.LME = 1'),
              link('long', 'kernel', 'jump'),
            ],
            flows: [flow(['real', 'prot', 'long', 'kernel'], 0.5, 'req')],
          },
          internals: {
            title: 'What the bootloader must leave behind',
            rows: [
              ['mode', 'protected (32-bit) or long (64-bit)'],
              ['stack', 'a valid <code>ss:esp</code> with room to grow'],
              ['memory map', 'BIOS <code>int 0x15, e820</code> or a multiboot <code>mbi</code>'],
              ['video', 'VGA text buffer at <code>0xB8000</code>, or a framebuffer'],
              ['entry', 'a known physical address, identity-mapped'],
            ],
            note: 'Miss one and the kernel crashes before <code>main</code> — usually with no output at all.',
          },
        },
      ],
    },

    {
      id: 'rings-and-interrupts',
      title: 'Rings, Interrupts and the IDT',
      tags: ['cpu', 'interrupts'],
      summary: 'How the CPU changes its mind mid-instruction, and how the kernel gets control back.',
      goals: [
        'Distinguish interrupts, exceptions and software interrupts.',
        'Describe the interrupt frame the CPU pushes on entry.',
        'Explain what the IDT is and why it has 256 entries.',
      ],
      steps: [
        {
          title: 'Three ways to enter the kernel',
          chapter: 'entry',
          body: [
            'An <span class="term">interrupt</span> is asynchronous: the timer chip, the keyboard controller or a network card decides that something happened and tells the CPU. An <span class="term">exception</span> is synchronous: the instruction you just executed caused a fault — a page fault, a divide by zero, an invalid opcode. A <span class="term">software interrupt</span> is an instruction (<code>int 0x80</code>, or <code>syscall</code> on 64-bit) that deliberately enters the kernel.',
            'All three use the same mechanism: the CPU looks up a number in the <span class="term">Interrupt Descriptor Table</span> and jumps to the handler. The IDT is an array of 256 <span class="term">gates</span>, each describing a code segment and an offset. Entry 0 is divide-by-zero, 13 is the general protection fault, 32 is the timer after the PIC is remapped, 128 is the classic Linux syscall gate.',
            'The kernel fills the table at boot and then forgets about it. From then on, the CPU is the one making the decisions — which is exactly what you want from a machine that has to stay responsive while a program is stuck in a loop.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.8, 0],
            entities: [
              box('app', 'user code', [-5.6, 0.8, 0], [2.4, 1.2, 2.4], 'green'),
              cyl('dev', 'timer / kbd', [-5.6, 3, 0], [1.6, 1.6, 1.6], 'orange'),
              slab('idt', 'IDT · 256 gates', [0, 0.8, 0], [3.4, 2.4, 3.4], 'violet', { tags: ['0..255'] }),
              box('handler', 'handler', [5, 0.8, 0], [2.4, 1.2, 2.4], 'blue'),
              box('iret', 'iret / sysret', [5, 3, 0], [2, 0.9, 2], 'sand'),
            ],
            links: [
              link('dev', 'idt', 'IRQ'),
              link('app', 'idt', 'int / syscall'),
              link('idt', 'handler', 'gate'),
              link('handler', 'iret', 'return'),
            ],
            flows: [flow(['dev', 'idt', 'handler'], 1.1, 'irq'), flow(['app', 'idt', 'handler'], 0.6, 'req')],
          },
          callout: {
            kind: 'key',
            text: 'The IDT is just a <b>table of function pointers</b> the CPU reads without asking you. Fill it wrong and the machine triple-faults.',
          },
        },
        {
          title: 'The interrupt frame',
          chapter: 'stack',
          body: [
            'When an interrupt arrives, the CPU pushes a fixed frame on the kernel stack: the return address (<code>CS:RIP</code>), the flags register, the user stack pointer (<code>SS:RSP</code>) if the ring changed, and sometimes an error code. Your handler then pushes the general-purpose registers, and you have a snapshot of the interrupted program.',
            'That snapshot is the entire basis of preemptive multitasking. The scheduler does not need the program to cooperate: it saves the frame, picks another task, and later restores the frame so the first program resumes exactly where it stopped, with its registers intact.',
            'The order matters, and getting it wrong is the classic first bug. The CPU pushes in a fixed order; your assembly stub must pop in reverse. A mismatch shows up as a return to a garbage address, usually a triple fault with no output.',
          ],
          scene: {
            cam: [11, 10, 12], target: [0, 1.4, 0],
            entities: [
              slab('stack', 'kernel stack', [0, 0.4, 0], [4.6, 0.4, 3], 'sand'),
              slab('ss', 'SS', [0, 1.0, 0], [4, 0.34, 2.6], 'blue'),
              slab('rsp', 'RSP', [0, 1.5, 0], [4, 0.34, 2.6], 'blue'),
              slab('rflags', 'RFLAGS', [0, 2.0, 0], [4, 0.34, 2.6], 'green'),
              slab('cs', 'CS', [0, 2.5, 0], [4, 0.34, 2.6], 'orange'),
              slab('rip', 'RIP', [0, 3.0, 0], [4, 0.34, 2.6], 'violet'),
              slab('err', 'error code', [0, 3.5, 0], [4, 0.34, 2.6], 'pink'),
              slab('regs', 'pusha (your stub)', [0, 4.0, 0], [4, 0.34, 2.6], 'mint'),
            ],
            links: [],
            flows: [],
          },
          internals: {
            title: 'Frame layout, top to bottom',
            rows: [
              ['SS / RSP', 'pushed only when the ring changes (ring 3 → 0)'],
              ['RFLAGS', 'the flags at the moment of the interrupt'],
              ['CS / RIP', 'where to resume'],
              ['error code', 'pushed by the CPU for some exceptions only'],
              ['r15…r15, rbp…', 'pushed by your assembly stub, popped in reverse'],
            ],
            note: 'The CPU pushes; you push; you pop in reverse; <code>iretq</code> pops the rest and returns to ring 3.',
          },
          code: [
            {
              file: 'isr.asm (excerpt)',
              lang: 'asm',
              text: `; Generic stub: the CPU pushed the frame, we push the rest.
isr_common:
    pusha
    mov ax, ds
    push eax                ; save the data segment

    mov ax, 0x10            ; kernel data segment
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax

    call isr_handler        ; C: takes the frame pointer

    pop eax
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
    popa
    add esp, 8              ; discard the error code + int number
    iret`,
            },
          ],
        },
        {
          title: 'Remapping the PIC',
          chapter: 'hardware',
          body: [
            'The <span class="term">PIC</span> (8259) is the chip that delivers hardware interrupts. It ships with its lines already assigned: IRQ 0 is the timer, IRQ 1 the keyboard — but those numbers collide with the CPU’s own exceptions 0–31. So the kernel <span class="term">remaps</span> the PIC, moving its 16 lines to 32–47.',
            'The remap is a short, strange sequence of <code>outb</code> commands to ports <code>0x20</code>, <code>0x21</code>, <code>0xA0</code> and <code>0xA1</code>. It is one of those pieces of code you copy once and never forget, because the comments are the only documentation.',
            'After the remap, IRQ 0 becomes interrupt 32. The timer handler at 32 increments a tick counter, and the scheduler decides whether to switch tasks. That is how a cooperative-looking machine becomes preemptive.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.7, 0],
            entities: [
              box('pic', 'PIC 8259', [-4.6, 0.7, 0], [2.6, 1.4, 2.6], 'orange', { tags: ['0x20 / 0xA0'] }),
              box('irq0', 'IRQ 0 · timer', [-4.6, 3, 0], [2, 1, 2], 'green'),
              box('irq1', 'IRQ 1 · kbd', [-1.6, 3, 0], [2, 1, 2], 'blue'),
              box('remap', 'remap → 32..47', [1.4, 0.7, 0], [2.6, 1.4, 2.6], 'violet'),
              box('idt', 'IDT[32]', [5.2, 0.7, 0], [2.2, 1.2, 2.2], 'mint'),
            ],
            links: [
              link('irq0', 'pic', 'line'),
              link('irq1', 'pic', 'line'),
              link('pic', 'remap', 'ICW1..4'),
              link('remap', 'idt', 'vector'),
            ],
            flows: [flow(['irq0', 'pic', 'remap', 'idt'], 1.2, 'irq')],
          },
          commands: [
            { cmd: 'cat /proc/interrupts | head -6', out: '           CPU0       CPU1\n  0:        37          0   IO-APIC   2-edge      timer\n  1:         9          0   IO-APIC   1-edge      i8042' },
          ],
        },
      ],
    },

    {
      id: 'memory-is-a-number',
      title: 'Memory Is a Number',
      tags: ['memory', 'paging'],
      summary: 'Physical frames, virtual pages, page tables and the fault that makes it all work.',
      goals: [
        'Separate physical addresses from virtual addresses.',
        'Walk a four-level x86-64 page table by hand.',
        'Explain what happens on a page fault, step by step.',
      ],
      steps: [
        {
          title: 'Physical memory is just an array',
          chapter: 'physical',
          body: [
            'RAM is an array of bytes, numbered from zero. The <span class="term">physical address</span> is the index. The CPU’s <span class="term">MMU</span> sits between the program and that array and translates every address the program uses. With paging off, translation is the identity function — which is why early kernels can write to <code>0xB8000</code> and see the screen.',
            'The kernel divides physical memory into <span class="term">frames</span>, usually 4 KB. A frame is the unit of ownership: when you free memory, you free whole frames. The <span class="term">frame allocator</span> is a bitmap or a free list that answers one question — “give me an unused frame” — and it is the foundation of everything above it.',
            'Early boot is special: the memory map comes from the firmware (BIOS <code>e820</code> or the multiboot info structure) and describes which regions are usable, reserved, or reclaimable. The kernel marks its own image as used and gives the rest to the allocator.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              slab('ram', 'physical RAM', [0, 0.4, 0], [12, 0.6, 6], 'blue'),
              box('f0', 'frame 0', [-4.5, 1.2, 1.6], [1.6, 0.7, 1.6], 'green'),
              box('f1', 'frame 1', [-2.4, 1.2, 1.6], [1.6, 0.7, 1.6], 'green'),
              box('f2', 'frame 2', [-0.3, 1.2, 1.6], [1.6, 0.7, 1.6], 'orange', { tags: ['kernel'] }),
              box('f3', 'frame 3', [1.8, 1.2, 1.6], [1.6, 0.7, 1.6], 'sand'),
              box('f4', 'frame 4', [3.9, 1.2, 1.6], [1.6, 0.7, 1.6], 'sand'),
              box('alloc', 'frame allocator', [0, 3.2, -1.8], [5, 1, 2], 'violet'),
            ],
            links: [link('alloc', 'f0', 'alloc'), link('alloc', 'f1', 'alloc'), link('alloc', 'f3', 'free')],
            flows: [],
          },
          internals: {
            title: 'Reading the e820 map',
            rows: [
              ['0x00000000–0x0009FC00', 'usable — low memory, where the bootloader and kernel live'],
              ['0x0009FC00–0x000A0000', 'reserved — BIOS and option ROMs'],
              ['0x000F0000–0x00100000', 'reserved — the reset vector and firmware'],
              ['0x00100000–…', 'usable — the bulk of RAM'],
              ['…–0xFFFFFFFFFFFFFFFF', 'reserved — memory-mapped devices'],
            ],
            note: '“Usable” is the only category the allocator may hand out.',
          },
        },
        {
          title: 'Virtual pages and the page table walk',
          chapter: 'virtual',
          body: [
            'A <span class="term">virtual address</span> is a number the program believes is real. On x86-64 it is 48 bits, split into four 9-bit indices and a 12-bit offset. Those indices walk a four-level <span class="term">page table</span>: PML4 → PDPT → PD → PT. Each level is a 4 KB table of 512 8-byte entries, and each entry points to the next table or to a frame.',
            'The <code>CR3</code> register holds the physical address of the PML4. Every task has its own PML4, so every task has its own view of memory. Switching tasks means switching <code>CR3</code> — and that single write is what isolates one process from another.',
            'The entries also carry permissions: present, writable, user-accessible, no-execute. The MMU enforces them on every access, in hardware, at the speed of a cache lookup. That is why a user program cannot write to the kernel’s page even though the address is “valid” in its own table.',
          ],
          scene: {
            cam: [13, 10, 15], target: [0, 1.2, 0],
            entities: [
              box('va', 'virtual 0x7F..', [-6, 1.2, 0], [2.4, 1.2, 2.4], 'green'),
              box('pml4', 'PML4', [-2.6, 1.2, 0], [1.9, 1.2, 1.9], 'orange'),
              box('pdpt', 'PDPT', [0.2, 1.2, 0], [1.9, 1.2, 1.9], 'orange'),
              box('pd', 'PD', [3.0, 1.2, 0], [1.9, 1.2, 1.9], 'orange'),
              box('pt', 'PT', [5.8, 1.2, 0], [1.9, 1.2, 1.9], 'orange'),
              box('frame', 'frame 0x1A000', [5.8, 3.4, 0], [2.4, 1, 2.4], 'blue'),
              slab('cr3', 'CR3', [-2.6, 2.9, 0], [2.4, 0.4, 2.4], 'violet'),
            ],
            links: [
              link('va', 'pml4', 'bits 47:39'),
              link('pml4', 'pdpt', 'bits 38:30'),
              link('pdpt', 'pd', 'bits 29:21'),
              link('pd', 'pt', 'bits 20:12'),
              link('pt', 'frame', 'bits 11:0'),
              link('cr3', 'pml4', 'points at', { style: 'dashed' }),
            ],
            flows: [flow(['va', 'pml4', 'pdpt', 'pd', 'pt', 'frame'], 0.7, 'walk')],
          },
          internals: {
            title: 'Anatomy of a 64-bit page-table entry',
            rows: [
              ['bit 0', 'present — if 0, the access faults'],
              ['bit 1', 'writable'],
              ['bit 2', 'user — accessible from ring 3'],
              ['bit 3', 'PWT — write-through cache policy'],
              ['bit 4', 'PCD — cache disable'],
              ['bit 5', 'accessed — set by the MMU on read'],
              ['bit 6', 'dirty — set on write'],
              ['bit 7', 'PS — page size (2 MB / 1 GB at this level)'],
              ['bit 63', 'NX — no-execute'],
              ['bits 51:12', 'physical frame number, 4 KB aligned'],
            ],
            note: 'The low 12 bits are flags; the high bits are an address. The MMU never sees the difference.',
          },
        },
        {
          title: 'The page fault',
          chapter: 'faults',
          body: [
            'A <span class="term">page fault</span> is not an error. It is the mechanism. When a program touches a page that is not present, the CPU raises exception 14 and the kernel’s handler runs. The handler looks at the faulting address (in <code>CR2</code>), finds the <span class="term">VMA</span> that contains it, and decides: allocate a frame and map it, read it from disk, or kill the process.',
            'This is how <code>malloc</code> works. It returns virtual addresses and maps nothing; the first write to each page faults, and the kernel fills in a frame on demand. It is also how a 40 MB program starts in 20 ms: only the pages it actually touches are ever loaded.',
            'The same mechanism implements copy-on-write after <code>fork</code>, memory-mapped files, and swapping. One handler, four features. When a fault cannot be satisfied — an unmapped address, a write to read-only memory — the kernel sends <code>SIGSEGV</code> and the process dies with “Segmentation fault”.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 1, 0],
            entities: [
              box('proc', 'process', [-5.6, 1, 0], [2.4, 1.4, 2.4], 'green'),
              box('cpu', 'CPU / MMU', [-1.6, 1, 0], [2.4, 1.4, 2.4], 'orange'),
              box('pf', 'page fault', [2.4, 1, 0], [2.2, 1.4, 2.2], 'pink'),
              box('handler', 'handler', [6.2, 1, 0], [2.2, 1.4, 2.2], 'violet'),
              box('disk', 'disk / swap', [2.4, 3.4, 0], [2.6, 1.1, 2.6], 'blue'),
              box('frame', 'new frame', [6.2, 3.4, 0], [2.2, 1.1, 2.2], 'mint'),
            ],
            links: [
              link('proc', 'cpu', 'read'),
              link('cpu', 'pf', 'not present'),
              link('pf', 'handler', 'exception 14'),
              link('handler', 'disk', 'load page'),
              link('handler', 'frame', 'map'),
              link('frame', 'cpu', 'retry', { style: 'dashed' }),
            ],
            flows: [flow(['proc', 'cpu', 'pf', 'handler', 'frame'], 0.6, 'fault')],
          },
          callout: {
            kind: 'tip',
            text: 'Watch faults happen: <code>cat /proc/self/stat</code> field 10 is <b>minflt</b>, field 12 is <b>majflt</b>. A program that touches every page of a 100 MB array causes ~25,600 minor faults.',
          },
          commands: [
            { cmd: 'python3 -c "x=bytearray(100*1024*1024); print(len(x))"', out: '104857600' },
            { cmd: 'grep -E "minflt|majflt" /proc/self/stat', out: 'minflt 41, majflt 0' },
          ],
        },
      ],
    },
  ],
};