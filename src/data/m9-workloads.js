import { box, cyl, slab, sphere, torus, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 09 — REAL WORKLOADS
   The same mechanisms, seen inside the programs you actually run: a web
   server, a database, a compiler, a container, a log pipeline and an audio
   thread. Every lesson ends with real code from a real system.
   ========================================================================== */

export const m9 = {
  id: 'workloads',
  num: 9,
  title: 'Real Workloads',
  tone: 'blue',
  color: '#2f86ce',
  blurb: 'Six programs you use every day, opened up to show the kernel mechanisms inside them.',
  lessons: [
    {
      id: 'web-server',
      title: 'A Web Server in 200 Lines',
      tags: ['networking', 'event loop'],
      summary: 'accept, epoll and the event loop that turns sockets into a server.',
      goals: [
        'Explain what accept() returns and why it is a syscall.',
        'Contrast poll with epoll readiness.',
        'Draw the non-blocking event loop.',
      ],
      steps: [
        {
          title: 'accept() gives you a connection',
          chapter: 'the listening socket',
          body: [
            'A server starts by creating a socket, binding it to a port and calling <span class="term">listen</span>. None of that accepts a connection. The first client is picked up by <span class="term">accept</span>, which blocks until the kernel has completed the TCP handshake and returns a <b>new file descriptor</b> for that connection.',
            'The listening socket stays open; the accepted descriptor is the only way to talk to that client. This is why a server can look like it is “handling many clients” while the process itself is sitting in one syscall: the kernel owns the queues, and accept hands you one finished connection at a time.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('client', 'client', [-4.6, 0.3, 1.4], [1.8, 0.9, 1.8], 'green', { tags: ['remote'] }),
              slab('kernel', 'kernel', [0, 1.7, 0], [11, 0.32, 6], 'sand', { tags: ['ring 0'] }),
              box('listen', 'listen fd', [-1.2, 3.2, -1.2], [2, 0.8, 1.2], 'blue', { tags: ['socket'] }),
              box('accept', 'accepted fd', [2.4, 3.2, -1.2], [2, 0.8, 1.2], 'mint', { tags: ['socket'] }),
              cyl('queue', 'accept queue', [0, 0.4, 2.4], [1.4, 0.9, 1.4], 'orange', { tags: ['backlog'] }),
            ],
            links: [
              link('client', 'kernel', 'SYN / ACK'),
              link('kernel', 'queue', 'complete'),
              link('queue', 'listen', 'wake'),
              link('listen', 'accept', 'accept()', { style: 'dashed' }),
              link('accept', 'kernel', 'read / write'),
            ],
            flows: [flow(['client', 'kernel', 'queue'], 0.8, 'req'), flow(['listen', 'accept'], 0.6, 'create')],
          },
          callout: {
            kind: 'key',
            text: 'accept does not create the connection; the <b>kernel</b> completed the handshake. accept only moves the finished connection from the kernel’s queue into your process.',
          },
          used: [
            {
              place: 'Linux TCP accept path',
              file: 'net/ipv4/tcp.c',
              lang: 'c',
              text: 'struct sock *tcp_accept(struct sock *sk, int flags, int *err)\n{\n\tstruct inet_connection_sock *icsk = inet_csk(sk);\n\tstruct sock *newsk;\n\tint error;\n\n\tnewsk = inet_csk_accept(sk, flags, err);\n\tif (!newsk)\n\t\tgoto out;\n\treturn newsk;\nout:\n\treturn NULL;\n}',
              note: 'The listening socket <code>sk</code> stays put; <code>inet_csk_accept</code> returns the <b>new</b> socket for the client.',
            },
            {
              place: 'nginx event loop',
              file: 'src/core/ngx_connection.c',
              lang: 'c',
              text: 'ngx_connection_t *\nngx_get_connection(ngx_socket_t s, ngx_log_t *log)\n{\n\tngx_connection_t *c = ngx_cycle->free_connections;\n\t/* ... reuse a free connection ... */\n\tc->fd = s;\n\treturn c;\n}',
              note: 'nginx never blocks a worker on one client: it registers the descriptor with epoll and returns to the loop.',
            },
          ],
        },
        {
          title: 'epoll waits for many sockets',
          chapter: 'readiness',
          body: [
            '<span class="term">poll</span> asks the kernel for an array of every descriptor you care about, and the kernel fills it in. With thousands of connections that array is copied on every call. <span class="term">epoll</span> keeps the interest list in the kernel and returns only the descriptors that are <b>ready</b>, so the cost is proportional to the work, not the number of sockets.',
            'Readiness is not a guarantee that a full request has arrived. A readable socket may contain one byte, or half a TLS record. The event loop must read until <span class="term">EAGAIN</span> and keep the connection state itself.',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              cyl('epoll', 'epoll', [0, 2.2, 0], [2.2, 0.9, 2.2], 'violet', { tags: ['ready list'] }),
              box('s1', 'socket 1', [-4.2, 0.3, 1.6], [1.5, 0.8, 1.5], 'blue'),
              box('s2', 'socket 2', [-1.4, 0.3, 2.2], [1.5, 0.8, 1.5], 'blue'),
              box('s3', 'socket 3', [1.4, 0.3, 2.2], [1.5, 0.8, 1.5], 'blue'),
              box('s4', 'socket 4', [4.2, 0.3, 1.6], [1.5, 0.8, 1.5], 'blue'),
              box('loop', 'event loop', [0, 4.2, -1.6], [3.2, 0.8, 1.4], 'green'),
            ],
            links: [
              link('s1', 'epoll', 'EPOLLIN'),
              link('s3', 'epoll', 'EPOLLIN'),
              link('epoll', 'loop', 'events', { style: 'dashed' }),
              link('loop', 's1', 'read'),
              link('loop', 's3', 'read'),
            ],
            flows: [flow(['s1', 'epoll', 'loop'], 0.7, 'req'), flow(['s3', 'epoll', 'loop'], 0.5, 'req')],
          },
          callout: {
            kind: 'warn',
            text: 'epoll is <b>level-triggered</b> by default: if you do not drain the socket, it will keep telling you it is ready. Edge-triggered mode requires draining until EAGAIN.',
          },
          used: [
            {
              place: 'nginx connection handling',
              file: 'src/event/ngx_epoll_module.c',
              lang: 'c',
              text: 'static ngx_int_t\nngx_epoll_process_events(ngx_cycle_t *cycle, ngx_msec_t timer,\n    ngx_uint_t flags)\n{\n\tint events = epoll_wait(ep, event_list, (int) cycle->connection_n, timer);\n\tfor (i = 0; i < events; i++) {\n\t\tc = event_list[i].data.ptr;\n\t\tif (event_list[i].events & EPOLLIN)\n\t\t\tc->read->handler(c->read);\n\t}\n}',
              note: 'Only the ready descriptors are returned; the loop dispatches their handlers and goes back to waiting.',
            },
          ],
        },
        {
          title: 'The event loop is the scheduler',
          chapter: 'one thread, many tasks',
          body: [
            'A single-threaded server does not get parallelism, but it gets <b>predictability</b>: there are no locks between connections because only one connection runs at a time. The loop is a cooperative scheduler — each callback must return quickly, or every other connection waits.',
            'That is why blocking calls are forbidden inside the loop. A slow database query is moved to a thread pool, a child process, or an async driver; the loop keeps accepting and reading while the work happens elsewhere.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('loop', 'event loop', [0, 2.4, 0], [3.4, 0.9, 2], 'green', { tags: ['single thread'] }),
              box('cb1', 'on request', [-4.4, 0.3, 1.6], [1.8, 0.8, 1.4], 'blue'),
              box('cb2', 'on read', [0, 0.3, 2.4], [1.8, 0.8, 1.4], 'blue'),
              box('cb3', 'on write', [4.4, 0.3, 1.6], [1.8, 0.8, 1.4], 'blue'),
              cyl('pool', 'thread pool', [0, 0.3, -2.6], [1.8, 1, 1.8], 'orange', { tags: ['blocking'] }),
            ],
            links: [
              link('cb1', 'loop', 'return'),
              link('loop', 'cb2', 'dispatch', { style: 'dashed' }),
              link('cb2', 'loop', 'return'),
              link('loop', 'pool', 'offload', { style: 'dashed' }),
              link('pool', 'loop', 'done'),
            ],
            flows: [flow(['cb2', 'loop', 'pool'], 0.5, 'switch'), flow(['pool', 'loop'], 0.4, 'wake')],
          },
          callout: {
            kind: 'tip',
            text: 'The loop is only as fast as its slowest callback. Keep handlers short, and push anything that can block into a pool.',
          },
          used: [
            {
              place: 'Node.js / libuv',
              file: 'deps/uv/src/unix/epoll.c',
              lang: 'c',
              text: 'int uv__io_poll(uv_loop_t* loop, int timeout)\n{\n\tint nevents = epoll_wait(loop->backend_fd, events, ARRAY_SIZE(events), timeout);\n\tfor (i = 0; i < nevents; i++) {\n\t\tw = loop->watchers[events[i].data.fd];\n\t\tif (events[i].events & POLLIN) w->cb(loop, w, POLLIN);\n\t}\n}',
              note: 'libuv is the event loop behind Node.js: one epoll_wait, then a callback per ready descriptor.',
            },
          ],
        },
      ],
    },

    {
      id: 'db-memory',
      title: 'A Database’s Memory Path',
      tags: ['storage', 'cache'],
      summary: 'From a SQL query to a page in the buffer pool — and the write-ahead log that makes it durable.',
      goals: [
        'Explain why a database caches pages in its own buffer pool.',
        'Trace a buffer miss to a read syscall.',
        'Describe why the log is written before the page.',
      ],
      steps: [
        {
          title: 'The buffer pool is a cache',
          chapter: 'pages, not rows',
          body: [
            'A database does not read “a row” from disk; it reads <b>pages</b>, usually 4–8 KB, into a buffer pool. The pool is a fixed set of frames with a hash table from page id to frame, plus a replacement policy. A hit is a pointer chase; a miss is a syscall and a disk seek.',
            'The pool is also where writes happen first. A change is made to the page in memory, the page is marked dirty, and a background writer eventually flushes it. That is why a database can commit quickly without writing every row to disk immediately.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('query', 'query', [-4.6, 3.4, -1.4], [1.8, 0.8, 1.6], 'green'),
              slab('pool', 'buffer pool', [0, 1.8, 0], [8.6, 0.4, 5], 'blue', { tags: ['frames'] }),
              box('f1', 'frame 1', [-2.6, 3.2, 1.2], [1.4, 0.8, 1.2], 'mint', { tags: ['clean'] }),
              box('f2', 'frame 2', [0, 3.2, 1.2], [1.4, 0.8, 1.2], 'orange', { tags: ['dirty'] }),
              box('f3', 'frame 3', [2.6, 3.2, 1.2], [1.4, 0.8, 1.2], 'mint'),
              cyl('disk', 'disk', [0, 0.2, 3.4], [1.8, 0.9, 1.8], 'violet', { tags: ['8 KB pages'] }),
            ],
            links: [
              link('query', 'pool', 'lookup'),
              link('pool', 'f1', 'hit'),
              link('pool', 'f2', 'hit'),
              link('f3', 'disk', 'miss → read', { style: 'dashed' }),
              link('f2', 'disk', 'flush', { style: 'dashed' }),
            ],
            flows: [flow(['query', 'pool', 'f1'], 0.8, 'read'), flow(['f3', 'disk'], 0.4, 'read')],
          },
          callout: {
            kind: 'key',
            text: 'The buffer pool turns random row access into <b>sequential page access</b>. Locality is the whole game.',
          },
          used: [
            {
              place: 'PostgreSQL buffer manager',
              file: 'src/backend/storage/buffer/bufmgr.c',
              lang: 'c',
              text: 'Buffer\nReadBuffer(Relation rel, BlockNumber blockNum)\n{\n\tBlock buf = GetBufferFromPool(rel, blockNum);\n\tif (buf == InvalidBuffer) {\n\t\tbuf = ReadBuffer_common(rel, blockNum);\n\t\t/* ... pin, set dirty bits ... */\n\t}\n\treturn buf;\n}',
              note: 'ReadBuffer is the single entry point: every query, index scan and vacuum goes through the pool.',
            },
            {
              place: 'Linux page cache',
              file: 'mm/filemap.c',
              lang: 'c',
              text: 'ssize_t\nfilemap_read(struct kiocb *iocb, struct iov_iter *iter)\n{\n\tstruct address_space *mapping = iocb->ki_filp->f_mapping;\n\t/* ... find page in page cache ... */\n\tif (PageUptodate(page))\n\t\tgoto out;\n\t/* ... else read from disk ... */\n}',
              note: 'The kernel page cache does the same job for files: a miss becomes a block read, a hit is just a copy.',
            },
          ],
        },
        {
          title: 'A query becomes a page fault',
          chapter: 'the executor',
          body: [
            'The executor asks for rows through a <span class="term">table access method</span>. For a sequential scan it walks pages; for an index scan it walks a B-tree, and each node may be another buffer miss. Every miss is a chance for the kernel to satisfy the read from its own page cache before touching the disk.',
            'This is why databases are sensitive to <b>working set size</b>. If the hot pages fit in the pool, the path is memory-only. If they do not, every query pays for storage, and the pool thrashes.',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              box('exec', 'executor', [-4.4, 3.4, -1.4], [2, 0.9, 1.6], 'green'),
              slab('pool', 'buffer pool', [0, 1.7, 0], [8, 0.4, 4.6], 'blue'),
              box('idx', 'index page', [-2.2, 3.1, 1.2], [1.5, 0.8, 1.2], 'violet'),
              box('heap', 'heap page', [1.2, 3.1, 1.2], [1.5, 0.8, 1.2], 'mint'),
              box('miss', 'miss', [3.8, 3.1, 1.2], [1.4, 0.8, 1.2], 'orange', { tags: ['disk'] }),
              cyl('disk', 'disk', [0, 0.2, 3.2], [1.6, 0.9, 1.6], 'sand'),
            ],
            links: [
              link('exec', 'pool', 'fetch'),
              link('pool', 'idx', 'hit'),
              link('pool', 'heap', 'hit'),
              link('miss', 'disk', 'read', { style: 'dashed' }),
              link('disk', 'pool', 'fill'),
            ],
            flows: [flow(['exec', 'pool', 'heap'], 0.7, 'read'), flow(['miss', 'disk', 'pool'], 0.4, 'read')],
          },
          callout: {
            kind: 'warn',
            text: 'A buffer miss is not a “slow query” — it is a <b>syscall</b>. The optimizer’s cost model is mostly a model of how many misses a plan will cause.',
          },
          used: [
            {
              place: 'SQLite pager',
              file: 'src/pager.c',
              lang: 'c',
              text: 'static int pagerAcquire(Pager *pPager, Pgno pgno, PgHdr **ppPage){\n  PgHdr *pPg;\n  rc = pager_lookup(pPager, pgno, &pPg);\n  if( rc==SQLITE_OK && pPg==0 ){\n    rc = pager_get_pgno(pPager, pgno, &pPg);\n  }\n  *ppPage = pPg;\n  return rc;\n}',
              note: 'SQLite’s pager is a compact buffer pool: lookup first, then read the page only on a miss.',
            },
          ],
        },
        {
          title: 'WAL makes writes durable',
          chapter: 'write-ahead logging',
          body: [
            'A database cannot write a data page to disk before the log record that describes the change. If it did, a crash could leave a new page with no record of how to undo or redo it. The <span class="term">write-ahead log</span> is written first, flushed, and only then are dirty pages written back.',
            'This turns random writes into a sequential append plus a background flush. Commit returns after the log is durable, not after the data page is on disk — the log is the recovery path.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('txn', 'transaction', [-4.6, 3.4, -1.4], [1.9, 0.9, 1.6], 'green'),
              cyl('wal', 'WAL', [0, 2.4, 0], [2.2, 1, 2.2], 'orange', { tags: ['append'] }),
              slab('pool', 'buffer pool', [0, 0.2, 2.8], [7.6, 0.4, 3], 'blue', { tags: ['dirty'] }),
              cyl('disk', 'disk', [4.6, 0.2, 0], [1.6, 0.9, 1.6], 'violet'),
            ],
            links: [
              link('txn', 'wal', 'log record'),
              link('wal', 'disk', 'fsync', { style: 'dashed' }),
              link('txn', 'pool', 'change page'),
              link('pool', 'disk', 'later flush', { style: 'dashed' }),
            ],
            flows: [flow(['txn', 'wal', 'disk'], 0.6, 'write'), flow(['txn', 'pool'], 0.5, 'write')],
          },
          callout: {
            kind: 'key',
            text: 'Commit durability comes from the <b>log flush</b>, not the data flush. The page can still be dirty in memory after commit.',
          },
          used: [
            {
              place: 'PostgreSQL WAL insertion',
              file: 'src/backend/access/transam/xlog.c',
              lang: 'c',
              text: 'XLogRecord *\nXLogInsertRecord(void)\n{\n\t/* ... build record ... */\n\tXLogWrite(walInsert, WriteRqst);\n\t/* ... return LSN ... */\n}',
              note: 'XLogInsertRecord writes the record and, depending on the commit policy, flushes the WAL before returning.',
            },
          ],
        },
      ],
    },

    {
      id: 'compiler-pipeline',
      title: 'A Compiler’s Pipeline',
      tags: ['processes', 'toolchain'],
      summary: 'Lexing, parsing and code generation as three stages of one program — and why the shell is the real build system.',
      goals: [
        'Describe the token → AST → assembly path.',
        'Explain why each stage can be a separate process.',
        'Read a compiler’s intermediate representation.',
      ],
      steps: [
        {
          title: 'Lexing turns bytes into tokens',
          chapter: 'front end',
          body: [
            'The lexer reads a stream of characters and emits <span class="term">tokens</span>: identifiers, numbers, keywords, punctuation. It is the first stage because everything after it can ignore whitespace and comments. A token is a small record — kind, text, line and column — and the parser consumes them one at a time.',
            'The lexer is also where the first errors appear: an unterminated string, an illegal character, a number that does not fit. Good compilers keep the original source location so the diagnostic can point at the exact line.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('src', 'source.c', [-4.8, 0.3, 1.4], [1.9, 1, 1.6], 'sand', { tags: ['bytes'] }),
              cyl('lexer', 'lexer', [-1.6, 2.2, 0], [2, 0.9, 2], 'green'),
              box('tok', 'tokens', [1.8, 3.2, -1.2], [2.2, 0.8, 1.2], 'blue', { tags: ['kind', 'text'] }),
              box('parser', 'parser', [4.4, 2.2, 0], [1.9, 0.9, 1.6], 'violet'),
            ],
            links: [
              link('src', 'lexer', 'read'),
              link('lexer', 'tok', 'emit', { style: 'dashed' }),
              link('tok', 'parser', 'next()'),
            ],
            flows: [flow(['src', 'lexer', 'tok'], 0.9, 'bytes'), flow(['tok', 'parser'], 0.7, 'pkt')],
          },
          callout: {
            kind: 'tip',
            text: 'Tokens are the contract between the front end and the parser. Keep them small and immutable.',
          },
          used: [
            {
              place: 'GCC lexer',
              file: 'libcpp/lexer.cc',
              lang: 'cpp',
              text: 'cpp_token *\n_cpp_lex_token(cpp_reader *pfile)\n{\n  /* ... skip whitespace, match identifiers ... */\n  return &pfile->buffer->cur_token;\n}',
              note: 'GCC’s lexer produces a token stream with source locations; the parser never sees raw characters.',
            },
          ],
        },
        {
          title: 'Parsing builds a tree',
          chapter: 'syntax',
          body: [
            'The parser groups tokens into a <span class="term">syntax tree</span>. A recursive-descent parser is a set of mutually recursive functions, one per grammar rule: <code>parse_expression</code> calls <code>parse_term</code>, which calls <code>parse_factor</code>. The tree is the program’s structure with the punctuation removed.',
            'The tree is also the natural place for semantic checks: type mismatches, undeclared names, duplicate definitions. Many compilers lower the tree into an intermediate representation before optimization and code generation.',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              box('tokens', 'tokens', [-4.6, 0.3, 1.4], [2, 0.9, 1.4], 'blue'),
              cyl('parser', 'parser', [0, 2.2, 0], [2.2, 1, 2.2], 'violet'),
              sphere('root', 'root', [0, 4.2, -1.4], [1.2, 1.2, 1.2], 'green'),
              box('left', 'left', [-2.6, 3.2, -1.4], [1.4, 0.8, 1.2], 'mint'),
              box('right', 'right', [2.6, 3.2, -1.4], [1.4, 0.8, 1.2], 'orange'),
            ],
            links: [
              link('tokens', 'parser', 'consume'),
              link('parser', 'root', 'build'),
              link('root', 'left', 'child'),
              link('root', 'right', 'child'),
            ],
            flows: [flow(['tokens', 'parser', 'root'], 0.7, 'pkt'), flow(['root', 'left'], 0.4, 'pkt')],
          },
          callout: {
            kind: 'key',
            text: 'The AST is a <b>tree</b>, not a line-by-line rewrite. That is what makes transformations and optimizations possible.',
          },
          used: [
            {
              place: 'Clang recursive-descent parser',
              file: 'lib/Parse/Parser.cpp',
              lang: 'cpp',
              text: 'ExprResult Parser::ParseExpression() {\n  ExprResult LHS = ParseAssignmentExpression();\n  while (Tok.is(tok::comma)) {\n    ConsumeToken();\n    ExprResult RHS = ParseAssignmentExpression();\n    LHS = Actions.ActOnCommaExpr(Tok.getLocation(), LHS, RHS);\n  }\n  return LHS;\n}',
              note: 'Clang’s parser is a hand-written recursive-descent parser; each function returns an expression node.',
            },
          ],
        },
        {
          title: 'Codegen emits assembly',
          chapter: 'back end',
          body: [
            'The back end walks the tree (or an IR) and emits assembly: stack slots for locals, registers for temporaries, labels for branches. The register allocator decides which values live in registers and which are spilled to the stack. The result is a <code>.s</code> file that the assembler turns into an object file.',
            'The shell is the real build system: it runs the compiler, the assembler and the linker as separate processes, each with its own exit status. A compiler is not one program; it is a pipeline of small ones.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('ast', 'AST / IR', [-4.6, 3.4, -1.4], [1.9, 0.9, 1.5], 'violet'),
              cyl('regs', 'registers', [-1.4, 2.2, 0], [1.8, 0.9, 1.8], 'orange'),
              box('asm', 'assembly', [1.8, 3.2, -1.2], [2, 0.8, 1.2], 'sand'),
              box('obj', 'object.o', [4.6, 2.2, 0], [1.8, 0.9, 1.4], 'mint'),
              box('elf', 'a.out', [4.6, 0.2, 2.4], [1.8, 0.9, 1.4], 'green'),
            ],
            links: [
              link('ast', 'regs', 'allocate'),
              link('regs', 'asm', 'emit', { style: 'dashed' }),
              link('asm', 'obj', 'assemble'),
              link('obj', 'elf', 'link'),
            ],
            flows: [flow(['ast', 'regs', 'asm'], 0.8, 'bytes'), flow(['obj', 'elf'], 0.5, 'bytes')],
          },
          callout: {
            kind: 'tip',
            text: 'Read the assembly, not just the source. The gap between the two is where the real performance decisions live.',
          },
          used: [
            {
              place: 'LLVM code generation',
              file: 'llvm/lib/CodeGen/AsmPrinter/AsmPrinter.cpp',
              lang: 'cpp',
              text: 'void AsmPrinter::emitFunctionBody() {\n  /* ... emit labels, instructions, relocations ... */\n  for (const MachineBasicBlock &MBB : MF)\n    emitBasicBlock(MBB);\n}',
              note: 'LLVM lowers machine instructions and emits assembly; the assembler and linker are separate programs.',
            },
            {
              place: 'The shell pipeline',
              file: 'Makefile',
              lang: 'make',
              text: 'CC = gcc\nCFLAGS = -std=gnu11 -O2 -Wall\n\nhello: hello.o\n\t$(CC) $(CFLAGS) -o $@ $^\n\nhello.o: hello.c\n\t$(CC) $(CFLAGS) -c -o $@ $<',
              note: 'Each line is a separate process. The exit status of the compiler decides whether the next line runs.',
            },
          ],
        },
      ],
    },

    {
      id: 'container-process',
      title: 'A Container Is a Process',
      tags: ['namespaces', 'containers'],
      summary: 'clone, cgroups and overlayfs: the three kernel ideas behind every container.',
      goals: [
        'Name the namespaces a container can create.',
        'Explain what cgroups limit.',
        'Describe why an image is an overlay.',
      ],
      steps: [
        {
          title: 'clone() creates the boundary',
          chapter: 'namespaces',
          body: [
            'A container is not a virtual machine. It is a normal process started with <span class="term">clone</span> and a set of <span class="term">namespace</span> flags. The PID namespace gives it its own process tree; the mount namespace gives it its own filesystem view; the network namespace gives it its own interfaces and routing table.',
            'The kernel does the isolation; the container runtime just sets the flags, writes the cgroup and pivot_roots into the image. From the kernel’s point of view, a container is a process with a very specific set of credentials and limits.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('runtime', 'runc', [-4.6, 3.4, -1.4], [1.9, 0.9, 1.5], 'green'),
              cyl('clone', 'clone()', [0, 2.2, 0], [2, 1, 2], 'violet', { tags: ['CLONE_NEW*'] }),
              box('pid', 'pid ns', [-2.8, 0.3, 2.2], [1.5, 0.8, 1.3], 'blue'),
              box('mnt', 'mnt ns', [0, 0.3, 2.6], [1.5, 0.8, 1.3], 'mint'),
              box('net', 'net ns', [2.8, 0.3, 2.2], [1.5, 0.8, 1.3], 'orange'),
              box('proc', 'container process', [0, 4.2, -1.6], [2.4, 0.9, 1.4], 'sand'),
            ],
            links: [
              link('runtime', 'clone', 'flags'),
              link('clone', 'pid', 'new'),
              link('clone', 'mnt', 'new'),
              link('clone', 'net', 'new'),
              link('clone', 'proc', 'start'),
            ],
            flows: [flow(['runtime', 'clone', 'proc'], 0.7, 'create'), flow(['clone', 'net'], 0.4, 'create')],
          },
          callout: {
            kind: 'key',
            text: 'Namespaces control <b>what a process can see</b>. They do not, by themselves, limit CPU or memory — that is cgroups.',
          },
          used: [
            {
              place: 'runc container creation',
              file: 'libcontainer/container_linux.go',
              lang: 'go',
              text: 'func (c *linuxContainer) start(process *Process) error {\n\t/* ... */\n\tif err := c.createNamespaces(process); err != nil {\n\t\treturn err\n\t}\n\treturn c.parent.startContainer()\n}',
              note: 'runc sets namespaces, cgroups, capabilities and the root filesystem, then execs the container command.',
            },
            {
              place: 'Linux clone flags',
              file: 'include/uapi/linux/sched.h',
              lang: 'c',
              text: '#define CLONE_NEWPID   0x20000000\n#define CLONE_NEWNS    0x00020000\n#define CLONE_NEWUTS   0x04000000\n#define CLONE_NEWIPC   0x08000000\n#define CLONE_NEWUSER  0x10000000\n#define CLONE_NEWNET   0x40000000',
              note: 'These bits are the entire “container” mechanism from the kernel’s perspective.',
            },
          ],
        },
        {
          title: 'cgroups limit what it can use',
          chapter: 'resource control',
          body: [
            'Namespaces hide; cgroups <b>limit</b>. A cgroup is a set of processes with resource controllers attached: memory, CPU shares, I/O bandwidth, device access. The container runtime writes the limits to <code>/sys/fs/cgroup/...</code> and the kernel enforces them.',
            'This is why a container can be “limited to 512 MB” without any application change. The process still calls malloc; the cgroup memory controller decides when the allocator must reclaim or the OOM killer must fire.',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              box('proc', 'process', [-4.4, 3.4, -1.4], [1.9, 0.9, 1.5], 'green'),
              cyl('cg', 'cgroup', [0, 2.2, 0], [2.2, 1, 2.2], 'blue', { tags: ['memory', 'cpu'] }),
              box('mem', 'memory.max', [-2.6, 0.3, 2.2], [1.7, 0.8, 1.3], 'violet'),
              box('cpu', 'cpu.max', [0, 0.3, 2.6], [1.7, 0.8, 1.3], 'orange'),
              box('io', 'io.max', [2.6, 0.3, 2.2], [1.7, 0.8, 1.3], 'mint'),
            ],
            links: [
              link('proc', 'cg', 'attach'),
              link('cg', 'mem', 'enforce'),
              link('cg', 'cpu', 'throttle'),
              link('cg', 'io', 'limit'),
            ],
            flows: [flow(['proc', 'cg', 'mem'], 0.6, 'alloc'), flow(['cg', 'cpu'], 0.5, 'switch')],
          },
          callout: {
            kind: 'warn',
            text: 'A cgroup limit is enforced by the <b>kernel</b>, not the runtime. If the runtime dies, the limit stays until the cgroup is removed.',
          },
          used: [
            {
              place: 'cgroup v2 memory controller',
              file: 'mm/memcontrol.c',
              lang: 'c',
              text: 'static int mem_cgroup_charge(struct page *page, struct mm_struct *mm,\n\t\t\t\tunsigned int nr_pages)\n{\n\t/* ... find memcg, check limit ... */\n\tif (mem_cgroup_margin(memcg) < nr_pages)\n\t\t/* ... reclaim or OOM ... */\n}',
              note: 'Every page charge goes through the memory cgroup; the limit is checked in the kernel allocation path.',
            },
          ],
        },
        {
          title: 'The image is an overlay',
          chapter: 'filesystem layers',
          body: [
            'An image is a stack of read-only layers plus a writable top layer. <span class="term">overlayfs</span> presents them as one directory: a read hits the top layer first, a write triggers a <b>copy-up</b> into the writable layer. The container sees a normal filesystem; the host sees layers.',
            'This is why image size and startup time are about layers, not “the container”. A 50 MB image with a warm page cache starts almost instantly; a cold cache must read every layer.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              slab('upper', 'upper (rw)', [0, 3.6, -1.2], [7.6, 0.3, 4.4], 'orange', { tags: ['writable'] }),
              slab('lower2', 'layer 2', [0, 2.4, -1.2], [7.6, 0.3, 4.4], 'violet'),
              slab('lower1', 'layer 1', [0, 1.2, -1.2], [7.6, 0.3, 4.4], 'blue'),
              slab('merged', 'merged view', [0, 0.2, 2.6], [7.6, 0.3, 3], 'mint', { tags: ['container'] }),
              box('write', 'write', [4.8, 3.6, 1.4], [1.6, 0.8, 1.3], 'rust'),
            ],
            links: [
              link('lower1', 'lower2', 'lower'),
              link('lower2', 'upper', 'upper'),
              link('upper', 'merged', 'overlay'),
              link('write', 'upper', 'copy-up', { style: 'dashed' }),
            ],
            flows: [flow(['write', 'upper', 'merged'], 0.6, 'write'), flow(['lower1', 'lower2'], 0.4, 'read')],
          },
          callout: {
            kind: 'tip',
            text: 'Delete a file in a container and it is not gone from the image — overlayfs writes a <b>whiteout</b> in the upper layer.',
          },
          used: [
            {
              place: 'Linux overlayfs',
              file: 'fs/overlayfs/copy_up.c',
              lang: 'c',
              text: 'int ovl_copy_up(struct dentry *dentry)\n{\n\t/* ... copy lower file to upper ... */\n\terr = ovl_copy_up_start(dentry, lock, true);\n\tif (err)\n\t\tgoto out;\n\t/* ... mark copied up ... */\nout:\n\treturn err;\n}',
              note: 'The first write to a lower-layer file copies it into the upper layer; subsequent writes stay there.',
            },
          ],
        },
      ],
    },

    {
      id: 'log-pipeline',
      title: 'A Log Pipeline',
      tags: ['pipes', 'queues'],
      summary: 'From a write syscall to a durable log: pipes, queues and backpressure.',
      goals: [
        'Explain how a pipe moves bytes between processes.',
        'Describe why a queue smooths bursts.',
        'Recognize backpressure in a pipeline.',
      ],
      steps: [
        {
          title: 'A pipe is a kernel buffer',
          chapter: 'the pipe',
          body: [
            'A pipe is a pair of file descriptors connected by a kernel buffer. A write copies bytes into the buffer and wakes the reader; a read copies them out. If the buffer is full, the writer blocks (or gets EAGAIN); if it is empty, the reader blocks. The processes never share memory — the kernel is the intermediary.',
            'This is the original Unix pipeline: <code>producer | filter | consumer</code>. Each stage is a separate process with its own address space, and the pipe is the only contract between them.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('prod', 'producer', [-4.6, 0.3, 1.4], [1.9, 0.9, 1.5], 'green'),
              cyl('pipe', 'pipe buffer', [0, 2.2, 0], [2.2, 1, 2.2], 'blue', { tags: ['64 KB'] }),
              box('filter', 'grep', [0, 0.3, 2.6], [1.8, 0.9, 1.4], 'violet'),
              box('cons', 'consumer', [4.6, 0.3, 1.4], [1.9, 0.9, 1.5], 'orange'),
            ],
            links: [
              link('prod', 'pipe', 'write'),
              link('pipe', 'filter', 'read'),
              link('filter', 'pipe', 'write'),
              link('pipe', 'cons', 'read'),
            ],
            flows: [flow(['prod', 'pipe', 'filter'], 0.8, 'bytes'), flow(['filter', 'pipe', 'cons'], 0.6, 'bytes')],
          },
          callout: {
            kind: 'key',
            text: 'A pipe has a <b>fixed capacity</b>. When it fills, the writer blocks — that is flow control built into the kernel.',
          },
          used: [
            {
              place: 'Linux pipe implementation',
              file: 'fs/pipe.c',
              lang: 'c',
              text: 'static ssize_t\npipe_write(struct kiocb *iocb, struct iov_iter *from)\n{\n\tstruct pipe_inode_info *pipe = iocb->ki_filp->private_data;\n\t/* ... wait for buffer space ... */\n\tif (!pipe->readers)\n\t\treturn -EPIPE;\n\t/* ... copy into pipe->bufs ... */\n}',
              note: 'pipe_write blocks when the ring is full; pipe_read blocks when it is empty. The kernel is the queue.',
            },
          ],
        },
        {
          title: 'A queue smooths bursts',
          chapter: 'buffering',
          body: [
            'A pipe is a queue with a small capacity. A log pipeline usually adds a <b>broker</b> or an in-memory queue between producers and consumers so a slow consumer does not stop the producers. The queue absorbs bursts and lets each side run at its own rate.',
            'The trade-off is latency and memory. A queue that is too large hides problems; a queue that is too small causes drops or blocks. The right size is the burst you need to survive, not the average rate.',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              box('p1', 'producer 1', [-4.8, 3.4, -1.4], [1.7, 0.9, 1.4], 'green'),
              box('p2', 'producer 2', [-4.8, 0.3, 1.4], [1.7, 0.9, 1.4], 'green'),
              slab('queue', 'queue', [0, 1.8, 0], [7.6, 0.4, 4.4], 'blue', { tags: ['burst'] }),
              box('c1', 'consumer 1', [4.8, 3.4, -1.4], [1.7, 0.9, 1.4], 'orange'),
              box('c2', 'consumer 2', [4.8, 0.3, 1.4], [1.7, 0.9, 1.4], 'orange'),
            ],
            links: [
              link('p1', 'queue', 'append'),
              link('p2', 'queue', 'append'),
              link('queue', 'c1', 'poll'),
              link('queue', 'c2', 'poll'),
            ],
            flows: [flow(['p1', 'queue', 'c1'], 0.8, 'bytes'), flow(['p2', 'queue', 'c2'], 0.6, 'bytes')],
          },
          callout: {
            kind: 'warn',
            text: 'An unbounded queue is a <b>memory leak with extra steps</b>. Every queue needs a capacity and a policy for when it is full.',
          },
          used: [
            {
              place: 'systemd-journald',
              file: 'src/journal/journald-server.c',
              lang: 'c',
              text: 'static int server_dispatch_message(Manager *m, ...)\n{\n\t/* ... rate limit, queue, write ... */\n\tif (m->runtime_cache)\n\t\t/* ... */\n\treturn 0;\n}',
              note: 'journald queues and rate-limits log messages so a noisy service cannot starve the disk.',
            },
          ],
        },
        {
          title: 'Backpressure is a signal',
          chapter: 'flow control',
          body: [
            'When a consumer is slow, the queue fills, and the producer eventually blocks. That is <span class="term">backpressure</span>: the slow side pushes back on the fast side. It is a feature, not a failure — it prevents unbounded memory growth and data loss.',
            'In a distributed pipeline, backpressure becomes explicit: the broker exposes lag, the producer retries with backoff, or the consumer is scaled out. The mechanism changes; the principle does not.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('fast', 'fast producer', [-4.6, 3.4, -1.4], [2, 0.9, 1.5], 'green'),
              slab('queue', 'full queue', [0, 1.8, 0], [7.6, 0.4, 4.4], 'orange', { tags: ['full'] }),
              box('slow', 'slow consumer', [4.6, 0.3, 1.4], [2, 0.9, 1.5], 'rust'),
              box('block', 'blocked', [-4.6, 0.3, 1.4], [1.9, 0.9, 1.5], 'violet'),
            ],
            links: [
              link('fast', 'queue', 'write'),
              link('queue', 'slow', 'read'),
              link('queue', 'fast', 'backpressure', { style: 'dashed' }),
              link('fast', 'block', 'wait'),
            ],
            flows: [flow(['slow', 'queue'], 0.3, 'read'), flow(['queue', 'fast'], 0.3, 'sig')],
          },
          callout: {
            kind: 'key',
            text: 'Backpressure is the queue <b>refusing</b> to grow. Without it, the producer outruns the consumer until memory runs out.',
          },
          used: [
            {
              place: 'Apache Kafka producer',
              file: 'clients/src/main/java/org/apache/kafka/clients/producer/internals/Sender.java',
              lang: 'java',
              text: 'void run() {\n  while (true) {\n    RecordAccumulator.ReadyCheckResult result = accumulator.ready(cluster, now);\n    /* ... drain, send, retry ... */\n    if (result.unknownLeadersExist) { /* ... */ }\n  }\n}',
              note: 'Kafka’s producer buffers records and applies backpressure when the buffer is full or the broker is slow.',
            },
          ],
        },
      ],
    },

    {
      id: 'audio-thread',
      title: 'A Real-Time Audio Thread',
      tags: ['scheduling', 'real-time'],
      summary: 'Why audio glitches are scheduling bugs: deadlines, priorities and lock-free rings.',
      goals: [
        'Explain the audio callback deadline.',
        'Contrast SCHED_OTHER with SCHED_FIFO.',
        'Describe why the audio thread avoids locks.',
      ],
      steps: [
        {
          title: 'The deadline is the callback',
          chapter: 'the audio graph',
          body: [
            'An audio device consumes samples at a fixed rate — 48,000 frames per second. The driver calls the application’s callback when it needs the next buffer, typically every few milliseconds. The callback must fill that buffer <b>before the deadline</b>; a late callback is an audible glitch.',
            'The callback is not a normal function. It runs with a hard deadline, must not allocate, must not take a lock that another thread might hold, and must not write to a terminal. The audio graph is a real-time scheduler with a period measured in milliseconds.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('dev', 'audio device', [-4.6, 0.3, 1.4], [2, 0.9, 1.5], 'violet', { tags: ['48 kHz'] }),
              cyl('cb', 'callback', [0, 2.2, 0], [2.2, 1, 2.2], 'orange', { tags: ['5 ms'] }),
              box('graph', 'audio graph', [0, 0.3, 2.6], [2.2, 0.9, 1.5], 'green'),
              box('late', 'late!', [4.6, 3.4, -1.4], [1.8, 0.9, 1.4], 'rust', { tags: ['glitch'] }),
            ],
            links: [
              link('dev', 'cb', 'fill'),
              link('cb', 'graph', 'process'),
              link('graph', 'cb', 'samples'),
              link('cb', 'late', 'miss', { style: 'dashed' }),
            ],
            flows: [flow(['dev', 'cb', 'graph'], 0.9, 'read'), flow(['graph', 'cb'], 0.7, 'write')],
          },
          callout: {
            kind: 'warn',
            text: 'A single late callback is a <b>click</b>. A persistently late callback is a dropout. The deadline is the specification.',
          },
          used: [
            {
              place: 'JACK audio callback',
              file: 'common/JackEngine.cpp',
              lang: 'cpp',
              text: 'Jack::JackEngine::ProcessGraph(JackClient* client)\n{\n  /* ... run the graph ... */\n  for (auto it = client->graph.begin(); it != client->graph.end(); ++it)\n    (*it)->Process();\n}',
              note: 'JACK runs a callback for every period; the graph must complete inside the buffer duration.',
            },
          ],
        },
        {
          title: 'SCHED_FIFO beats the scheduler',
          chapter: 'priority',
          body: [
            'A normal thread runs under <span class="term">SCHED_OTHER</span>: the scheduler timeslices it and may preempt it at any moment. An audio thread usually runs under <span class="term">SCHED_FIFO</span> or <span class="term">SCHED_RR</span>, which gives it a static priority and lets it run until it blocks or finishes the period.',
            'Real-time priority is a privilege. If the audio thread spins or sleeps too long, it can starve the rest of the system. That is why the audio thread is kept short and why the rest of the application communicates with it through lock-free queues.',
          ],
          scene: {
            cam: [12, 9.5, 14], target: [0, 0.4, 0],
            entities: [
              cyl('sched', 'scheduler', [0, 2.2, 0], [2.2, 1, 2.2], 'blue'),
              box('audio', 'audio (FIFO)', [-3, 0.3, 2], [2, 0.9, 1.5], 'orange', { tags: ['priority 80'] }),
              box('ui', 'UI (OTHER)', [0, 0.3, 2.6], [1.9, 0.9, 1.5], 'green'),
              box('worker', 'worker (OTHER)', [3, 0.3, 2], [1.9, 0.9, 1.5], 'violet'),
            ],
            links: [
              link('sched', 'audio', 'run'),
              link('sched', 'ui', 'timeslice', { style: 'dashed' }),
              link('sched', 'worker', 'timeslice', { style: 'dashed' }),
              link('audio', 'ui', 'lock-free', { style: 'dashed' }),
            ],
            flows: [flow(['sched', 'audio'], 0.8, 'run'), flow(['sched', 'ui'], 0.4, 'switch')],
          },
          callout: {
            kind: 'key',
            text: 'SCHED_FIFO does not make the thread faster; it makes the scheduler <b>stop preempting it</b>. That is a different guarantee.',
          },
          used: [
            {
              place: 'PipeWire real-time thread',
              file: 'src/daemon/daemon-config.c',
              lang: 'c',
              text: 'static void update_rt_priority(PipeWireDaemon *d)\n{\n\t/* ... set round-trip latency ... */\n\tpw_properties_set(d->properties, PW_KEY_RT_PRIORITY, "80");\n}',
              note: 'PipeWire runs its graph under a real-time policy and tunes the period to the device latency.',
            },
          ],
        },
        {
          title: 'Lock-free rings avoid the kernel',
          chapter: 'shared memory',
          body: [
            'The audio thread cannot afford a futex or a mutex. Instead, the application and the audio thread share a <b>ring buffer</b> in memory: the producer writes, the consumer reads, and two atomic indices coordinate them. No syscall, no lock, no scheduler involvement on the fast path.',
            'The ring is single-producer/single-consumer by design. Multiple producers need a more complex algorithm — or a lock, which is exactly what the audio thread is trying to avoid.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.5, 0],
            entities: [
              box('app', 'application', [-4.6, 3.4, -1.4], [2, 0.9, 1.5], 'green'),
              torus('ring', 'lock-free ring', [0, 2, 0], [2.6, 0.8, 2.6], 'violet', { tags: ['SPSC'] }),
              box('audio', 'audio thread', [4.6, 3.4, -1.4], [2, 0.9, 1.5], 'orange'),
              box('idx', 'head / tail', [0, 0.2, 2.8], [2.4, 0.8, 1.3], 'blue', { tags: ['atomic'] }),
            ],
            links: [
              link('app', 'ring', 'write'),
              link('ring', 'audio', 'read'),
              link('ring', 'idx', 'update', { style: 'dashed' }),
              link('idx', 'app', 'load', { style: 'dashed' }),
            ],
            flows: [flow(['app', 'ring', 'audio'], 0.8, 'write'), flow(['audio', 'ring'], 0.6, 'read')],
          },
          callout: {
            kind: 'tip',
            text: 'The ring is the <b>only</b> shared state. If you add a second producer, you have changed the algorithm.',
          },
          used: [
            {
              place: 'Linux kfifo',
              file: 'lib/kfifo.c',
              lang: 'c',
              text: 'unsigned int kfifo_in(struct kfifo *fifo, const void *from,\n\t\tunsigned int len)\n{\n\tunsigned int l;\n\t/* ... copy into the ring ... */\n\tl = min(len, fifo->size - fifo->in);\n\tmemcpy(fifo->buffer + fifo->in, from, l);\n\t/* ... */\n\treturn len;\n}',
              note: 'kfifo is the kernel’s lock-free ring; the same SPSC pattern is used in audio and networking.',
            },
          ],
        },
      ],
    },
  ],
};