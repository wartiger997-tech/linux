# Kernel Craft — starter kernel

Four files, no libc, no dependencies beyond `nasm`, `gcc` and `qemu`.

| file        | what it does                                                        |
| ----------- | ------------------------------------------------------------------- |
| `boot.asm`  | multiboot header, identity-mapped page tables, switch to long mode  |
| `kernel.c`  | `kmain`: serial + VGA output, then halt                             |
| `link.ld`   | puts the kernel at 1 MB and exports the entry point                 |
| `Makefile`  | build, run, debug, clean                                            |

## Build and boot

```sh
make run          # qemu with a serial console
make debug        # qemu frozen at reset + gdb on :1234
make clean
```

Expected output on the serial console:

```
[kernel] long mode, 64-bit, alive
[kernel] your OS starts here
```

## What to change first

1. `kernel.c` → `kputs("...")` — add a line. Rebuild. You have made a kernel change.
2. `boot.asm` → the identity map is only 2 MB. Add a second PD entry for 2–4 MB.
3. `kernel.c` → write a `frame_alloc()` bitmap over the multiboot memory map.
4. Add an IDT: a default stub for all 256 vectors, then the timer at 32.
5. Add `task_create()` and `switch_to` — see Module 04 of the course.

## Where this comes from

The structure follows the classic hobby-OS path (multiboot + long mode + a C
kernel), the same shape as `cfenollosa/os-tutorial` and `phil-opp/blog_os`, but
written from scratch for this course so every line is explained in the lessons.

## License

Same as the repository (Apache 2.0).