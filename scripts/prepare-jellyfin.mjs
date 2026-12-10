import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { access, cp, mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'linux' || process.arch !== 'x64') throw new Error('Prepare the Jellyfin runtime on Linux x86-64.');
const project = fileURLToPath(new URL('../', import.meta.url));
const runtime = join(project, 'vendor', 'jellyfin-runtime');
const cache = resolve(process.env.JELLYFIN_ARCHIVE_CACHE || join(project, '.cache', 'jellyfin'));
const assets = [
    {
        url: 'https://repo.jellyfin.org/files/server/linux/stable/v12.4/amd64/jellyfin_12.4-amd64.tar.xz',
        hash: '29831bfda5699018d1d3058085c6b837fb31da34b5eab3c98259aa12da80375f',
        output: null,
    },
    {
        url: 'https://github.com/jellyfin/jellyfin-ffmpeg/releases/download/v8.1.3-2/jellyfin-ffmpeg_8.1.3-2_portable_linux64-gpl.tar.xz',
        hash: '1df84d04c4322902dba81c290508cdf3d89524d210b9fe03154bea6c4e3bfbb6',
        output: 'ffmpeg',
    },
];
const serverSource = {
    url: 'https://codeload.github.com/jellyfin/jellyfin/tar.gz/refs/tags/v12.4',
    name: 'jellyfin-source-v12.4.tar.gz',
    hash: '6a7c08811cabe6cd3f3ea5fc953f4b082f22ad40b7525f6cf44a786a4c7346ef',
};
const playbackReporting = {
    url: 'https://github.com/jellyfin/jellyfin-plugin-playbackreporting/releases/download/v19/playback-reporting_19.0.0.0.zip',
    hash: '6599f6d84406e170a176d5177ddea04af682ddb2f34fe9424392f2a81a511180',
};

async function verify(file, expected) {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(file)) hash.update(chunk);
    if (hash.digest('hex') !== expected) throw new Error(`SHA-256 mismatch: ${file}`);
}
function run(tool, args, cwd) {
    const result = spawnSync(tool, args, { cwd, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${tool} exited with ${result.status ?? result.signal}`);
}

async function getArchive({ url, hash, name = basename(url), mirrors = [] }) {
    const archive = join(cache, name);
    try {
        await verify(archive, hash);
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        const download = await mkdtemp(join(cache, '.download-'));
        const partial = join(download, name);
        try {
            const flags = ['--fail', '--silent', '--show-error', '--location', '--retry', '2', '--connect-timeout', '15', '--max-time', '180', '--output', partial];
            const sources = [url, ...mirrors];
            for (const [index, source] of sources.entries()) {
                try {
                    run('curl', [...flags, source]);
                    break;
                } catch (error) {
                    if (index === sources.length - 1) throw new Error(`Could not download ${name} from ${source}`, { cause: error });
                }
            }
            await verify(partial, hash);
            await rename(partial, archive);
        } finally {
            await rm(download, { force: true, recursive: true });
        }
    }
    return archive;
}

async function applyDopameAdaptations(destination) {
    const source = await mkdtemp(join(cache, '.jellyfin-source-'));
    try {
        run('tar', ['-xzf', await getArchive(serverSource), '--strip-components=1', '-C', source]);
        run('patch', ['-p1', '--batch', '--forward', '-i', join(project, 'scripts', 'jellyfin-12.4-dopame.patch')], source);
        for (const [path, name] of [
            ['src/Jellyfin.LiveTv', 'Jellyfin.LiveTv'],
            ['Emby.Server.Implementations', 'Emby.Server.Implementations'],
        ]) {
            // Jellyfin's release uses the major version as the SDK-generated assembly version.
            run('dotnet', ['build', `${path}/${name}.csproj`, '--configuration', 'Release', '--nologo', '-p:Version=12'], source);
            await cp(join(source, path, 'bin', 'Release', 'net10.0', `${name}.dll`), join(destination, `${name}.dll`));
        }
    } finally {
        await rm(source, { force: true, recursive: true });
    }
    const catalog = join(destination, 'dopame-plugins');
    await mkdir(catalog);
    await cp(join(project, 'scripts', 'jellyfin-plugin-manifest.json'), join(catalog, 'manifest.json'));
    await cp(await getArchive(playbackReporting), join(catalog, basename(playbackReporting.url)));
}

async function installLinuxLibraries(destination) {
    const bundles = JSON.parse(await readFile(join(project, 'scripts', 'jellyfin-linux-libraries.json'), 'utf8'));
    const server = join(destination, 'jellyfin');
    const libraries = join(server, 'linux-libs');
    const notices = join(destination, 'licenses', 'ubuntu');
    await mkdir(libraries, { recursive: true });
    await mkdir(notices, { recursive: true });
    for (const [path, hash, names] of bundles) {
        const source = await mkdtemp(join(cache, '.jellyfin-library-'));
        try {
            const archive = await getArchive({
                url: 'https://archive.ubuntu.com/ubuntu/' + path,
                mirrors: [
                    'https://security.ubuntu.com/ubuntu/' + path,
                    'https://launchpad.net/ubuntu/+archive/primary/+files/' + basename(path),
                ],
                hash,
            });
            run('dpkg-deb', ['-x', archive, source]);
            for (const name of names) {
                const location = await realpath(join(source, 'lib/x86_64-linux-gnu', name)).catch((error) => {
                    if (error.code !== 'ENOENT') throw error;
                    return realpath(join(source, 'usr/lib/x86_64-linux-gnu', name));
                });
                await cp(location, join(name === 'ld-linux-x86-64.so.2' ? server : libraries, name));
            }
            const packageName = basename(path).split('_')[0];
            // The GCC runtime packages both point to the notice in gcc-12-base.
            if (packageName !== 'libgcc-s1' && packageName !== 'libstdc++6') {
                const copyright = await readFile(join(source, 'usr/share/doc', packageName, 'copyright'));
                await writeFile(join(notices, packageName + '.txt'), copyright);
            }
        } finally {
            await rm(source, { force: true, recursive: true });
        }
    }
    for (const name of ['ffmpeg', 'ffprobe']) {
        const tool = join(destination, 'ffmpeg', name);
        await rename(tool, tool + '.bin');
        const launcher = [
            '#!/bin/sh',
            'tools_dir=${0%/*}',
            'server_dir="$tools_dir/../jellyfin"',
            'exec "$server_dir/ld-linux-x86-64.so.2" --library-path "$server_dir/linux-libs" "$tools_dir/' + name + '.bin" "$@"',
            '',
        ].join('\n');
        await writeFile(tool, launcher, { mode: 0o755 });
    }
}

await mkdir(cache, { recursive: true });
await mkdir(dirname(runtime), { recursive: true });
const staging = await mkdtemp(join(dirname(runtime), '.jellyfin-runtime-'));
try {
    for (const asset of assets) {
        const archive = await getArchive(asset);
        const { output } = asset;
        const destination = output ? join(staging, output) : staging;
        await mkdir(destination, { recursive: true });
        run('tar', ['-xJf', archive, '-C', destination]);
    }
    await applyDopameAdaptations(join(staging, 'jellyfin'));
    await cp(join(project, 'licenses'), join(staging, 'licenses'), { recursive: true });
    await installLinuxLibraries(staging);
    for (const file of ['jellyfin/jellyfin', 'jellyfin/jellyfin-web/index.html', 'ffmpeg/ffmpeg', 'ffmpeg/ffprobe']) {
        await access(join(staging, file));
    }
    await writeFile(join(staging, 'versions.json'), JSON.stringify({ server: '12.4', ffmpeg: '8.1.3-2' }) + '\n');
    await rm(runtime, { force: true, recursive: true });
    await rename(staging, runtime);
} finally {
    await rm(staging, { force: true, recursive: true });
}
console.log('Prepared Jellyfin 12.4 and Jellyfin FFmpeg 8.1.3-2.');
