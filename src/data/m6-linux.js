import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 06 — LINUX FROM SCRATCH
   The userland half: shells, signals, permissions, pipes and the TTY.
   ========================================================================== */

export const m6 = {
  id: 'linux',
  num: 6,
  title: 'Linux From Scratch',
  tone: 'sand',
  color: '#a4824e',
  blurb: 'The other half of the machine: a shell that forks, a signal that interrupts, a permission bit that decides, and a pipe that connects.',
  lessons: [
    {
      id: 'shell-is-a-program',
      title: 'The Shell Is a Program',
      tags: ['shell', 'processes'],
      summary: 'A loop of fork, exec and wait — and the PATH lookup that makes it feel like magic.',
      goals: [
        'Write a loop that reads a line and runs it.',
        'Explain how the shell finds the program to execute.',
        'Show why <code>exit</code> is a builtin and <code>ls</code> is not.',
      ],
      steps: [
        {
          title: 'Read, fork, exec, wait',
          chapter: 'loop',
          body: [
            'A shell is a program with a loop: print a prompt, read a line, split it into words, <code>fork</code>, in the child <code>exec</code> the command, in the parent <code>wait</code> for it, repeat. That is the whole shell. Everything else is parsing, quoting, globbing and builtins.',
            'The child is a copy of the shell. It has the same open files, the same environment, the same working directory. <code>exec</code> replaces its memory with the new program but keeps the file descriptors — which is exactly what redirection needs.',
            'The parent waits, so the shell does not print a new prompt until the command finishes. Job control is what happens when you stop waiting and keep the child around.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('shell', 'shell', [-5.6, 0.9, 0], [2.2, 1.2, 2.2], 'sand'),
              box('read', 'read line', [-2.6, 0.9, 0], [2, 1.1, 2], 'green'),
              box('fork', 'fork', [0.4, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('child', 'child', [3.4, 0.9, 0], [1.8, 1.1, 1.8], 'blue'),
              box('exec', 'exec ls', [6.2, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
              box('wait', 'wait', [3.4, 3.2, 0], [2, 1, 2], 'pink'),
            ],
            links: [link('shell', 'read', 'loop'), link('read', 'fork', 'split'), link('fork', 'child', 'copy'), link('child', 'exec', 'replace'), link('shell', 'wait', 'then')],
            flows: [flow(['shell', 'read', 'fork', 'child', 'exec'], 0.6, 'run')],
          },
          code: [
            {
              file: 'sh.c',
              lang: 'c',
              text: `int main(void) {
    char *line = 0;
    for (;;) {
        printf("$ ");
        line = read_line(stdin);
        if (!line) break;

        char **argv = split(line);
        pid_t pid = fork();
        if (pid == 0) {
            execvp(argv[0], argv);
            perror("exec");
            _exit(127);
        }
        int status;
        waitpid(pid, &status, 0);
        free(argv);
    }
    return 0;
}`,
            },
          ],
          callout: {
            kind: 'note',
            text: '<code>cd</code> must be a builtin: a child process cannot change its parent’s working directory. The same is true of <code>export</code>, <code>umask</code> and <code>exit</code>.',
          },
        },
        {
          title: 'PATH is a list of directories',
          chapter: 'path',
          body: [
            'When you type <code>ls</code>, the shell does not know where <code>ls</code> is. It takes <code>PATH</code>, splits it on colons, and tries each directory in order: <code>/usr/local/bin/ls</code>, then <code>/usr/bin/ls</code>. The first executable it finds wins.',
            'That is why a directory earlier in <code>PATH</code> can shadow a system binary, and why <code>./script</code> is required to run something in the current directory: <code>.</code> is usually not in <code>PATH</code>, on purpose.',
            'The shell also caches the lookup in a hash table, which is why <code>hash -r</code> exists after you install a new version of a command.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('cmd', 'ls', [-5.6, 0.9, 0], [1.8, 1.1, 1.8], 'sand'),
              slab('path', 'PATH', [-2.4, 0.9, 0], [2.6, 1.6, 2.2], 'violet'),
              box('d1', '/usr/local/bin', [1.2, 1.8, 0], [2.4, 1, 2], 'green'),
              box('d2', '/usr/bin', [1.2, 0.6, 0], [2.4, 1, 2], 'blue'),
              box('hit', 'found', [4.6, 1.8, 0], [1.8, 1.1, 1.8], 'orange'),
            ],
            links: [link('cmd', 'path', 'lookup'), link('path', 'd1', 'try'), link('d1', 'hit', 'miss'), link('d2', 'hit', 'hit')],
            flows: [flow(['cmd', 'path', 'd1', 'hit'], 0.5, 'lookup')],
          },
          commands: [
            { cmd: 'echo $PATH', out: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin' },
            { cmd: 'type -a ls', out: 'ls is /usr/bin/ls' },
            { cmd: 'which -a python3', out: '/usr/local/bin/python3\n/usr/bin/python3' },
          ],
        },
        {
          title: 'Exit codes and the parent',
          chapter: 'status',
          body: [
            'Every process exits with an 8-bit status. The parent reads it with <code>wait</code> and gets a word that encodes both the exit code and whether the process was killed by a signal. <code>$?</code> is the low byte of that word.',
            'The convention is 0 for success, non-zero for failure, and specific ranges for specific meanings: 126 for “found but not executable”, 127 for “not found”, 128+n for “killed by signal n”.',
            'A shell script is a program that composes programs, and the exit status is its only return value. <code>set -e</code> turns any non-zero status into an abort, which is how a script stops at the first failure.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('ls', 'ls', [-5.2, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              box('status', 'status 0', [-2.2, 0.9, 0], [2, 1.1, 2], 'sand'),
              box('wait', 'wait', [0.8, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('q', '$?', [3.6, 0.9, 0], [1.6, 1, 1.6], 'violet'),
              box('sig', 'signal', [3.6, 3.1, 0], [2, 1, 2], 'pink'),
            ],
            links: [link('ls', 'status', 'exits'), link('status', 'wait', 'collected'), link('wait', 'q', 'sets'), link('sig', 'q', '128+n', { style: 'dashed' })],
            flows: [],
          },
          commands: [
            { cmd: 'ls /definitely-not-here; echo $?', out: 'ls: cannot access "/definitely-not-here": No such file or directory\n2' },
            { cmd: 'sh -c "exit 42"; echo $?', out: '42' },
          ],
        },
      ],
    },

    {
      id: 'signals-jobs',
      title: 'Signals and Job Control',
      tags: ['signals', 'tty'],
      summary: 'Asynchronous events, the foreground process group, and what Ctrl-C really does.',
      goals: [
        'List the default action of a signal.',
        'Explain the foreground process group of a TTY.',
        'Implement <code>jobs</code>, <code>fg</code> and <code>Ctrl-Z</code>.',
      ],
      steps: [
        {
          title: 'A signal is a number',
          chapter: 'signals',
          body: [
            'A <span class="term">signal</span> is a small integer with a default action: terminate, stop, continue, ignore, or dump core. <code>SIGINT</code> (2) terminates, <code>SIGSTOP</code> (19) stops, <code>SIGCONT</code> (18) continues, <code>SIGCHLD</code> (17) is ignored by default.',
            'A process can install a <span class="term">handler</span> with <code>sigaction</code>. The handler runs on the process’s normal stack, after the kernel saves the interrupted context, and the interrupted code resumes when the handler returns.',
            'Signals are not queued. If a second <code>SIGINT</code> arrives while the first is pending, the process still gets one. That is why <code>sigaction</code> has a mask: block the signal you are handling so you do not re-enter the handler.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('src', 'Ctrl-C', [-5.6, 0.9, 0], [2, 1.1, 2], 'pink'),
              box('tty', 'tty driver', [-2.6, 0.9, 0], [2.2, 1.2, 2.2], 'orange'),
              box('proc', 'process', [0.6, 0.9, 0], [2, 1.1, 2], 'green'),
              box('handler', 'handler', [3.8, 0.9, 0], [2, 1.1, 2], 'violet'),
              box('resume', 'resume', [3.8, 3.2, 0], [2, 1, 2], 'blue'),
            ],
            links: [link('src', 'tty', '0x03'), link('tty', 'proc', 'SIGINT'), link('proc', 'handler', 'deliver'), link('handler', 'resume', 'return')],
            flows: [flow(['src', 'tty', 'proc', 'handler'], 0.7, 'sig')],
          },
          internals: {
            title: 'Signals worth knowing',
            rows: [
              ['1 SIGHUP', 'terminal closed — terminate'],
              ['2 SIGINT', 'Ctrl-C — terminate'],
              ['3 SIGQUIT', 'Ctrl-\\ — core dump'],
              ['9 SIGKILL', 'cannot be caught — terminate'],
              ['15 SIGTERM', 'the polite kill'],
              ['17 SIGCHLD', 'a child changed state'],
              ['18 SIGCONT', 'resume a stopped process'],
              ['19 SIGSTOP', 'cannot be caught — stop'],
            ],
            note: '<code>kill -9</code> is not “force quit”; it is “the kernel removes the process, no cleanup”.',
          },
        },
        {
          title: 'The foreground group',
          chapter: 'tty',
          body: [
            'A <span class="term">process group</span> is a set of processes that share a group id, usually the pipeline or command you just ran. The TTY has exactly one <span class="term">foreground group</span>: the one that may read from the keyboard and receive <code>Ctrl-C</code>.',
            'When you run <code>sleep 100</code>, the shell puts the child in a new group, makes it the foreground group, and waits. <code>Ctrl-Z</code> sends <code>SIGTSTP</code> to that group; the shell then takes back the terminal, reports the job as stopped, and prints a prompt.',
            '<code>fg</code> reverses it: give the terminal back to the group and send <code>SIGCONT</code>. <code>bg</code> sends <code>SIGCONT</code> without the terminal, so the process runs but cannot read input.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('tty', 'TTY', [-5.6, 0.9, 0], [2, 1.1, 2], 'orange'),
              slab('fg', 'foreground group', [-2.2, 0.9, 0], [2.8, 1.6, 2.4], 'green'),
              box('job1', 'sleep 100', [-2.2, 1.8, 0], [2, 1, 2], 'green'),
              box('shell', 'shell', [2, 0.9, 0], [2, 1.1, 2], 'sand'),
              box('stop', 'SIGTSTP', [2, 3.2, 0], [2.2, 1, 2], 'pink'),
              box('bg', 'background', [5, 0.9, 0], [2, 1.1, 2], 'blue'),
            ],
            links: [link('tty', 'fg', 'is'), link('stop', 'job1', 'stops'), link('shell', 'bg', 'cont', { style: 'dashed' })],
            flows: [flow(['stop', 'job1'], 0.6, 'sig')],
          },
          commands: [
            { cmd: 'sleep 100 &', out: '[1] 4321' },
            { cmd: 'jobs -l', out: '[1]+  Stopped                 sleep 100\n[2]   Running                 sleep 200 &' },
            { cmd: 'ps -o pid,pgid,tpgid,stat,comm -p $$', out: '    PID  PGID TPGID STAT COMMAND\n   1234   1234   5678 Ss   bash' },
          ],
        },
        {
          title: 'Reaping and orphans',
          chapter: 'reaping',
          body: [
            'When a child exits it becomes a zombie until the parent calls <code>wait</code>. If the parent dies first, the child is reparented to <code>init</code> (pid 1), which reaps it. That is why zombies normally do not accumulate — and why a process that does not reap is a bug.',
            'A <code>SIGCHLD</code> handler is the usual fix: it calls <code>waitpid(-1, &status, WNOHANG)</code> in a loop until there are no more children. The <code>WNOHANG</code> flag is what keeps the handler from blocking.',
            'The subtlety is that <code>wait</code> can be interrupted by another signal, so the loop must handle <code>EINTR</code>. This is the kind of detail that makes signal-driven code hard to get right.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('parent', 'parent', [-5.2, 0.9, 0], [2, 1.1, 2], 'sand'),
              box('child', 'child', [-2.2, 0.9, 0], [2, 1.1, 2], 'green'),
              box('zombie', 'zombie', [0.8, 0.9, 0], [2, 1.1, 2], 'pink'),
              box('init', 'init', [3.8, 0.9, 0], [2, 1.1, 2], 'orange'),
              box('wait', 'waitpid', [0.8, 3.2, 0], [2.2, 1, 2], 'violet'),
            ],
            links: [link('child', 'zombie', 'exits'), link('parent', 'wait', 'calls'), link('wait', 'zombie', 'reaps'), link('init', 'zombie', 'if orphan', { style: 'dashed' })],
            flows: [flow(['child', 'zombie'], 0.5, 'reap'), flow(['wait', 'zombie'], 0.3, 'reap')],
          },
          code: [
            {
              file: 'reap.c',
              lang: 'c',
              text: `static void on_sigchld(int sig) {
    (void)sig;
    int saved = errno;
    for (;;) {
        int status;
        pid_t p = waitpid(-1, &status, WNOHANG);
        if (p <= 0) break;          /* 0 = none, -1 = ECHILD/EINTR */
    }
    errno = saved;
}

int main(void) {
    struct sigaction sa = { .sa_handler = on_sigchld };
    sigemptyset(&sa.sa_mask);
    sa.sa_flags = SA_RESTART | SA_NOCLDSTOP;
    sigaction(SIGCHLD, &sa, 0);
    /* … */
}`,
            },
          ],
        },
      ],
    },

    {
      id: 'permissions',
      title: 'Users, Permissions and setuid',
      tags: ['security', 'users'],
      summary: 'Three bits, three ids, and the one bit that lets a program act as someone else.',
      goals: [
        'Decode <code>-rwxr-xr--</code> into bits.',
        'Explain real, effective and saved uid.',
        'Describe why <code>/etc/passwd</code> is world-readable.',
      ],
      steps: [
        {
          title: 'Three bits, three classes',
          chapter: 'bits',
          body: [
            'Every file has a <span class="term">mode</span>: nine permission bits plus a file type. The bits are grouped into owner, group and other, and each group has read, write and execute. Directories use the same bits with a different meaning: read lets you list, execute lets you traverse.',
            'The kernel checks the bits against the process’s <span class="term">effective uid</span>, then its groups, then “other”. Root (uid 0) bypasses the check for read and write, but not for execute — a file needs at least one execute bit for root to run it.',
            'The mode is stored in the inode, which is why <code>chmod</code> does not change the file’s contents and why a hard link shares the mode with every other name.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              slab('mode', 'mode · 0644', [-5, 0.9, 0], [2.6, 2, 2.6], 'violet'),
              box('owner', 'owner rw-', [-5, 2.2, 0], [2.2, 0.8, 2.2], 'green'),
              box('group', 'group r--', [-5, 1.2, 0], [2.2, 0.8, 2.2], 'orange'),
              box('other', 'other r--', [-5, 0.2, 0], [2.2, 0.8, 2.2], 'blue'),
              box('check', 'permission check', [0.4, 0.9, 0], [2.6, 1.3, 2.6], 'pink'),
              box('ok', 'allow / deny', [4.4, 0.9, 0], [2.2, 1.1, 2.2], 'sand'),
            ],
            links: [link('mode', 'check', 'bits'), link('check', 'ok', 'result')],
            flows: [],
          },
          internals: {
            title: 'Decoding a mode',
            rows: [
              ['-rw-r--r--', 'regular file, 644'],
              ['drwxr-xr-x', 'directory, 755'],
              ['-rwsr-xr-x', 'setuid, 4755'],
              ['-rwxrwxrwt', 'sticky + 777, 1777'],
              ['crw-rw-rw-', 'character device'],
              ['lrwxrwxrwx', 'symlink — the mode is ignored'],
            ],
            note: 'The leading character is the file type, not a permission.',
          },
          commands: [
            { cmd: 'stat -c "%A %a %U:%G %n" /bin/ls /etc/passwd /tmp', out: '-rwxr-xr-x 755 root:root /bin/ls\n-rw-r--r-- 644 root:root /etc/passwd\ndrwxrwxrwt 1777 root:root /tmp' },
          ],
        },
        {
          title: 'Real, effective, saved',
          chapter: 'uids',
          body: [
            'A process has three user ids. The <span class="term">real uid</span> is who invoked it. The <span class="term">effective uid</span> is what the kernel checks. The <span class="term">saved uid</span> is a slot the program can swap back to, which is how a setuid program drops privileges and regains them.',
            'A <span class="term">setuid</span> binary has bit 4 in its mode. When anyone runs it, the effective uid becomes the file’s owner — usually root. That is how <code>passwd</code> writes <code>/etc/shadow</code> and how <code>ping</code> opens a raw socket.',
            'The danger is that the program now runs with more privilege than the user, so any bug in it is a privilege escalation. The rule is: get the job done, then drop privileges permanently.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('user', 'you · uid 1000', [-5.4, 0.9, 0], [2.4, 1.2, 2.4], 'green'),
              box('passwd', 'passwd · setuid', [-2, 0.9, 0], [2.6, 1.3, 2.6], 'orange'),
              box('root', 'euid 0', [1.4, 0.9, 0], [2, 1.1, 2], 'pink'),
              box('shadow', '/etc/shadow', [4.4, 0.9, 0], [2.4, 1.2, 2.4], 'violet'),
              box('drop', 'drop to 1000', [1.4, 3.2, 0], [2.4, 1, 2.4], 'blue'),
            ],
            links: [link('user', 'passwd', 'exec'), link('passwd', 'root', 'euid'), link('root', 'shadow', 'write'), link('root', 'drop', 'setuid()', { style: 'dashed' })],
            flows: [flow(['user', 'passwd', 'root', 'shadow'], 0.5, 'setuid')],
          },
          callout: {
            kind: 'warn',
            text: 'Never write a setuid shell script. The kernel ignores the setuid bit on scripts, and a setuid <code>/bin/sh</code> is a full root shell for everyone.',
          },
          commands: [
            { cmd: 'ls -l /usr/bin/passwd /usr/bin/sudo', out: '-rwsr-xr-x 1 root root 68208 /usr/bin/passwd\n-rwsr-xr-x 1 root root 232416 /usr/bin/sudo' },
          ],
        },
        {
          title: 'Why /etc/passwd is readable',
          chapter: 'design',
          body: [
            '<code>/etc/passwd</code> is world-readable because every program needs to map a uid to a name — <code>ls</code>, <code>ps</code>, <code>mail</code>. The password hash used to live there too, which is why the file was a target.',
            'The fix was <code>/etc/shadow</code>, readable only by root, with the hashes moved out. The passwd file kept the names and lost the secrets. That is the whole design of privilege separation: give each piece of data the narrowest audience that still works.',
            'The same pattern appears everywhere: <code>/proc</code> hides other users’ memory maps, <code>ptrace</code> requires a relationship between tracer and tracee, and <code>unshare</code> requires privilege. The default is deny, with a specific reason to allow.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('passwd', '/etc/passwd · 644', [-5.2, 0.9, 0], [2.8, 1.3, 2.8], 'green'),
              box('shadow', '/etc/shadow · 600', [-1.4, 0.9, 0], [2.8, 1.3, 2.8], 'pink'),
              box('ls', 'ls', [2.4, 0.9, 0], [1.8, 1.1, 1.8], 'sand'),
              box('root', 'root', [5.2, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
              box('hash', 'hash moved', [-1.4, 3.2, 0], [2.4, 1, 2.4], 'orange'),
            ],
            links: [link('ls', 'passwd', 'reads'), link('root', 'shadow', 'reads'), link('hash', 'shadow', 'lives in', { style: 'dashed' })],
            flows: [],
          },
          commands: [
            { cmd: 'ls -l /etc/passwd /etc/shadow', out: '-rw-r--r-- 1 root root 2847 /etc/passwd\n-rw-r----- 1 root shadow 1123 /etc/shadow' },
            { cmd: 'getent passwd 0', out: 'root:x:0:0:root:/root:/bin/bash' },
          ],
        },
      ],
    },

    {
      id: 'pipes-fds',
      title: 'Pipes, Descriptors and the TTY',
      tags: ['ipc', 'tty'],
      summary: 'A file descriptor is a number; a pipe is two of them; the TTY is the thing that makes it feel interactive.',
      goals: [
        'Explain what <code>dup2</code> does to a descriptor table.',
        'Implement a pipeline with <code>pipe</code> and <code>fork</code>.',
        'Describe the canonical mode of a TTY.',
      ],
      steps: [
        {
          title: 'Descriptors are indices',
          chapter: 'fds',
          body: [
            'A <span class="term">file descriptor</span> is an index into a per-process table. Each entry points to a <code>file</code> object with an offset, flags and the VFS operations. <code>open</code> returns the lowest free index; <code>close</code> clears it.',
            '<code>dup</code> copies an entry; <code>dup2(old, new)</code> closes <code>new</code> and points it at the same <code>file</code>. The two descriptors share the offset, which is why <code>dup2</code> is how redirection works.',
            '0, 1 and 2 are stdin, stdout and stderr by convention, not by law. A program that closes them and opens a file will find its file at 0 — which is why daemons explicitly <code>open("/dev/null")</code> and <code>dup2</code> it onto all three.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              slab('table', 'fd table', [-4.6, 0.9, 0], [2.2, 2.2, 2.4], 'violet'),
              box('f0', '0 stdin', [-4.6, 2.2, 0], [1.8, 0.7, 1.8], 'green'),
              box('f1', '1 stdout', [-4.6, 1.3, 0], [1.8, 0.7, 1.8], 'orange'),
              box('f2', '2 stderr', [-4.6, 0.4, 0], [1.8, 0.7, 1.8], 'pink'),
              box('tty', 'TTY', [-1.2, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('file', 'file', [2.2, 0.9, 0], [2, 1.1, 2], 'sand'),
              box('dup2', 'dup2', [4.8, 0.9, 0], [1.8, 1.1, 1.8], 'mint'),
            ],
            links: [link('f0', 'tty', '→'), link('f1', 'tty', '→'), link('f2', 'tty', '→'), link('dup2', 'file', 'redirect')],
            flows: [],
          },
          code: [
            {
              file: 'redirect.c',
              lang: 'c',
              text: `int fd = open("out.txt", O_WRONLY | O_CREAT | O_TRUNC, 0644);
dup2(fd, 1);            /* stdout now points at out.txt */
close(fd);              /* the extra descriptor is not needed */

printf("this goes into the file\\n");

/* the classic daemon setup */
int null = open("/dev/null", O_RDWR);
dup2(null, 0);
dup2(null, 1);
dup2(null, 2);
if (null > 2) close(null);`,
            },
          ],
          internals: {
            title: 'What fork shares',
            rows: [
              ['fd table', 'copied — both processes have the same descriptors'],
              ['open file description', '<b>shared</b> — same offset, same flags'],
              ['cwd / root', 'shared'],
              ['memory', 'copy-on-write'],
              ['pending signals', 'cleared in the child'],
            ],
            note: 'Two descriptors from <code>dup</code> share an offset; two descriptors from a second <code>open</code> do not.',
          },
        },
        {
          title: 'A pipeline in twenty lines',
          chapter: 'pipe',
          body: [
            '<code>pipe(fds)</code> returns two descriptors: <code>fds[0]</code> is the read end, <code>fds[1]</code> the write end. Data written to the write end appears on the read end, in order, with a bounded buffer (64 KB on Linux).',
            'A pipeline of two commands is: create the pipe, <code>fork</code> twice, in the first child <code>dup2</code> the write end onto 1, in the second <code>dup2</code> the read end onto 0, close the unused ends, <code>exec</code> each command, and <code>wait</code> for both.',
            'The details that bite: close the write end in the parent and in the second child, or the reader never sees EOF. Ignore <code>SIGPIPE</code> or the shell dies when the reader exits early.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('sh', 'shell', [-5.8, 0.9, 0], [1.8, 1.1, 1.8], 'sand'),
              box('p1', 'ps', [-3.2, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              slab('pipe', 'pipe · 64 KB', [0, 0.9, 0], [2.6, 1.2, 2], 'blue'),
              box('p2', 'grep', [3.2, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('out', 'stdout', [5.8, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
            ],
            links: [link('sh', 'p1', 'fork'), link('p1', 'pipe', 'write'), link('pipe', 'p2', 'read'), link('p2', 'out', 'write')],
            flows: [flow(['p1', 'pipe', 'p2'], 1.1, 'bytes')],
          },
          code: [
            {
              file: 'pipeline.c',
              lang: 'c',
              text: `int fds[2];
pipe(fds);

if (fork() == 0) {                 /* child 1: ps */
    dup2(fds[1], 1);
    close(fds[0]); close(fds[1]);
    execlp("ps", "ps", "aux", NULL);
    _exit(127);
}

if (fork() == 0) {                 /* child 2: grep */
    dup2(fds[0], 0);
    close(fds[0]); close(fds[1]);
    execlp("grep", "grep", "--color=auto", "bash", NULL);
    _exit(127);
}

close(fds[0]); close(fds[1]);      /* the parent needs neither */
int status;
wait(&status);
wait(&status);`,
            },
          ],
          commands: [
            { cmd: 'ps aux | grep bash | head -3', out: 'root  1  0.0  0.1 168420 11252 ?  Ss  Dec 01  0:03 /sbin/init\nyou  4321  0.0  0.0 12345 3456 pts/0  Ss  09:14  0:00 bash' },
          ],
        },
        {
          title: 'The TTY is a driver',
          chapter: 'tty',
          body: [
            'A <span class="term">TTY</span> is a character device with a line discipline. In canonical mode it buffers input until a newline, echoes characters, handles erase and kill, and turns <code>Ctrl-C</code> into <code>SIGINT</code> for the foreground group.',
            'The shell puts the terminal in canonical mode and the program inherits it. <code>vim</code> switches to raw mode with an <code>ioctl</code>, reads single keystrokes, and restores the old settings on exit — which is why a crashed <code>vim</code> leaves your terminal unusable and <code>reset</code> fixes it.',
            'The TTY is also where the window size lives. The kernel sends <code>SIGWINCH</code> to the foreground group when the size changes, and <code>top</code> redraws.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('kbd', 'keyboard', [-5.6, 0.9, 0], [2, 1.1, 2], 'green'),
              slab('tty', 'tty · line discipline', [-2.2, 0.9, 0], [3, 1.8, 2.6], 'orange'),
              box('buf', 'line buffer', [1.4, 0.9, 0], [2.2, 1.2, 2.2], 'blue'),
              box('proc', 'cat', [4.4, 0.9, 0], [1.8, 1.1, 1.8], 'violet'),
              box('screen', 'screen', [1.4, 3.2, 0], [2.4, 1, 2], 'sand'),
            ],
            links: [link('kbd', 'tty', 'bytes'), link('tty', 'buf', 'canonical'), link('buf', 'proc', 'read'), link('tty', 'screen', 'echo')],
            flows: [flow(['kbd', 'tty', 'buf', 'proc'], 0.7, 'line')],
          },
          commands: [
            { cmd: 'tty', out: '/dev/pts/0' },
            { cmd: 'stty size', out: '40 120' },
            { cmd: 'cat < /dev/tty', out: '(waits for a line, echoes it back)' },
          ],
          callout: {
            kind: 'tip',
            text: 'Try it: <code>cat</code> then type. In canonical mode nothing appears until you press Enter — the TTY is holding your keystrokes.',
          },
        },
      ],
    },
  ],
};