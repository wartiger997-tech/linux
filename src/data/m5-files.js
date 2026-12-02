import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 05 — FILES & DEVICES
   The VFS, an on-disk layout, and the cache that makes both fast.
   ========================================================================== */

export const m5 = {
  id: 'files',
  num: 5,
  title: 'Files & Devices',
  tone: 'mint',
  color: '#2a9d8f',
  blurb: 'One interface for every byte in the system: inodes, a disk layout, and the cache in front of it.',
  lessons: [
    {
      id: 'vfs',
      title: 'The Virtual File System',
      tags: ['vfs', 'abstraction'],
      summary: 'Four objects — superblock, inode, dentry, file — and the operations that hang off them.',
      goals: [
        'Name the four VFS objects and what each represents.',
        'Trace <code>open("/etc/hosts")</code> through the dentry cache.',
        'Explain why the VFS is an interface, not a filesystem.',
      ],
      steps: [
        {
          title: 'Four objects',
          chapter: 'objects',
          body: [
            'The <span class="term">VFS</span> is the kernel’s object model for files. A <span class="term">superblock</span> represents a mounted filesystem. An <span class="term">inode</span> represents a file: its type, permissions, size, timestamps and block pointers. A <span class="term">dentry</span> represents a path component and its link to an inode. A <span class="term">file</span> represents an open instance — the thing a file descriptor points at, with its offset and flags.',
            'The split matters because the objects have different lifetimes. An inode can outlive every open file; a dentry is a cache entry that can be dropped; a file disappears when the last descriptor closes. Mixing them up is how you get a filesystem that crashes on <code>unlink</code> of an open file.',
            'Every object has a table of function pointers — <code>inode_operations</code>, <code>file_operations</code> — and the VFS calls through them. ext2, tmpfs and procfs all implement the same tables, which is why <code>ls</code> works on all of them.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('sb', 'superblock', [-5.6, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
              box('inode', 'inode', [-2.4, 0.9, 0], [2, 1.2, 2], 'blue'),
              box('dentry', 'dentry', [0.8, 0.9, 0], [2, 1.2, 2], 'violet'),
              box('file', 'file · offset', [4, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('fd', 'fd 3', [6.8, 0.9, 0], [1.6, 1.1, 1.6], 'pink'),
              box('ops', 'file_operations', [0.8, 3.2, 0], [3.4, 1, 2], 'sand'),
            ],
            links: [link('sb', 'inode', 'contains'), link('dentry', 'inode', 'points at'), link('file', 'dentry', 'from'), link('fd', 'file', 'refers to'), link('ops', 'file', 'methods', { style: 'dashed' })],
            flows: [flow(['fd', 'file', 'dentry', 'inode'], 0.6, 'lookup')],
          },
          internals: {
            title: 'The four objects',
            rows: [
              ['superblock', 'one per mounted filesystem; the root inode and the ops'],
              ['inode', 'one per file; metadata and block pointers'],
              ['dentry', 'one per path component; the name → inode link'],
              ['file', 'one per open; offset, flags, and the ops'],
              ['fd', 'an index into the process’s file table → a <code>file</code>'],
            ],
            note: 'Two processes can share one <code>file</code> (and its offset) after <code>fork</code>; <code>dup</code> does the same.',
          },
        },
        {
          title: 'Walking a path',
          chapter: 'lookup',
          body: [
            '<code>open("/etc/hosts")</code> starts at the root dentry and walks one component at a time. For each component it looks in the parent’s dentry cache; on a miss it asks the filesystem to read the directory and create the dentry. The final dentry gives the inode, and the inode gives the operations.',
            'The dentry cache is why the second <code>open</code> is fast. Directory reads are expensive; dentries are cheap. Linux keeps a negative cache too, so repeated lookups of a missing file do not hit the disk.',
            'Mounts complicate the walk: a dentry can be a mount point, and crossing it means switching to a different superblock. The VFS handles this with a <code>vfsmount</code> and a hash table of mounts.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('root', '/', [-5.6, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('etc', 'etc', [-2.6, 0.9, 0], [1.8, 1.1, 1.8], 'sand'),
              box('hosts', 'hosts', [0.4, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              box('dc', 'dentry cache', [3.6, 0.9, 0], [2.6, 1.3, 2.6], 'violet'),
              box('disk', 'disk read', [3.6, 3.2, 0], [2.4, 1, 2.4], 'blue'),
            ],
            links: [link('root', 'etc', 'lookup'), link('etc', 'hosts', 'lookup'), link('hosts', 'dc', 'insert'), link('dc', 'disk', 'on miss', { style: 'dashed' })],
            flows: [flow(['root', 'etc', 'hosts', 'dc'], 0.5, 'lookup')],
          },
          code: [
            {
              file: 'vfs.c (sketch)',
              lang: 'c',
              text: `struct inode *path_lookup(struct vfsmount *mnt, const char *path) {
    struct dentry *d = mnt->root;
    while (*path) {
        const char *slash = strchr(path, '/');
        u32 n = slash ? slash - path : strlen(path);

        struct dentry *next = dentry_cache_get(d, path, n);
        if (!next) {
            next = d->d_inode->i_ops->lookup(d, path, n);
            if (!next) return 0;                 /* ENOENT */
            dentry_cache_put(next);
        }
        d = next;
        path = slash ? slash + 1 : path + n;
    }
    return d->d_inode;
}`,
            },
          ],
          callout: {
            kind: 'tip',
            text: 'Watch the cache work: <code>strace -e trace=openat ./ls /etc</code> shows a burst of lookups, and the second run is noticeably faster.',
          },
        },
        {
          title: 'Everything is a file',
          chapter: 'uniformity',
          body: [
            'The VFS is not only for disks. <code>/proc</code> synthesises inodes from kernel state, <code>/dev</code> maps inodes to device drivers, pipes and sockets have inodes that exist only in memory. The same <code>read</code> and <code>write</code> calls work on all of them.',
            'That uniformity is the reason Unix tools compose. <code>cat</code> does not know whether its input is a file, a pipe or a socket; it calls <code>read</code> and gets bytes. The VFS is the contract that makes the shell’s pipelines possible.',
            'The cost is that the lowest common denominator is bytes. Random access, locking and asynchronous I/O had to be bolted on later, and they are the parts of the interface that still feel awkward.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('disk', 'disk inode', [-5.6, 0.9, 0], [2.2, 1.2, 2.2], 'blue'),
              box('proc', 'proc inode', [-2.6, 0.9, 0], [2.2, 1.2, 2.2], 'violet'),
              box('dev', 'device inode', [0.4, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
              box('pipe', 'pipe inode', [3.4, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('read', 'read(2)', [0, 3.2, 0], [3, 1, 2], 'pink'),
            ],
            links: [link('disk', 'read', 'implements'), link('proc', 'read', 'implements'), link('dev', 'read', 'implements'), link('pipe', 'read', 'implements')],
            flows: [flow(['pipe', 'read'], 0.9, 'bytes')],
          },
          commands: [
            { cmd: 'ls -l /dev/null /proc/self/status', out: 'crw-rw-rw- 1 root root 1, 3 Jan  1 00:00 /dev/null\n-rw-r--r-- 1 you  you  0 Jan  1 00:00 /proc/self/status' },
          ],
        },
      ],
    },

    {
      id: 'simple-fs',
      title: 'A Simple Filesystem on Disk',
      tags: ['filesystem', 'on-disk'],
      summary: 'Superblock, block bitmap, inode table and data blocks — the smallest layout that survives a reboot.',
      goals: [
        'Draw the four regions of a simple filesystem.',
        'Explain the difference between an inode and a directory entry.',
        'Implement create, read and unlink on that layout.',
      ],
      steps: [
        {
          title: 'The four regions',
          chapter: 'layout',
          body: [
            'A filesystem is a format. The simplest useful one has four regions: a <span class="term">superblock</span> with magic, sizes and counts; a <span class="term">block bitmap</span> with one bit per data block; an <span class="term">inode table</span> with a fixed-size record per file; and the <span class="term">data blocks</span> themselves.',
            'Directories are files whose data blocks contain entries: an inode number, a name length and a name. There is no separate directory object. That is why renaming a file is cheap and why hard links are just two entries pointing at one inode.',
            'The layout is fixed at format time, which makes allocation simple and predictable: a block number is an index into the bitmap and an offset into the data region.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.7, 0],
            entities: [
              slab('sb', 'superblock · block 0', [-5.4, 0.6, 0], [2.4, 0.9, 3], 'orange'),
              slab('bm', 'block bitmap', [-2.6, 0.6, 0], [2.2, 0.9, 3], 'violet'),
              slab('it', 'inode table', [0.4, 0.6, 0], [2.6, 0.9, 3], 'blue'),
              slab('db', 'data blocks', [4.2, 0.6, 0], [3.4, 0.9, 3], 'green'),
              box('magic', 'magic 0x4B43', [-5.4, 2.2, 0], [2.4, 1, 2.4], 'sand'),
              box('inode', 'inode 12', [0.4, 2.2, 0], [2.2, 1, 2.2], 'pink'),
            ],
            links: [link('sb', 'bm', 'next'), link('bm', 'it', 'next'), link('it', 'db', 'next'), link('inode', 'db', 'block 41', { style: 'dashed' })],
            flows: [],
          },
          internals: {
            title: 'Superblock fields',
            rows: [
              ['magic', '<code>0x4B43</code> — “KC”'],
              ['block_size', '512 or 4096'],
              ['blocks_total', 'size of the data region'],
              ['inodes_total', 'size of the inode table'],
              ['bitmap_blocks', 'how many blocks the bitmap occupies'],
              ['inode_table_start', 'first block of the inode table'],
              ['data_start', 'first data block'],
            ],
            note: 'Everything else can be derived. Keep the superblock small and the format stable.',
          },
        },
        {
          title: 'Inodes and dirents',
          chapter: 'records',
          body: [
            'An <span class="term">inode</span> is the file: mode, uid, gid, size, timestamps and an array of block pointers. A <span class="term">dirent</span> is a name: inode number, name length, name bytes. The two are separate because a file can have many names and a directory is just a file full of dirents.',
            'The block pointer array is the interesting part. Twelve direct pointers cover 48 KB with 4 KB blocks; then one <span class="term">indirect</span> block holds 1024 more pointers; then a double-indirect block holds 1024 × 1024. That is how a 4 KB inode describes a 4 GB file.',
            'The same structure is why deleting a large file is fast: the kernel frees the direct blocks, then walks the indirect tree and frees those, without touching the data.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 1, 0],
            entities: [
              slab('inode', 'inode', [-5.6, 0.9, 0], [2.2, 2.4, 2.6], 'orange'),
              box('d0', 'block 0', [-2.4, 2.2, 0], [1.4, 0.9, 1.4], 'green'),
              box('d11', 'block 11', [-2.4, 0.9, 0], [1.4, 0.9, 1.4], 'green'),
              box('ind', 'indirect', [1, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
              box('dind', 'double indirect', [4.2, 0.9, 0], [2.2, 1.2, 2.2], 'pink'),
              box('data', 'data blocks', [1, 3.2, 0], [4, 1, 2], 'blue'),
            ],
            links: [link('inode', 'd0', 'direct'), link('inode', 'd11', 'direct'), link('inode', 'ind', 'single'), link('ind', 'data', '1024 ptrs'), link('inode', 'dind', 'double'), link('dind', 'data', '1M ptrs', { style: 'dashed' })],
            flows: [],
          },
          code: [
            {
              file: 'fs.c',
              lang: 'c',
              text: `#define INODE_SIZE 64
#define DIRECT 12
#define PTRS_PER_BLOCK (BLOCK_SIZE / 4)

typedef struct {
    u16 mode;
    u16 uid, gid;
    u32 size;
    u32 blocks[DIRECT + 3];      /* direct, single, double, triple */
} inode_t;

typedef struct {
    u32 inode;
    u16 name_len;
    char name[28];
} dirent_t;

/* read the i-th block of an inode, following indirect blocks */
int inode_read_block(inode_t *in, u32 i, u8 *out) {
    u32 idx;
    u32 *table;

    if (i < DIRECT) {
        idx = in->blocks[i];
    } else if (i < DIRECT + PTRS_PER_BLOCK) {
        block_read(in->blocks[DIRECT], (u8 *)table = out);  /* reuse */
        idx = table[i - DIRECT];
    } else {
        return -1;                            /* double indirect: later */
    }
    block_read(idx, out);
    return 0;
}`,
            },
          ],
          callout: {
            kind: 'note',
            text: 'ext2’s inode is 128 bytes with the same 12 + 1 + 1 + 1 pointer structure. The design is 30 years old and still readable.',
          },
        },
        {
          title: 'Create, read, unlink',
          chapter: 'ops',
          body: [
            '<span class="term">create</span> allocates an inode (first zero bit in the inode bitmap), allocates a data block, initialises the inode, and writes a dirent into the parent directory. <span class="term">read</span> follows the pointers and copies from the block cache. <span class="term">unlink</span> removes the dirent, decrements the link count, and frees the blocks when it reaches zero.',
            'The link count is what makes <code>unlink</code> of an open file safe: the inode stays alive until the last descriptor closes, and only then are the blocks freed. That is why you can delete a file that a process is still writing to.',
            'Every one of these operations must be crash-safe, which in a simple filesystem means: write the bitmap before the data, and the dirent last. The order is the protocol.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('create', 'create', [-5.6, 0.9, 0], [2, 1.1, 2], 'green'),
              box('inode', 'alloc inode', [-2.6, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
              box('block', 'alloc block', [0.6, 0.9, 0], [2.2, 1.2, 2.2], 'blue'),
              box('dirent', 'write dirent', [3.8, 0.9, 0], [2.2, 1.2, 2.2], 'violet'),
              box('unlink', 'unlink', [3.8, 3.2, 0], [2, 1, 2], 'pink'),
              box('free', 'free blocks', [0.6, 3.2, 0], [2.2, 1, 2.2], 'sand'),
            ],
            links: [link('create', 'inode', '1'), link('inode', 'block', '2'), link('block', 'dirent', '3'), link('unlink', 'dirent', 'remove'), link('dirent', 'free', 'link=0', { style: 'dashed' })],
            flows: [flow(['create', 'inode', 'block', 'dirent'], 0.45, 'create')],
          },
          commands: [
            { cmd: 'stat -c "%i %h %s %n" /etc/hosts', out: '1234567 1 221 /etc/hosts' },
            { cmd: 'df -T /', out: 'Filesystem     Type 1K-blocks    Used Available Use% Mounted on\n/dev/sda1     ext4  20510312 4212345  15220123  22% /' },
          ],
        },
      ],
    },

    {
      id: 'page-cache',
      title: 'The Block Cache and the Page Cache',
      tags: ['cache', 'performance'],
      summary: 'Two caches, one policy: keep hot blocks in memory, write back lazily, and never block a reader.',
      goals: [
        'Explain the buffer cache versus the page cache.',
        'Implement a write-back policy with a dirty list.',
        'Describe what <code>fsync</code> actually guarantees.',
      ],
      steps: [
        {
          title: 'Two caches, one idea',
          chapter: 'cache',
          body: [
            'The <span class="term">buffer cache</span> caches raw disk blocks, indexed by device and block number. The <span class="term">page cache</span> caches file pages, indexed by inode and offset. They overlap — a file page contains several buffers — and modern kernels unify them, but the distinction is still useful when you are writing your own.',
            'A cache lookup is a hash table hit. On a miss, the kernel reads the block from the disk, inserts it, and returns. On a write, the block is marked <span class="term">dirty</span> and put on a list; a background thread writes it back after a delay.',
            'Write-back is the reason a simple <code>write</code> returns in microseconds. The data is in RAM; the disk has not seen it yet. That is also why a power cut can lose data you thought you had saved.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('proc', 'process', [-5.6, 0.9, 0], [2, 1.1, 2], 'green'),
              slab('cache', 'block cache', [-2.2, 0.9, 0], [2.6, 1.8, 2.6], 'violet'),
              box('dirty', 'dirty list', [1.4, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
              box('disk', 'disk', [4.6, 0.9, 0], [2, 1.1, 2], 'blue'),
              cyl('timer', 'writeback', [1.4, 3.2, 0], [1.6, 1.6, 1.6], 'pink'),
            ],
            links: [link('proc', 'cache', 'read/write'), link('cache', 'dirty', 'mark'), link('dirty', 'disk', 'flush'), link('timer', 'dirty', 'every 5 s', { style: 'dashed' })],
            flows: [flow(['proc', 'cache'], 1.0, 'hit'), flow(['dirty', 'disk'], 0.3, 'writeback')],
          },
          code: [
            {
              file: 'bcache.c',
              lang: 'c',
              text: `typedef struct bcache_entry {
    u64 dev, block;
    u8  *data;
    int  dirty;
    struct bcache_entry *next_hash;
    struct bcache_entry *next_lru;
} bcache_entry_t;

static bcache_entry_t *hash[HASH_SIZE];
static bcache_entry_t *lru_head, *lru_tail;
static bcache_entry_t *dirty_head;

bcache_entry_t *bcache_get(u64 dev, u64 block) {
    u32 h = (dev * 31 + block) % HASH_SIZE;
    for (bcache_entry_t *e = hash[h]; e; e = e->next_hash)
        if (e->dev == dev && e->block == block) return e;

    bcache_entry_t *e = kmalloc(sizeof(*e));
    e->data = kmalloc(BLOCK_SIZE);
    e->dev = dev; e->block = block; e->dirty = 0;
    disk_read(dev, block, e->data);
    hash_insert(h, e);
    lru_push(e);
    return e;
}

void bcache_mark_dirty(bcache_entry_t *e) {
    if (!e->dirty) { e->dirty = 1; dirty_push(e); }
}`,
            },
          ],
          internals: {
            title: 'Write-back timing in Linux',
            rows: [
              ['dirty_expire_centisecs', 'default 3000 — 30 s'],
              ['dirty_writeback_centisecs', 'default 500 — 5 s'],
              ['dirty_ratio', '20% of available memory'],
              ['dirty_background_ratio', '10% — start flushing here'],
              ['fsync', 'wait until the inode’s dirty pages are on the disk'],
            ],
            note: '<code>fsync</code> is a barrier, not a flush of everything. It only covers the file you pass it.',
          },
          commands: [
            { cmd: 'cat /proc/sys/vm/dirty_expire_centisecs', out: '3000' },
            { cmd: 'grep -E "Dirty|Writeback" /proc/meminfo', out: 'Dirty:              1234 kB\nWriteback:             0 kB' },
          ],
        },
        {
          title: 'fsync and the crash',
          chapter: 'durable',
          body: [
            '<code>fsync(fd)</code> waits until the file’s dirty pages are written and the inode is updated. It does not guarantee the directory entry is durable — for that you need to <code>fsync</code> the directory too, which is the bug behind “my file disappeared after a power cut”.',
            'The ordering rule is: data blocks first, then the inode, then the dirent. A filesystem that writes the dirent first can end up with a name pointing at an inode whose blocks are still garbage.',
            'This is what <span class="term">journalling</span> solves: write the intended change to a journal, commit the journal, then apply it. After a crash, the journal is replayed. The journal is a small, sequential write; the real blocks can be written later.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 1, 0],
            entities: [
              box('data', 'data block', [-5.2, 0.9, 0], [2, 1.1, 2], 'green'),
              box('inode', 'inode', [-2.2, 0.9, 0], [2, 1.1, 2], 'orange'),
              box('dirent', 'dirent', [0.8, 0.9, 0], [2, 1.1, 2], 'violet'),
              box('fsync', 'fsync', [3.8, 0.9, 0], [2, 1.1, 2], 'pink'),
              box('power', 'power cut', [3.8, 3.2, 0], [2.4, 1, 2.2], 'blue'),
            ],
            links: [link('data', 'inode', 'then'), link('inode', 'dirent', 'then'), link('dirent', 'fsync', 'barrier'), link('power', 'dirent', 'may lose', { style: 'dashed' })],
            flows: [flow(['data', 'inode', 'dirent', 'fsync'], 0.4, 'commit')],
          },
          callout: {
            kind: 'warn',
            text: 'A <code>write</code> that returns is <b>not</b> a <code>write</code> that reached the disk. If you need durability, call <code>fsync</code> — and know what it does not cover.',
          },
          commands: [
            { cmd: 'strace -e trace=fsync,fdatasync ./save', out: 'fsync(3) = 0' },
          ],
        },
        {
          title: 'Read-ahead and the LRU',
          chapter: 'policy',
          body: [
            'Sequential reads are the common case, and they are easy to predict. The kernel reads the next block before it is asked for — <span class="term">read-ahead</span> — and turns a stream of synchronous reads into one large transfer.',
            'The cache is bounded, so something must be evicted. The <span class="term">LRU</span> is the default: drop the entry that has not been used for the longest time. It is not optimal, but it is cheap and it works for the access patterns real programs have.',
            'The interaction between the two is the interesting part: read-ahead fills the cache with blocks that may never be used, pushing out hot ones. Linux solves this with a two-list LRU (active and inactive) so that one-shot reads do not evict the working set.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('read', 'read(4 KB)', [-5.6, 0.9, 0], [2, 1.1, 2], 'green'),
              box('ahead', 'read-ahead 128 KB', [-2.4, 0.9, 0], [2.6, 1.3, 2.6], 'orange'),
              slab('active', 'active list', [1.4, 1.8, 0], [2.6, 0.7, 2.4], 'blue'),
              slab('inactive', 'inactive list', [1.4, 0.6, 0], [2.6, 0.7, 2.4], 'sand'),
              box('disk', 'disk', [4.8, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
            ],
            links: [link('read', 'ahead', 'triggers'), link('ahead', 'disk', 'reads'), link('disk', 'active', 'fill'), link('active', 'inactive', 'demote', { style: 'dashed' })],
            flows: [flow(['read', 'ahead', 'disk'], 0.7, 'read')],
          },
          commands: [
            { cmd: 'grep -E "Cached|Active|Inactive" /proc/meminfo', out: 'Cached:           456789 kB\nActive:           234567 kB\nInactive:         123456 kB' },
          ],
        },
      ],
    },
  ],
};