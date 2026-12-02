AS      := nasm
CC      := gcc
LD      := ld

CFLAGS  := -std=gnu11 -ffreestanding -O2 -Wall -Wextra \
           -fno-stack-protector -fno-pic -mno-red-zone \
           -mcmodel=kernel -g
ASFLAGS := -f elf64
LDFLAGS := -T link.ld -nostdlib -z noexecstack --no-warn-rwx-segments

OBJS := boot.o kernel.o

.PHONY: all run debug clean

all: kernel.elf

%.o: %.asm
	$(AS) $(ASFLAGS) $< -o $@

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

kernel.elf: $(OBJS) link.ld
	$(LD) $(LDFLAGS) -o $@ $(OBJS)

run: kernel.elf
	qemu-system-x86_64 -kernel kernel.elf -serial stdio

debug: kernel.elf
	qemu-system-x86_64 -kernel kernel.elf -s -S -serial stdio &
	sleep 1
	gdb -q kernel.elf -ex "target remote :1234" -ex "break kmain" -ex continue

clean:
	rm -f *.o *.elf