/* ==========================================================================
   kernel.c — a 64-bit kernel with no libc.
   kmain is reached from boot.asm after the switch to long mode.
   ========================================================================== */

typedef unsigned char      u8;
typedef unsigned short     u16;
typedef unsigned int       u32;
typedef unsigned long long u64;

static inline void outb(u16 port, u8 val) {
    __asm__ volatile ("outb %0, %1" :: "a"(val), "Nd"(port));
}

static inline u8 inb(u16 port) {
    u8 r;
    __asm__ volatile ("inb %1, %0" : "=a"(r) : "Nd"(port));
    return r;
}

/* ---- COM1, 38400 baud, 8N1 ------------------------------------------- */
static void serial_init(void) {
    outb(0x3F8 + 1, 0x00);
    outb(0x3F8 + 3, 0x80);
    outb(0x3F8 + 0, 0x03);
    outb(0x3F8 + 1, 0x00);
    outb(0x3F8 + 3, 0x03);
    outb(0x3F8 + 2, 0xC7);
    outb(0x3F8 + 4, 0x0B);
}

static void serial_putc(char c) {
    while (!(inb(0x3F8 + 5) & 0x20)) { }
    outb(0x3F8, (u8)c);
}

/* ---- VGA text buffer -------------------------------------------------- */
static volatile u16 *const VGA = (u16 *)0xB8000;
static u32 vga_row = 0, vga_col = 0;

static void vga_clear(void) {
    for (u32 i = 0; i < 80 * 25; i++) VGA[i] = 0x0F20;
    vga_row = vga_col = 0;
}

static void vga_putc(char c) {
    if (c == '\n') { vga_col = 0; vga_row++; }
    else {
        VGA[vga_row * 80 + vga_col] = (u16)((0x0F << 8) | (u8)c);
        vga_col++;
    }
    if (vga_col >= 80) { vga_col = 0; vga_row++; }
    if (vga_row >= 25) { vga_row = 0; vga_col = 0; }
}

static void kputs(const char *s) {
    while (*s) { vga_putc(*s); serial_putc(*s); s++; }
}

void kmain(void) {
    vga_clear();
    serial_init();

    kputs("[kernel] long mode, 64-bit, alive\n");
    kputs("[kernel] your OS starts here\n");

    for (;;) __asm__ volatile ("hlt");
}