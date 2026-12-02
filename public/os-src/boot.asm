; ==========================================================================
; boot.asm — 32-bit multiboot entry that switches to long mode.
; Build: nasm -f elf64 boot.asm -o boot.o
; ==========================================================================

section .multiboot
align 4
    dd 0x1BADB002                       ; multiboot magic
    dd 0x00000003                       ; flags: align modules + memory map
    dd -(0x1BADB002 + 0x00000003)       ; checksum

section .text
global _start
extern kmain
bits 32
_start:
    mov esp, stack_top
    xor ebp, ebp

    ; ---- identity-map the first 2 MB with three page tables ----
    mov edi, 0x1000
    xor eax, eax
    mov ecx, 1024
    rep stosd                           ; clear PML4

    mov edi, 0x2000
    mov ecx, 1024
    rep stosd                           ; clear PDPT

    mov edi, 0x3000
    mov ecx, 1024
    rep stosd                           ; clear PD

    mov dword [0x1000], 0x2003          ; PML4[0] -> PDPT
    mov dword [0x2000], 0x3003          ; PDPT[0] -> PD
    mov dword [0x3000], 0x00000083      ; PD[0]   -> 2 MB page, PS

    mov eax, 0x1000
    mov cr3, eax

    ; ---- enable long mode ----
    mov ecx, 0xC0000080                 ; IA32_EFER
    rdmsr
    or  eax, 0x100                      ; LME
    wrmsr

    mov eax, cr4
    or  eax, 1 << 5                     ; PAE
    mov cr4, eax

    mov eax, cr0
    or  eax, 0x80000001                 ; PG | PE
    mov cr0, eax

    lgdt [gdt]                          ; load the 64-bit GDT

    jmp 0x08:long_mode                  ; 64-bit code selector

bits 64
long_mode:
    mov ax, 0x10                        ; ring-0 data selector
    mov ds, ax
    mov es, ax
    mov fs, ax
    mov gs, ax
    mov ss, ax
    mov rsp, stack_top
    xor rbp, rbp
    call kmain                          ; defined in kernel.c
.hang:
    cli
    hlt
    jmp .hang

section .data
align 8
gdt:
    dq 0                                ; null
    dq 0x00AF9A000000FFFF               ; 64-bit code, ring 0
    dq 0x00CF92000000FFFF               ; data, ring 0
gdt_end:

section .bss
align 16
stack_bottom:
    resb 16384
stack_top:

section .note.GNU-stack noalloc noexec nowrite progbits