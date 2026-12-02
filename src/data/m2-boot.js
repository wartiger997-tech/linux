import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 02 — BARE-METAL BOOT
   The hands-on part: a toolchain, a boot sector, protected mode, long mode
   and finally a C kernel that GRUB (or your own loader) can start.
   ========================================================================== */

export const m2 = {
  id: 'boot',
  num: 2,
  title: 'Bare-Metal Boot',
  tone: 'orange',
  color: '#e8834d',
  blurb: 'Build a real bootable image: 512 bytes of assembly, a GDT, page tables, and a C function that runs with no operating system underneath it.',
  lessons: [
    {
      id: 'toolchain',
      title: 'The Toolchain',
      tags: ['tools', 'build'],
      summary: 'nasm, gcc, ld, qemu and make — the five programs that turn text into a running machine.',
      goals: [
        'Assemble, link and boot a raw binary.',
        'Read an ELF file with readelf and objdump.',
        'Debug a kernel with gdb over a serial port.',
      ],
      steps: [
        {
          title: 'Four programs, one image',
          chapter: 'tools',
          body: [
            'There is no package manager for a hobby OS. You need an assembler (<code>nasm</code>), a C compiler that will not emit calls to <code>memcpy</code> or the 128-bit helpers (<code>gcc -ffreestanding</code>), a linker (<code>ld</code>) with a script that puts things at the right addresses, and an emulator (<code>qemu-system-x86_64</code>) that pretends to be a PC.',
            '<code>make</code> ties them together. A kernel build is not one command; it is a small graph: <code>boot.asm</code> → <code>boot.o</code>, <code>kernel.c</code> → <code>kernel.o</code>, then both into an ELF, then the ELF into a disk image with <code>dd</code> or <code>objcopy</code>.',
            'The important flag is <code>-ffreestanding</code>: it tells GCC that there is no libc, no <code>main</code> provided by a startup file, and that it may not assume the standard library exists. Without it you get a kernel that calls <code>memset</code> and crashes before it prints anything.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.8, 0],
            entities: [
              box('src', 'boot.asm\nkernel.c', [-6, 0.8, 0], [2.4, 1.4, 2.4], 'green'),
              box('nasm', 'nasm', [-3, 0.8, 0], [1.8, 1.2, 1.8], 'orange'),
              box('gcc', 'gcc -ffreestanding', [0, 0.8, 0], [2.6, 1.4, 2], 'orange'),
              box('ld', 'ld -T link.ld', [3.4, 0.8, 0], [2.2, 1.2, 2], 'violet'),
              box('img', 'os.img', [6.6, 0.8, 0], [2.2, 1.2, 2.2], 'blue'),
              box('qemu', 'qemu', [0, 3.4, -2], [4, 1.2, 2], 'mint'),
            ],
            links: [
              link('src', 'nasm', 'assemble'),
              link('src', 'gcc', 'compile'),
              link('nasm', 'ld', 'boot.o'),
              link('gcc', 'ld', 'kernel.o'),
              link('ld', 'img', 'link'),
              link('img', 'qemu', 'boot'),
            ],
            flows: [flow(['src', 'gcc', 'ld', 'img', 'qemu'], 0.55, 'build')],
          },
          commands: [
            { cmd: 'nasm --version && gcc --version | head -1 && qemu-system-x86_64 --version | head -1', out: 'NASM version 2.16.01\ngcc (Debian 12.2.0-14) 12.2.0\nQEMU emulator version 8.2.2' },
          ],
        },
        {
          title: 'A Makefile that actually works',
          chapter: 'build',
          body: [
            'The build has one subtlety: the boot sector must be exactly 512 bytes and must be the <em>first</em> thing on the disk. The kernel is loaded after it. So the image is <code>boot.bin</code> followed by <code>kernel.bin</code>, padded to a sector boundary.',
            'The linker script is what puts the kernel at a known address. If you are using your own bootloader, that address is usually <code>0x10000</code> (64 KB) or <code>0x100000</code> (1 MB). If you are using GRUB and multiboot, it is whatever the ELF header says, and GRUB loads the segments for you.',
            'The <code>.PHONY</code> line matters more than it looks: without it, a file called <code>run</code> or <code>clean</code> in your directory silently disables the target.',
          ],
          scene: {
            cam: [11, 9, 12], target: [0, 1, 0],
            entities: [
              slab('boot', 'boot.bin · 512 B', [-4.6, 0.6, 0], [3, 0.6, 3], 'green'),
              slab('pad', 'padding to 1 sector', [-1.2, 0.6, 0], [1.6, 0.6, 3], 'sand'),
              slab('kernel', 'kernel.bin', [2.4, 0.6, 0], [4, 0.6, 3], 'orange'),
              slab('img', 'os.img', [0, 2.6, 0], [11, 0.7, 4], 'blue'),
              box('qemu', 'qemu -drive file=os.img', [0, 4.2, 0], [5, 1, 2], 'mint'),
            ],
            links: [link('boot', 'img', 'sector 0'), link('kernel', 'img', 'sector 1+'), link('img', 'qemu', 'boot')],
            flows: [flow(['boot', 'img', 'qemu'], 0.6, 'boot')],
          },
          code: [
            {
              file: 'Makefile',
              lang: 'make',
              text: `AS      := nasm
CC      := gcc
LD      := ld

CFLAGS  := -std=gnu11 -ffreestanding -O2 -Wall -Wextra \\
           -fno-stack-protector -fno-pic -mno-red-zone \\
           -mcmodel=kernel
ASFLAGS := -f elf64
LDFLAGS := -T link.ld -nostdlib

OBJS    := boot.o kernel.o

.PHONY: all run clean gdb

all: os.img

%.o: %.asm
	$(AS) $(ASFLAGS) $< -o $@

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

kernel.elf: $(OBJS) link.ld
	$(LD) $(LDFLAGS) -o $@ $(OBJS)

os.img: boot.bin kernel.bin
	cat boot.bin kernel.bin > $@
	truncate -s 1474560 $@

boot.bin: boot.asm
	$(AS) -f bin $< -o $@

kernel.bin: kernel.elf
	objcopy -O binary $< $@

run: os.img
	qemu-system-x86_64 -drive format=raw,file=os.img -serial stdio

gdb: os.img
	qemu-system-x86_64 -drive format=raw,file=os.img -s -S &
	gdb -ex "target remote :1234" kernel.elf

clean:
	rm -f *.o *.bin *.elf os.img`,
            },
            {
              file: 'link.ld',
              lang: 'ld',
              text: `ENTRY(_start)
SECTIONS
{
    . = 0x100000;          /* 1 MB — where GRUB or our loader puts us */

    .text : {
        *(.text .text.*)
    }

    .rodata : {
        *(.rodata .rodata.*)
    }

    .data : {
        *(.data .data.*)
    }

    .bss : {
        *(COMMON)
        *(.bss .bss.*)
    }

    /DISCARD/ : {
        *(.eh_frame)
        *(.comment)
    }
}`,
            },
          ],
          callout: {
            kind: 'warn',
            text: 'A kernel larger than 510 bytes will not fit in the boot sector. That is not a bug — it is the reason bootloaders load a second stage.',
          },
        },
        {
          title: 'Reading the binary',
          chapter: 'inspect',
          body: [
            'When a kernel crashes with no output, the binary is the only witness. <code>readelf -h</code> shows the entry point and the machine type; <code>readelf -l</code> shows the program headers that GRUB uses to load segments; <code>objdump -d</code> shows the disassembly at the crash address.',
            '<code>nm</code> lists symbols with their addresses. If <code>kmain</code> is at <code>0x101000</code> and the crash is at <code>0x101042</code>, you are 0x42 bytes into <code>kmain</code> — and the disassembly tells you exactly which instruction.',
            'QEMU can also log every interrupt and every port access (<code>-d int,cpu_reset</code>), which is how you discover that your IDT entry is wrong before the machine triple-faults.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.8, 0],
            entities: [
              box('elf', 'kernel.elf', [-5.4, 0.8, 0], [2.6, 1.4, 2.6], 'blue'),
              box('readelf', 'readelf -l', [-1.8, 0.8, 0], [2.2, 1.2, 2.2], 'orange'),
              box('objdump', 'objdump -d', [1.8, 0.8, 0], [2.2, 1.2, 2.2], 'violet'),
              box('nm', 'nm', [5.2, 0.8, 0], [1.8, 1.2, 1.8], 'green'),
              box('crash', '0x101042', [0, 3.2, -1.6], [3, 1, 2], 'pink'),
            ],
            links: [link('elf', 'readelf', 'headers'), link('elf', 'objdump', 'code'), link('elf', 'nm', 'symbols'), link('crash', 'objdump', 'find', { style: 'dashed' })],
            flows: [],
          },
          commands: [
            { cmd: 'readelf -h kernel.elf | grep -E "Entry|Machine"', out: '  Entry point address: 0x101000\n  Machine: Advanced Micro Devices X86-64' },
            { cmd: 'nm kernel.elf | grep -E "kmain|_start"', out: '0000000000101000 T _start\n0000000000101020 T kmain' },
            { cmd: 'objdump -d kernel.elf --start-address=0x101020 --stop-address=0x101050', out: '101020 <kmain>:\n 101020: 55                    push   %rbp\n 101021: 48 89 e5              mov    %rsp,%rbp\n 101024: 48 83 ec 10           sub    $0x10,%rsp' },
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=os.img -d int -D qemu.log', out: '0: v=00 e=0000 i=0 cpl=0 IP=0008:0000000000101042 pc=0000000000101042 SP=0010:000000000009f000' },
          ],
        },
      ],
    },

    {
      id: 'protected-mode',
      title: 'Protected Mode & the GDT',
      tags: ['x86', 'assembly'],
      summary: 'Leave the 1 MB world: build a GDT, set CR0.PE, and reload the segments with a far jump.',
      goals: [
        'Describe the layout of a GDT entry.',
        'Explain why a far jump is required immediately after setting PE.',
        'Print from protected mode without BIOS interrupts.',
      ],
      steps: [
        {
          title: 'Segments with permissions',
          chapter: 'gdt',
          body: [
            'In protected mode a segment register no longer holds an address; it holds a <span class="term">selector</span> — an index into the <span class="term">GDT</span>. The GDT is an array of 8-byte <span class="term">descriptors</span>, each describing a base address, a limit, and flags: present, ring, code/data, executable, readable/writable.',
            'The first entry must be null: selector 0 is reserved and loading it is a fault. Linux uses a flat model — base 0, limit 4 GB — so that <code>CS</code>, <code>DS</code> and friends all address the same linear space and the segmentation hardware effectively disappears.',
            'You need at least three descriptors: a null entry, a 32-bit code segment (ring 0, executable, readable) and a data segment (ring 0, writable). Loading <code>DS</code>, <code>ES</code>, <code>SS</code>, <code>FS</code>, <code>GS</code> with the data selector is enough; <code>CS</code> is the awkward one.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.8, 0],
            entities: [
              slab('gdt', 'GDT', [-5, 0.8, 0], [3, 2.6, 3], 'violet'),
              slab('e0', '0 · null', [-5, 2.0, 0], [2.6, 0.4, 2.6], 'sand'),
              slab('e1', '1 · code', [-5, 1.4, 0], [2.6, 0.4, 2.6], 'green'),
              slab('e2', '2 · data', [-5, 0.8, 0], [2.6, 0.4, 2.6], 'orange'),
              box('cs', 'CS = 0x08', [0.6, 0.8, 0], [2.4, 1.2, 2.4], 'green'),
              box('ds', 'DS = 0x10', [0.6, 2.6, 0], [2.4, 1.2, 2.4], 'orange'),
              box('gdtptr', 'lgdt', [4.6, 0.8, 0], [2, 1.2, 2], 'blue'),
            ],
            links: [link('gdtptr', 'gdt', 'loads'), link('cs', 'gdt', 'selector 1'), link('ds', 'gdt', 'selector 2')],
            flows: [],
          },
          internals: {
            title: 'A 32-bit code descriptor (0x08)',
            rows: [
              ['bits 15:0', 'limit low'],
              ['bits 31:16', 'base high'],
              ['bit 41', 'present = 1'],
              ['bits 43:41', 'ring 0, code/data = code'],
              ['bit 44', 'executable = 1'],
              ['bit 47', 'granularity = 4 KB'],
              ['bit 54', '32-bit default operand size'],
              ['value', '<code>0x00CF9A000000FFFF</code>'],
            ],
            note: 'One 64-bit value. Get the present bit wrong and the first segment load faults.',
          },
        },
        {
          title: 'The far jump',
          chapter: 'transition',
          body: [
            'Setting <code>CR0.PE</code> puts the CPU in protected mode, but the <code>CS</code> cache still holds the old real-mode base. The CPU will keep executing with a stale descriptor cache until the segment is reloaded — and you cannot <code>mov</code> into <code>CS</code>. The only way is a <span class="term">far jump</span>: <code>jmp 0x08:protected_mode</code>.',
            'The far jump flushes the cache and reloads <code>CS</code> from the GDT. Everything after it is 32-bit code. This is the single most common place to get stuck: the machine hangs at the jump, or triple-faults, because the GDT was not loaded or the selector is wrong.',
            'Before the jump you should also load a stack. Real mode left <code>SS</code> at something arbitrary; in protected mode a bad <code>SS</code> faults on the first <code>push</code> or <code>call</code>.',
          ],
          scene: {
            cam: [11, 9, 13], target: [0, 1, 0],
            entities: [
              box('real', '16-bit code', [-5.6, 1, 0], [2.4, 1.4, 2.4], 'green'),
              slab('cr0', 'CR0.PE = 1', [-2, 1, 0], [2.4, 0.5, 2.4], 'orange'),
              box('stale', 'stale CS cache', [1.4, 1, 0], [2.4, 1.4, 2.4], 'pink'),
              box('prot', '32-bit code', [5, 1, 0], [2.4, 1.4, 2.4], 'violet'),
            ],
            links: [link('real', 'cr0', 'set'), link('cr0', 'stale', 'still'), link('stale', 'prot', 'jmp 0x08:…', { style: 'dashed' })],
            flows: [flow(['real', 'cr0', 'stale', 'prot'], 0.5, 'req')],
          },
          code: [
            {
              file: 'boot.asm (protected mode)',
              lang: 'asm',
              text: `bits 16
org 0x7C00

start:
    cli
    xor ax, ax
    mov ds, ax
    mov es, ax
    mov ss, ax
    mov sp, 0x7C00

    lgdt [gdt_descriptor]

    mov eax, cr0
    or  eax, 1              ; CR0.PE
    mov cr0, eax

    jmp 0x08:protected_mode ; far jump flushes CS

bits 32
protected_mode:
    mov ax, 0x10            ; data selector
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
    mov ss, ax
    mov esp, 0x90000        ; a real stack

    ; print directly to VGA text memory — no BIOS
    mov edi, 0xB8000
    mov esi, msg
    mov ah, 0x0F            ; white on black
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
    dq 0                    ; null descriptor
    dq 0x00CF9A000000FFFF   ; code: base 0, limit 4 GB, ring 0
    dq 0x00CF92000000FFFF   ; data: base 0, limit 4 GB, ring 0
gdt_end:

gdt_descriptor:
    dw gdt_end - gdt_start - 1
    dd gdt_start

times 510 - ($ - $$) db 0
dw 0xAA55`,
            },
          ],
          callout: {
            kind: 'warn',
            text: 'BIOS interrupts are <b>gone</b> in protected mode. <code>int 0x10</code> will triple-fault. Write to <code>0xB8000</code> instead.',
          },
          commands: [
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=boot.bin -display none -serial stdio', out: '32-bit, no BIOS' },
          ],
        },
        {
          title: 'A stack, and then C',
          chapter: 'handoff',
          body: [
            'Once you are in 32-bit mode with a stack, you can call C. The compiler expects a stack that grows down, 4-byte aligned at entry, and it expects the direction flag to be clear (<code>cld</code>). It also expects the segments to be flat, which they are.',
            'The first C function usually clears the screen and prints. It cannot use <code>printf</code>, because there is no libc; it writes characters into <code>0xB8000</code> directly, two bytes per cell: the character and the attribute.',
            'This is the moment the project becomes fun. You have a machine that is yours, running code you wrote, with nothing underneath it. Everything after this — interrupts, paging, processes — is built on top of this exact spot.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('asm', '32-bit asm', [-5.4, 0.9, 0], [2.4, 1.3, 2.4], 'green'),
              slab('stack', 'stack', [-2, 0.9, 0], [1.6, 2, 2], 'sand'),
              box('c', 'kmain()', [1.6, 0.9, 0], [2.4, 1.3, 2.4], 'orange'),
              box('vga', 'VGA 0xB8000', [5.2, 0.9, 0], [2.2, 1.3, 2.2], 'blue'),
            ],
            links: [link('asm', 'stack', 'mov esp'), link('stack', 'c', 'call'), link('c', 'vga', 'write')],
            flows: [flow(['asm', 'stack', 'c', 'vga'], 0.7, 'print')],
          },
          code: [
            {
              file: 'kernel.c',
              lang: 'c',
              text: `/* No libc. No headers. Just the machine. */
typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long long u64;

static volatile u16 *const VGA = (u16 *)0xB8000;
static u32 cursor = 0;

static void putc(char c) {
    VGA[cursor++] = (u16)((0x0F << 8) | (u8)c);
}

static void puts(const char *s) {
    while (*s) putc(*s++);
}

void kmain(void) {
    puts("kernel alive, no libc\\n");
    for (;;) __asm__ volatile ("hlt");
}`,
            },
          ],
          metrics: [
            { k: 'mode', v: 'protected, 32-bit' },
            { k: 'segments', v: 'flat 0–4 GB' },
            { k: 'stack', v: '0x90000' },
          ],
        },
      ],
    },

    {
      id: 'long-mode',
      title: 'Long Mode & the Kernel Entry',
      tags: ['x86-64', 'paging'],
      summary: 'Build four levels of page tables, set LME, and land in 64-bit code.',
      goals: [
        'Write the identity-mapped page tables long mode requires.',
        'Enable PAE, LME and paging in the right order.',
        'Enter a 64-bit code segment and keep the stack valid.',
      ],
      steps: [
        {
          title: 'Why 64 bits needs page tables first',
          chapter: 'why',
          body: [
            'Long mode is not just “32-bit with bigger registers”. In 64-bit mode, paging is <b>always on</b>: the CPU requires a valid PML4 and translates every address. There is no long mode without page tables, which is why the switch is a small project in itself.',
            'The simplest correct setup is an <span class="term">identity map</span>: virtual address equals physical address for the first gigabyte or two. Then the code that enables long mode can keep running at the same addresses it was loaded at, and the kernel can build a proper map later.',
            'The minimum is one PML4 entry pointing to a PDPT, one PDPT entry pointing to a PD, and one PD entry with the PS bit set pointing at a 2 MB page. That maps 2 MB with three tables instead of 512.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 1.1, 0],
            entities: [
              box('pml4', 'PML4', [-5.4, 1.1, 0], [2, 1.2, 2], 'orange'),
              box('pdpt', 'PDPT', [-2.2, 1.1, 0], [2, 1.2, 2], 'orange'),
              box('pd', 'PD (PS=1)', [1.0, 1.1, 0], [2.2, 1.2, 2.2], 'violet'),
              box('page', '2 MB page', [4.6, 1.1, 0], [2.2, 1.2, 2.2], 'green'),
              slab('cr3', 'CR3 → PML4', [-5.4, 2.9, 0], [2.6, 0.4, 2.6], 'blue'),
              box('cpl0', 'ring 0 code', [0, 3.4, -2], [4, 1, 2], 'mint'),
            ],
            links: [link('pml4', 'pdpt', 'entry 0'), link('pdpt', 'pd', 'entry 0'), link('pd', 'page', 'entry 0 · PS'), link('cr3', 'pml4', 'points at', { style: 'dashed' }), link('page', 'cpl0', 'contains', { style: 'dotted' })],
            flows: [],
          },
          internals: {
            title: 'The three entries you must write',
            rows: [
              ['PML4[0]', '<code>0x2003</code> — present, writable, → PDPT'],
              ['PDPT[0]', '<code>0x3003</code> — present, writable, → PD'],
              ['PD[0]', '<code>0x83</code> — present, writable, PS, → 2 MB page'],
              ['CR3', 'physical address of the PML4'],
              ['CR4.PAE', '1 — enables 64-bit page-table format'],
            ],
            note: 'Flags in the low 12 bits, frame numbers above. The examples assume the tables start at 0x1000, 0x2000 and 0x3000.',
          },
        },
        {
          title: 'The order of the bits',
          chapter: 'sequence',
          body: [
            'The sequence is unforgiving. Enable PAE in <code>CR4</code>, load <code>CR3</code>, set <code>EFER.LME</code> in the <code>IA32_EFER</code> MSR, then set both <code>CR0.PG</code> and <code>CR0.PE</code> — and only then is long mode active. Setting PG before LME gives you 32-bit paging; setting LME before PAE gives you a fault.',
            'The CPU is still in 32-bit compatibility mode at this point, executing 32-bit code. The actual entry into 64-bit happens with a far jump to a 64-bit code selector (<code>0x08</code> in a GDT whose descriptor has the L bit set).',
            'After the jump, the stack pointer is still valid but the old 32-bit stack is fine to reuse. Reload <code>SS</code> with a 64-bit data selector, clear the direction flag, and you are in a 64-bit kernel.',
          ],
          scene: {
            cam: [11, 9, 13], target: [0, 1, 0],
            entities: [
              box('pae', 'CR4.PAE = 1', [-5.6, 1, 0], [2.4, 1.2, 2.4], 'orange'),
              box('cr3', 'CR3 = PML4', [-2.4, 1, 0], [2.4, 1.2, 2.4], 'blue'),
              box('lme', 'EFER.LME = 1', [0.8, 1, 0], [2.4, 1.2, 2.4], 'violet'),
              box('pg', 'CR0.PG | PE', [4.0, 1, 0], [2.4, 1.2, 2.4], 'pink'),
              box('long', '64-bit code', [4.0, 3.2, 0], [3, 1.1, 2.4], 'green'),
            ],
            links: [link('pae', 'cr3', 'then'), link('cr3', 'lme', 'then'), link('lme', 'pg', 'then'), link('pg', 'long', 'ljmp 0x08', { style: 'dashed' })],
            flows: [flow(['pae', 'cr3', 'lme', 'pg', 'long'], 0.45, 'req')],
          },
          code: [
            {
              file: 'boot.asm (long mode)',
              lang: 'asm',
              text: `bits 32
    ; page tables at 0x1000 / 0x2000 / 0x3000
    mov edi, 0x1000
    xor eax, eax
    mov ecx, 4096 / 4
    rep stosd               ; clear 4 KB

    mov dword [0x1000], 0x2003   ; PML4[0]  -> PDPT
    mov dword [0x2000], 0x3003   ; PDPT[0]  -> PD
    mov dword [0x3000], 0x00000083 ; PD[0]  -> 2 MB, PS

    mov eax, 0x1000
    mov cr3, eax

    mov ecx, 0xC0000080       ; IA32_EFER
    rdmsr
    or  eax, 0x100            ; LME
    wrmsr

    mov eax, cr4
    or  eax, 1 << 5           ; PAE
    mov cr4, eax

    mov eax, cr0
    or  eax, 0x80000001       ; PG | PE
    mov cr0, eax

    jmp 0x08:long_mode        ; 64-bit code selector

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
          ],
          callout: {
            kind: 'key',
            text: 'The 2 MB page is why the identity map is cheap: <b>three</b> 4 KB tables cover the first 2 MB, and the kernel can replace them with a real map immediately afterwards.',
          },
        },
        {
          title: 'A 64-bit kernel in C',
          chapter: 'kmain',
          body: [
            'The C code barely changes, but the types do. <code>unsigned long</code> is 64 bits now, pointers are 8 bytes, and the stack is 8-byte aligned. Write your own <code>memset</code>, <code>memcpy</code> and <code>strlen</code> — GCC may emit calls to them even in freestanding code.',
            'Clearing <code>.bss</code> is the linker’s job to describe and yours to do: the linker script can export <code>__bss_start</code> and <code>__bss_end</code>, and <code>kmain</code> zeroes the range before using any global variable.',
            'The first 64-bit kernel usually prints over the serial port instead of VGA, because serial output survives a crash and shows up in your terminal. <code>outb(0x3F8, c)</code> is the whole driver.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              slab('bss', '.bss', [-4.6, 0.9, 0], [2.6, 1.6, 2.6], 'sand'),
              box('zero', 'zero it', [-1.4, 0.9, 0], [2, 1.2, 2], 'orange'),
              box('kmain', 'kmain()', [1.8, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('serial', 'COM1 · 0x3F8', [5.2, 0.9, 0], [2.2, 1.2, 2.2], 'blue'),
              box('vga', 'VGA', [1.8, 3.1, 0], [2.2, 1, 2.2], 'violet'),
            ],
            links: [link('bss', 'zero', 'memset'), link('zero', 'kmain', 'then'), link('kmain', 'serial', 'outb'), link('kmain', 'vga', 'putc')],
            flows: [flow(['kmain', 'serial'], 1.0, 'print')],
          },
          code: [
            {
              file: 'kernel.c (64-bit)',
              lang: 'c',
              text: `extern u64 __bss_start, __bss_end;

static inline void outb(u16 port, u8 val) {
    __asm__ volatile ("outb %0, %1" :: "a"(val), "Nd"(port));
}

static void serial_init(void) {
    outb(0x3F8 + 1, 0x00);   /* no interrupts  */
    outb(0x3F8 + 3, 0x80);   /* DLAB on        */
    outb(0x3F8 + 0, 0x03);   /* divisor 3 = 38400 baud */
    outb(0x3F8 + 1, 0x00);
    outb(0x3F8 + 3, 0x03);   /* 8 bits, no parity, 1 stop */
    outb(0x3F8 + 2, 0xC7);   /* FIFO on, clear */
    outb(0x3F8 + 4, 0x0B);   /* IRQs off, RTS/DSR set */
}

static void serial_putc(char c) {
    while (!(inb(0x3F8 + 5) & 0x20)) { }
    outb(0x3F8, (u8)c);
}

void kmain(void) {
    for (u64 *p = &__bss_start; p < &__bss_end; p++) *p = 0;

    serial_init();
    const char *msg = "[kernel] long mode, 64-bit, alive\\n";
    while (*msg) serial_putc(*msg++);

    for (;;) __asm__ volatile ("hlt");
}`,
            },
          ],
          commands: [
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=os.img -serial stdio -display none', out: '[kernel] long mode, 64-bit, alive' },
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=os.img -d int,cpu_reset -D qemu.log', out: '0: v=00 e=0000 i=0 cpl=0 IP=0008:0000000000101000 pc=0000000000101000' },
          ],
        },
      ],
    },

    {
      id: 'multiboot-elf',
      title: 'Multiboot, ELF and GRUB',
      tags: ['bootloader', 'elf'],
      summary: 'Let GRUB do the mode switch: a multiboot header, an ELF kernel, and a memory map you did not have to write.',
      goals: [
        'Place a multiboot header in the first 8 KB of the kernel.',
        'Parse the multiboot info structure for the memory map.',
        'Boot the same kernel with GRUB and with QEMU’s -kernel.',
      ],
      steps: [
        {
          title: 'The multiboot contract',
          chapter: 'header',
          body: [
            'Multiboot is a specification: if the first 8 KB of your kernel contains a magic number (<code>0x1BADB002</code>), a flags word and a checksum that sums to zero, GRUB will load your ELF, put the machine in protected mode with paging off, and jump to your entry point. It also leaves a pointer to an <span class="term">mbi</span> structure in <code>ebx</code>.',
            'The flags decide what GRUB asks the firmware for: page-aligned modules, a memory map, video mode. Ask for the memory map (bit 6) and the mbi gives you the same e820 data the BIOS would, in a portable format.',
            'The header must be in the first 8 KB and 4-byte aligned. In C, that means a <code>__attribute__((section(".multiboot")))</code> struct; in assembly, a block of <code>dd</code> directives at the very top of <code>.text</code>.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('hdr', 'multiboot header', [-5.6, 0.9, 0], [2.6, 1.4, 2.6], 'orange', { tags: ['0x1BADB002'] }),
              box('elf', 'kernel ELF', [-1.8, 0.9, 0], [2.4, 1.3, 2.4], 'blue'),
              box('grub', 'GRUB', [2.2, 0.9, 0], [2.2, 1.3, 2.2], 'green'),
              box('mbi', 'mbi in ebx', [5.6, 0.9, 0], [2.2, 1.3, 2.2], 'violet'),
              box('kmain', 'kmain(magic, mbi)', [0, 3.2, -1.8], [4, 1, 2], 'mint'),
            ],
            links: [link('hdr', 'grub', 'found'), link('elf', 'grub', 'loads'), link('grub', 'mbi', 'builds'), link('mbi', 'kmain', 'ebx'), link('hdr', 'kmain', 'eax = magic', { style: 'dashed' })],
            flows: [flow(['grub', 'mbi', 'kmain'], 0.6, 'boot')],
          },
          code: [
            {
              file: 'boot.asm (multiboot header)',
              lang: 'asm',
              text: `bits 32
section .multiboot
align 4
    dd 0x1BADB002            ; magic
    dd 0x00000003            ; flags: align modules + memory info
    dd -(0x1BADB002 + 0x00000003)  ; checksum

section .text
global _start
_start:
    mov esp, stack_top
    push ebx                 ; multiboot info
    push eax                 ; magic
    call kmain
.hang:
    hlt
    jmp .hang

section .bss
align 16
stack_bottom:
    resb 16384               ; 16 KB stack
stack_top:`,
            },
          ],
          callout: {
            kind: 'note',
            text: 'QEMU can load a multiboot ELF directly: <code>qemu-system-x86_64 -kernel kernel.elf</code>. No disk image, no boot sector, no <code>dd</code>.',
          },
        },
        {
          title: 'Reading the memory map',
          chapter: 'mbi',
          body: [
            'The mbi is a struct with a flags word followed by optional fields. If bit 6 is set, <code>mbi->mmap_addr</code> points to a variable-length list of entries: a 4-byte size, a 8-byte base, a 8-byte length and a 4-byte type. Type 1 is usable RAM.',
            'The kernel walks that list at boot and hands the usable ranges to the frame allocator. Everything else — the kernel image, the multiboot structures, the video framebuffer — is marked used.',
            'This is the first real data structure in the kernel, and the first place where a mistake is silent: if you misread the length field you will hand out memory that belongs to the firmware, and the crash will happen hours later in an unrelated place.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.8, 0],
            entities: [
              slab('mbi', 'mbi', [-5.6, 0.8, 0], [2.4, 1.8, 2.4], 'violet'),
              slab('list', 'mmap entries', [-2, 0.8, 0], [3.4, 0.5, 3], 'blue'),
              slab('e1', 'base 0 · len 640K · type 1', [-2, 1.5, 0], [3.2, 0.4, 2.8], 'green'),
              slab('e2', 'base 1M · len 30M · type 1', [-2, 2.1, 0], [3.2, 0.4, 2.8], 'green'),
              box('alloc', 'frame allocator', [3.4, 0.8, 0], [2.6, 1.4, 2.6], 'orange'),
              box('used', 'kernel image', [3.4, 3, 0], [2.6, 1, 2.6], 'pink'),
            ],
            links: [link('mbi', 'list', 'mmap_addr'), link('list', 'alloc', 'usable ranges'), link('used', 'alloc', 'marked used', { style: 'dashed' })],
            flows: [flow(['list', 'alloc'], 0.5, 'walk')],
          },
          code: [
            {
              file: 'multiboot.h',
              lang: 'c',
              text: `typedef struct {
    u32 size;
    u64 base_addr;
    u64 length;
    u32 type;
} __attribute__((packed)) mmap_entry_t;

typedef struct {
    u32 flags;
    u32 mem_lower, mem_upper;
    u32 boot_device;
    u32 cmdline;
    u32 mods_count, mods_addr;
    u32 syms[4];
    u32 mmap_length, mmap_addr;   /* <-- what we want */
} mbi_t;

void mmap_dump(mbi_t *mbi) {
    mmap_entry_t *e = (mmap_entry_t *)mbi->mmap_addr;
    mmap_entry_t *end = (mmap_entry_t *)((u8 *)e + mbi->mmap_length);

    while ((u8 *)e < (u8 *)end) {
        serial_printf("base=%016llx len=%016llx type=%u\\n",
                      e->base_addr, e->length, e->type);
        e = (mmap_entry_t *)((u8 *)e + e->size + 4);
    }
}`,
            },
          ],
          commands: [
            { cmd: 'qemu-system-x86_64 -kernel kernel.elf -serial stdio -display none', out: 'base=0000000000000000 len=000000000009fc00 type=1\nbase=0000000000100000 len=000000001f000000 type=1' },
          ],
        },
        {
          title: 'Booting it for real',
          chapter: 'run',
          body: [
            'There are three ways to boot the same kernel, and you should be able to do all of them. <code>-kernel</code> is the fastest for development. A disk image with your own boot sector is the honest test. GRUB with a <code>grub.cfg</code> is what a real distribution does.',
            'The GRUB config is four lines: set the timeout, set the default entry, and point <code>multiboot</code> at the ELF. GRUB loads it, prints nothing, and your kernel prints instead.',
            'Keep a <code>run</code> target that boots the disk image with <code>-serial stdio</code> and <code>-display none</code> in CI, and a <code>run-gui</code> target with a window for humans. The serial log is what you will read when it breaks.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('a', '-kernel', [-5.4, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('b', 'disk image', [0, 0.9, 0], [2.4, 1.3, 2.4], 'orange'),
              box('c', 'grub.cfg', [5.2, 0.9, 0], [2.2, 1.2, 2.2], 'violet'),
              box('k', 'kernel.elf', [0, 3.2, 0], [4, 1.1, 2.4], 'blue'),
            ],
            links: [link('a', 'k', 'loads'), link('b', 'k', 'loads'), link('c', 'k', 'loads')],
            flows: [flow(['a', 'k'], 0.8, 'boot'), flow(['b', 'k'], 0.5, 'boot')],
          },
          code: [
            {
              file: 'grub.cfg',
              lang: 'text',
              text: `set timeout=0
set default=0

menuentry "Kernel Craft" {
    multiboot /boot/kernel.elf
    boot
}`,
            },
          ],
          commands: [
            { cmd: 'qemu-system-x86_64 -kernel kernel.elf -serial stdio -display none', out: '[kernel] long mode, 64-bit, alive' },
            { cmd: 'qemu-system-x86_64 -drive format=raw,file=os.img -serial stdio -display none', out: '[kernel] long mode, 64-bit, alive' },
            { cmd: 'grub-mkrescue -o os.iso grub/', out: 'Making your iso using xorriso' },
          ],
        },
      ],
    },
  ],
};