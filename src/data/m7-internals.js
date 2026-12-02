import { box, cyl, slab, sphere, link, flow } from './scene-helpers.js';

/* ==========================================================================
   MODULE 07 — LINUX INTERNALS
   How the real system boots, loads code, and isolates workloads.
   ========================================================================== */

export const m7 = {
  id: 'internals',
  num: 7,
  title: 'Linux Internals',
  tone: 'pink',
  color: '#d9577a',
  blurb: 'The same ideas at distribution scale: initramfs, systemd, modules, namespaces and cgroups.',
  lessons: [
    {
      id: 'booting-linux',
      title: 'Booting Linux',
      tags: ['boot', 'systemd'],
      summary: 'Firmware → bootloader → kernel → initramfs → /sbin/init → units, in that order and no other.',
      goals: [
        'Follow the hand-off from firmware to <code>init</code>.',
        'Explain what the initramfs is for.',
        'Read a systemd unit and a boot log.',
      ],
      steps: [
        {
          title: 'The chain of custody',
          chapter: 'chain',
          body: [
            'The firmware finds a bootloader, the bootloader loads a kernel and an <span class="term">initramfs</span>, and the kernel unpacks the initramfs into a root filesystem in RAM. It then runs <code>/init</code> from that archive, which mounts the real root and hands over to <code>/sbin/init</code>.',
            'The initramfs exists because the real root may be on a device the kernel cannot reach yet: an encrypted volume, a RAID array, a network share. The archive carries the drivers and the scripts that unlock or assemble it.',
            'The kernel command line is the bootloader’s message to the kernel: <code>root=/dev/sda1</code>, <code>quiet</code>, <code>console=ttyS0</code>. It is a text file in <code>/proc/cmdline</code>, and it is the first thing to read when a boot fails.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('fw', 'firmware', [-5.8, 0.9, 0], [1.8, 1.1, 1.8], 'sand'),
              box('grub', 'GRUB', [-3.2, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              box('k', 'kernel', [-0.6, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('initrd', 'initramfs', [2, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('init', '/sbin/init', [4.8, 0.9, 0], [2, 1.1, 2], 'violet'),
              box('units', 'systemd units', [4.8, 3.2, 0], [2.6, 1, 2.4], 'pink'),
            ],
            links: [link('fw', 'grub', 'boot'), link('grub', 'k', 'load'), link('k', 'initrd', 'unpack'), link('initrd', 'init', 'switch_root'), link('init', 'units', 'start')],
            flows: [flow(['fw', 'grub', 'k', 'initrd', 'init'], 0.45, 'boot')],
          },
          commands: [
            { cmd: 'cat /proc/cmdline', out: 'BOOT_IMAGE=/boot/vmlinuz-6.1.0 root=UUID=8f2a-… ro quiet splash' },
            { cmd: 'systemd-analyze', out: 'Startup finished in 3.221s (kernel) + 12.884s (userspace) = 16.105s\ngraphical.target reached after 12.871s in userspace' },
          ],
        },
        {
          title: 'The initramfs',
          chapter: 'initrd',
          body: [
            'The initramfs is a <span class="term">cpio</span> archive, optionally compressed, that the kernel unpacks into <code>rootfs</code> — a tmpfs. It contains a minimal userland: <code>/init</code>, a shell, <code>modprobe</code>, and the modules needed to find the real root.',
            'Its <code>/init</code> is a script, not a binary. It mounts <code>/proc</code>, <code>/sys</code> and <code>/dev</code>, loads the storage driver, finds the root device by UUID, mounts it, and then <code>exec</code>s the real init with <code>switch_root</code>.',
            'The archive is small — a few megabytes — and it is rebuilt whenever the kernel or the storage configuration changes. <code>update-initramfs</code> and <code>dracut</code> are the tools that do it.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              slab('rootfs', 'rootfs · tmpfs', [-4.8, 0.9, 0], [3, 2, 3], 'violet'),
              box('init', '/init', [-4.8, 1.8, 0], [2, 1, 2], 'green'),
              box('mod', 'modprobe', [-1.4, 0.9, 0], [2, 1.1, 2], 'orange'),
              box('dev', '/dev/sda2', [1.6, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('real', 'real root', [4.6, 0.9, 0], [2, 1.1, 2], 'pink'),
            ],
            links: [link('init', 'mod', 'loads'), link('mod', 'dev', 'finds'), link('dev', 'real', 'mounts'), link('real', 'init', 'switch_root', { style: 'dashed' })],
            flows: [flow(['init', 'mod', 'dev', 'real'], 0.5, 'boot')],
          },
          commands: [
            { cmd: 'lsinitramfs /boot/initrd.img-6.1.0 | head -8', out: 'usr/bin/kmod\nusr/lib/modules\ninit\nusr/lib/udev/rules.d\nusr/bin/udevadm' },
            { cmd: 'file /boot/initrd.img-6.1.0', out: '/boot/initrd.img-6.1.0: ASCII cpio archive (SVR4 with no CRC)' },
          ],
        },
        {
          title: 'Units and targets',
          chapter: 'systemd',
          body: [
            'systemd starts <span class="term">units</span>: services, sockets, mounts, timers. A unit is a text file describing dependencies (<code>After=</code>, <code>Requires=</code>, <code>Wants=</code>) and how to start the thing (<code>ExecStart=</code>).',
            '<span class="term">Targets</span> are units that group other units. <code>multi-user.target</code> is the normal boot; <code>graphical.target</code> adds the display server. The default target is a symlink in <code>/etc/systemd/system</code>.',
            'The log is the second half of debugging a boot. <code>journalctl -b</code> shows this boot’s messages, <code>-p err</code> filters to errors, and <code>systemctl --failed</code> lists units that did not start.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('multi', 'multi-user.target', [-5.4, 0.9, 0], [2.8, 1.3, 2.8], 'pink'),
              box('svc', 'sshd.service', [-1.6, 1.8, 0], [2.4, 1.2, 2.4], 'green'),
              box('sck', 'sshd.socket', [-1.6, 0.4, 0], [2.4, 1.2, 2.4], 'blue'),
              box('mnt', 'home.mount', [1.8, 1.8, 0], [2.2, 1.2, 2.2], 'orange'),
              box('tmr', 'logrotate.timer', [1.8, 0.4, 0], [2.4, 1.2, 2.4], 'violet'),
              box('graph', 'graphical.target', [5.2, 0.9, 0], [2.4, 1.2, 2.4], 'sand'),
            ],
            links: [link('multi', 'svc', 'wants'), link('multi', 'sck', 'wants'), link('multi', 'mnt', 'requires'), link('multi', 'tmr', 'wants'), link('multi', 'graph', 'conflicts', { style: 'dashed' })],
            flows: [],
          },
          commands: [
            { cmd: 'systemctl --failed', out: '0 loaded units listed.' },
            { cmd: 'journalctl -b -p err --no-pager | tail -5', out: 'Dec 02 09:14:01 host kernel: usb 1-1: device descriptor read/64, error -110\nDec 02 09:14:02 host systemd[1]: Failed to start LSB: Start cups.' },
          ],
        },
      ],
    },

    {
      id: 'modules-sysfs',
      title: 'Modules, /sys and udev',
      tags: ['modules', 'sysfs'],
      summary: 'The kernel is not one binary: it is a core plus loadable code, described by files in /sys.',
      goals: [
        'Load and unload a module and see it in <code>/proc/modules</code>.',
        'Read a device’s state from <code>/sys</code>.',
        'Explain what udev does with a <code>uevent</code>.',
      ],
      steps: [
        {
          title: 'Loading code at runtime',
          chapter: 'modules',
          body: [
            'A <span class="term">module</span> is an ELF object with a relocation table and a signature. <code>insmod</code> asks the kernel to map it, resolve its symbols against the running kernel, and call its <code>init_module</code> function. <code>rmmod</code> calls <code>cleanup_module</code> and unmaps it.',
            'Modules must match the kernel’s <span class="term">vermagic</span> — a string with the version, the compiler and the configuration. A mismatch is refused, because the struct layouts may differ. That is why you rebuild modules after a kernel upgrade.',
            'The module list is in <code>/proc/modules</code>, and the dependency graph is in <code>/lib/modules/$(uname -r)/modules.dep</code>, built by <code>depmod</code>.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('core', 'kernel core', [-5.4, 0.9, 0], [2.6, 1.3, 2.6], 'orange'),
              box('insmod', 'insmod', [-2, 0.9, 0], [1.8, 1.1, 1.8], 'green'),
              box('mod', 'ext4.ko', [0.8, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('sym', 'symbol table', [3.6, 0.9, 0], [2.4, 1.2, 2.4], 'violet'),
              box('list', '/proc/modules', [3.6, 3.2, 0], [2.6, 1, 2.4], 'sand'),
            ],
            links: [link('insmod', 'mod', 'load'), link('mod', 'sym', 'resolve'), link('sym', 'core', 'bind'), link('mod', 'list', 'appears in')],
            flows: [flow(['insmod', 'mod', 'sym'], 0.6, 'load')],
          },
          commands: [
            { cmd: 'lsmod | head -4', out: 'Module                  Size  Used by\next4                  1234567  1\ncrc16                  16384  1 ext4' },
            { cmd: 'modinfo ext4 | head -4', out: 'filename:       /lib/modules/6.1.0/kernel/fs/ext4/ext4.ko\nlicense:        GPL\nvermagic:       6.1.0 SMP preempt mod_unload modversions' },
            { cmd: 'sudo insmod ./hello.ko && dmesg | tail -1', out: '[12345.678] hello: loaded, the answer is 42' },
          ],
        },
        {
          title: 'sysfs is a filesystem of state',
          chapter: 'sysfs',
          body: [
            '<code>/sys</code> is a synthetic filesystem: every file is a kernel variable. Reading <code>/sys/class/net/eth0/address</code> calls a kernel function that returns the MAC; writing <code>/sys/class/net/eth0/mtu</code> changes it.',
            'The hierarchy mirrors the device model: <code>/sys/devices</code> is the real tree, and <code>/sys/class</code>, <code>/sys/bus</code> and <code>/sys/block</code> are views of it. A device’s <code>uevent</code> file is what udev reads.',
            'The rule for writing to sysfs is that the value must be a single number or string, and the write must be atomic. That is why you cannot <code>echo</code> a whole config file into a sysfs attribute.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              slab('sys', '/sys', [-4.8, 0.9, 0], [3, 2, 3], 'violet'),
              box('net', 'class/net/eth0', [-4.8, 1.8, 0], [2.6, 1, 2.4], 'green'),
              box('dev', 'devices/pci0000:00', [-1.2, 0.9, 0], [2.6, 1.2, 2.6], 'orange'),
              box('attr', 'address / mtu', [2, 0.9, 0], [2.2, 1.1, 2.2], 'blue'),
              box('uevent', 'uevent', [4.8, 0.9, 0], [2, 1.1, 2], 'pink'),
            ],
            links: [link('sys', 'net', 'view'), link('dev', 'net', 'backs'), link('net', 'attr', 'files'), link('attr', 'uevent', 'emits', { style: 'dashed' })],
            flows: [],
          },
          commands: [
            { cmd: 'cat /sys/class/net/eth0/address', out: '02:42:ac:11:00:02' },
            { cmd: 'cat /sys/block/sda/queue/rotational', out: '0' },
            { cmd: 'udevadm monitor --udev', out: 'KERNEL[12345.678] add /devices/pci0000:00/0000:00:1f.2/block/sda (block)' },
          ],
        },
        {
          title: 'udev and the uevent',
          chapter: 'udev',
          body: [
            'When the kernel sees a device, it emits a <span class="term">uevent</span>: a set of key=value lines describing the device. <code>systemd-udevd</code> listens, matches the event against rules in <code>/etc/udev/rules.d</code>, and applies them: create a <code>/dev</code> node, set permissions, run a script.',
            'The rules are how a USB stick gets a stable name, how a keyboard gets the right layout, and how a disk gets a symlink by serial number. <code>udevadm info</code> and <code>udevadm test</code> are the debugging tools.',
            'The important idea is that the kernel describes and userspace decides. The kernel does not know what a “disk by label” is; udev does.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('k', 'kernel', [-5.6, 0.9, 0], [1.8, 1.1, 1.8], 'orange'),
              box('uevent', 'uevent', [-3, 0.9, 0], [2, 1.1, 2], 'pink'),
              box('udevd', 'systemd-udevd', [-0.4, 0.9, 0], [2.4, 1.2, 2.4], 'violet'),
              box('rules', 'rules.d', [2.4, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('node', '/dev/sdb', [5.2, 0.9, 0], [2, 1.1, 2], 'green'),
            ],
            links: [link('k', 'uevent', 'emits'), link('uevent', 'udevd', 'delivers'), link('udevd', 'rules', 'matches'), link('rules', 'node', 'creates')],
            flows: [flow(['k', 'uevent', 'udevd', 'rules', 'node'], 0.5, 'uevent')],
          },
          commands: [
            { cmd: 'udevadm info -q property -n /dev/sda | head -4', out: 'DEVPATH=/devices/pci0000:00/0000:00:1f.2/ata1/host0/target0:0:0/0:0:0:0/block/sda\nDEVNAME=/dev/sda\nDEVTYPE=disk' },
            { cmd: 'ls -l /dev/disk/by-id | head -3', out: 'lrwxrwxrwx 1 root root 9 Dec  2 09:14 ata-QEMU_HARDDISK_QM00001 -> ../../sda' },
          ],
        },
      ],
    },

    {
      id: 'namespaces-cgroups',
      title: 'Namespaces, cgroups and Containers',
      tags: ['containers', 'isolation'],
      summary: 'A container is not a virtual machine: it is a process with a private view of the kernel’s tables.',
      goals: [
        'Name the six namespaces and what each hides.',
        'Explain what a cgroup limits.',
        'Trace <code>docker run</code> to <code>clone</code> flags.',
      ],
      steps: [
        {
          title: 'Namespaces are views',
          chapter: 'namespaces',
          body: [
            'A <span class="term">namespace</span> wraps a global kernel resource so that a process sees a private copy. The <span class="term">mount</span> namespace changes the filesystem tree; the <span class="term">PID</span> namespace gives the process its own pid 1; the <span class="term">network</span> namespace gives it its own interfaces and routing table.',
            'There are six: mount, PID, network, IPC, UTS (hostname) and user. A process can be in a different namespace for each. <code>clone</code> with the <code>CLONE_NEW*</code> flags creates new ones; <code>setns</code> joins existing ones.',
            'Namespaces do not limit resources. They change what a process can <em>see</em>. A process in a PID namespace still uses the same CPU and memory as everyone else — which is where cgroups come in.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              slab('host', 'host namespaces', [-5.4, 0.9, 0], [3, 2.4, 3], 'sand'),
              slab('c1', 'container A', [-1.4, 1.7, 0], [2.6, 1.4, 2.4], 'green'),
              slab('c2', 'container B', [-1.4, 0.3, 0], [2.6, 1.4, 2.4], 'blue'),
              box('p1', 'pid 1', [-1.4, 1.7, 0], [1.6, 0.8, 1.6], 'green'),
              box('p2', 'pid 1', [-1.4, 0.3, 0], [1.6, 0.8, 1.6], 'blue'),
              box('net', 'net ns', [2.6, 0.9, 0], [2.2, 1.1, 2.2], 'violet'),
            ],
            links: [link('host', 'c1', 'clone'), link('host', 'c2', 'clone'), link('c1', 'net', 'own', { style: 'dashed' }), link('c2', 'net', 'own', { style: 'dashed' })],
            flows: [],
          },
          internals: {
            title: 'The six namespaces',
            rows: [
              ['mnt', 'mount points, <code>CLONE_NEWNS</code>'],
              ['pid', 'process ids, <code>CLONE_NEWPID</code>'],
              ['net', 'interfaces, routes, <code>CLONE_NEWNET</code>'],
              ['ipc', 'shared memory, semaphores, <code>CLONE_NEWIPC</code>'],
              ['uts', 'hostname, <code>CLONE_NEWUTS</code>'],
              ['user', 'uid/gid mapping, <code>CLONE_NEWUSER</code>'],
            ],
            note: 'Namespaces are <b>visibility</b>; cgroups are <b>limits</b>. Containers use both.',
          },
        },
        {
          title: 'cgroups are limits',
          chapter: 'cgroups',
          body: [
            'A <span class="term">cgroup</span> is a group of processes with resource limits: CPU shares, memory ceiling, I/O bandwidth, device access. The limits are enforced by the kernel, not by the container runtime.',
            'The <span class="term">memory</span> controller is the one that makes containers safe: when the group exceeds its limit, the kernel’s OOM killer picks a victim <em>inside the group</em>. Without cgroups, a container could exhaust the host.',
            'The interface is a directory tree in <code>/sys/fs/cgroup</code>. Creating a directory creates a group; writing a pid to <code>cgroup.procs</code> adds a process; writing a number to <code>memory.max</code> sets the limit.',
          ],
          scene: {
            cam: [12, 8, 13], target: [0, 0.9, 0],
            entities: [
              box('host', 'host · 16 GB', [-5.6, 0.9, 0], [2.4, 1.2, 2.4], 'sand'),
              slab('cg', 'cgroup · memory.max', [-2, 0.9, 0], [3, 1.8, 2.6], 'violet'),
              box('a', 'process A', [1.4, 1.6, 0], [1.8, 1, 1.8], 'green'),
              box('b', 'process B', [1.4, 0.4, 0], [1.8, 1, 1.8], 'blue'),
              box('oom', 'OOM kill', [4.4, 0.9, 0], [2, 1.1, 2], 'pink'),
            ],
            links: [link('host', 'cg', 'carve out'), link('a', 'cg', 'in'), link('b', 'cg', 'in'), link('cg', 'oom', 'over limit')],
            flows: [],
          },
          commands: [
            { cmd: 'cat /sys/fs/cgroup/memory.max', out: 'max' },
            { cmd: 'systemd-cgls | head -6', out: 'Control group /:\n-.slice\n├─1234 /sbin/init\n├─2345 /usr/sbin/sshd -D' },
            { cmd: 'docker run --memory=512m --cpus=1.5 alpine sleep 60', out: '(container starts with a 512 MB ceiling)' },
          ],
        },
        {
          title: 'What docker run actually does',
          chapter: 'runtime',
          body: [
            '<code>docker run</code> pulls layers, assembles a root filesystem with overlayfs, creates the namespaces, sets the cgroup limits, drops capabilities, and calls <code>clone</code> with the flags. The container is a process on the host, visible in <code>ps</code>.',
            'The image is a set of tar layers plus a config. overlayfs stacks them: the lower layers are read-only, the top layer is the container’s writable space. Deleting the container deletes the top layer.',
            'The security boundary is the namespaces plus cgroups plus <span class="term">capabilities</span> plus seccomp. It is not a VM: a kernel bug is a host bug. That is why gVisor and Firecracker exist.',
          ],
          scene: {
            cam: [12, 9, 14], target: [0, 0.9, 0],
            entities: [
              box('img', 'image layers', [-5.6, 0.9, 0], [2.4, 1.3, 2.4], 'sand'),
              slab('ovl', 'overlayfs', [-2.4, 0.9, 0], [2.6, 1.8, 2.6], 'violet'),
              box('ns', 'namespaces', [0.8, 0.9, 0], [2.2, 1.2, 2.2], 'green'),
              box('cg', 'cgroups', [3.6, 0.9, 0], [2, 1.1, 2], 'blue'),
              box('proc', 'process', [6.2, 0.9, 0], [2, 1.1, 2], 'pink'),
            ],
            links: [link('img', 'ovl', 'stack'), link('ovl', 'ns', 'rootfs'), link('ns', 'cg', 'limits'), link('cg', 'proc', 'runs')],
            flows: [flow(['img', 'ovl', 'ns', 'cg', 'proc'], 0.45, 'run')],
          },
          commands: [
            { cmd: 'ps -o pid,ppid,cmd -C sleep | head -3', out: '    PID    PPID CMD\n   5678    4321 sleep 60' },
            { cmd: 'cat /proc/5678/cgroup', out: '0::/system.slice/docker-abc123.scope' },
          ],
          callout: {
            kind: 'key',
            text: 'A container is a <b>process</b> with a private view and a budget. Nothing more, nothing less.',
          },
        },
      ],
    },
  ],
};