import { spawn } from 'node:child_process';
import { mkdir, stat, statfs, writeFile } from 'node:fs/promises';
import { get } from 'node:http';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProxy } from './proxy.js';

const runtime = fileURLToPath(new URL('../../vendor/jellyfin-runtime/', import.meta.url));
const tmpfs = 0x01021994;
const socketDir = process.env.ACDE_APP_SOCKETS;
const defaultData = process.env.ACDE_APP_DATA;

if (!socketDir || !isAbsolute(socketDir) || !defaultData || !isAbsolute(defaultData)) {
    throw new Error('Jellyfin needs ACDE_APP_SOCKETS and ACDE_APP_DATA from acdev.');
}

const privateFolder = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'acde', 'files', 'jellyfin');
const privateData = join(privateFolder, 'server');
await mkdir(defaultData, { recursive: true });
const existingStore = await stat(privateData).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
});
let dataRoot = join(defaultData, 'server');
if (existingStore?.isDirectory() || (await statfs(defaultData)).type === tmpfs) {
    if ((await statfs(privateFolder)).type === tmpfs) throw new Error('Jellyfin needs persistent app storage.');
    dataRoot = privateData;
}

const dataDir = join(dataRoot, 'data');
const configDir = join(dataRoot, 'config');
const cacheDir = join(dataRoot, 'cache');
const logDir = join(dataRoot, 'log');
for (const folder of [dataDir, configDir, cacheDir, logDir]) {
    await mkdir(folder, { recursive: true, mode: 0o700 });
}
await writeFile(join(configDir, 'network.xml'), `<?xml version="1.0" encoding="utf-8"?>
<NetworkConfiguration>
  <EnableIPv4>false</EnableIPv4>
  <EnableIPv6>false</EnableIPv6>
  <EnableRemoteAccess>false</EnableRemoteAccess>
  <AutoDiscovery>false</AutoDiscovery>
</NetworkConfiguration>
`, { flag: 'wx', mode: 0o600 }).catch((error) => {
    if (error.code !== 'EEXIST') throw error;
});

const socketPath = join(socketDir, 'jf.sock');
const jellyfinDirectory = join(runtime, 'jellyfin');
const nativeLibraries = join(jellyfinDirectory, 'linux-libs');
const jellyfin = spawn(join(jellyfinDirectory, 'ld-linux-x86-64.so.2'), [
    '--library-path', nativeLibraries, join(jellyfinDirectory, 'jellyfin'),
    '--service', '--nonetchange', '--datadir', dataDir,
    '--configdir', configDir, '--cachedir', cacheDir, '--logdir', logDir,
    '--webdir', join(runtime, 'jellyfin', 'jellyfin-web'),
    '--ffmpeg', join(runtime, 'ffmpeg', 'ffmpeg'),
], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
        ...process.env,
        JELLYFIN_Kestrel__Socket: 'true',
        JELLYFIN_Kestrel__SocketPath: socketPath,
        JELLYFIN_Kestrel__SocketPermissions: '0600',
    },
});

let ready = false;
let stopping = false;
let probing = false;
const proxy = createProxy({ socketPath }, { isReady: () => ready });
proxy.listen(Number(process.env.PORT || 3000));
const timer = setInterval(() => {
    if (probing || ready) return;
    probing = true;
    const probe = get({ socketPath, path: '/System/Info/Public' }, (res) => {
        let info = '';
        res.setEncoding('utf8');
        res.on('data', (part) => info += part);
        res.on('end', () => {
            try {
                ready = res.statusCode === 200 && typeof JSON.parse(info).StartupWizardCompleted === 'boolean';
            } catch {
                ready = false;
            }
        });
    });
    probe.setTimeout(3000, () => probe.destroy());
    probe.on('error', () => {});
    probe.on('close', () => { probing = false; });
}, 1000);
timer.unref();

jellyfin.on('error', (error) => {
    console.error('Cannot start Jellyfin:', error);
    process.exitCode = 1;
    proxy.close();
});
jellyfin.on('exit', (code, signal) => {
    if (!stopping) {
        ready = false;
        console.error('Jellyfin exited:', code ?? signal);
        process.exit(1);
    }
});
for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, () => {
        stopping = true;
        clearInterval(timer);
        proxy.close();
        jellyfin.kill('SIGTERM');
    });
}
