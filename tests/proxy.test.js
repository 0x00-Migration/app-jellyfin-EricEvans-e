import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createProxy } from '../src/backend/proxy.js';

test('loads Dopame styles and input selection before the upstream client', async (t) => {
    const html = '<!doctype html><html><head><title>Jellyfin</title></head><body>Original content</body></html>';
    const upstream = createServer((req, res) => {
        res.writeHead(200, { 'content-type': 'text/html', 'content-length': Buffer.byteLength(html) });
        res.end(html);
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');
    const origin = `http://127.0.0.1:${proxy.address().port}`;

    const response = await fetch(origin + '/web/index.html');
    const document = await response.text();
    assert.match(document, /<head>[^]*dopame-compat\.css[^]*dopame-compat\.js[^]*<script type="module">[^]*acde:actions[^]*play_movie_at[^]*Original content/);
    const scriptBodies = [...document.matchAll(/<script type="module">([^]*?)<\/script>/g)];
    const windowObject = { location: { origin: 'http://acde.local' }, fetch };
    const downloadScript = scriptBodies[1][1];
    assert.ok(downloadScript.startsWith("import { fs } from 'acde:fs';"));
    new Function('document', 'window', 'fs', downloadScript.slice(downloadScript.indexOf('\n')))({}, windowObject, { openWrite() {} });
    assert.equal(typeof windowObject.dopameDownloadMedia, 'function');
    const stylesheet = await fetch(origin + '/web/dopame-compat.css');
    assert.match(stylesheet.headers.get('content-type'), /^text\/css/);
    const stylesheetText = await stylesheet.text();
    assert.match(stylesheetText, /\.backgroundContainer/);
    assert.match(stylesheetText, /\.dopame-library-tools-dialog/);
    assert.match(stylesheetText, /\.folderAccess input\.emby-checkbox\s*\{[^}]*opacity:\s*1/);
    assert.match(stylesheetText, /input\.emby-checkbox\.chkEnableAllFolders\s*,/);
    assert.match(stylesheetText, /\.folderAccess \.checkboxOutline\s*\{[^}]*pointer-events:\s*none/);
    assert.match(stylesheetText, /input\.chkEnableAllFolders ~ \.checkboxOutline/);
    const script = await fetch(origin + '/web/dopame-compat.js');
    assert.match(script.headers.get('content-type'), /javascript/);
    assert.match(await script.text(), /setSelectionRange/);
    assert.equal(await (await fetch(origin + '/System/Info/Public')).text(), html);
});

test('injects both library tools into the Jellyfin page', async (t) => {
    const html = '<!doctype html><html><head></head><body></body></html>';
    const upstream = createServer((_req, res) => {
        res.writeHead(200, { 'content-type': 'text/html', 'content-length': Buffer.byteLength(html) });
        res.end(html);
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');

    const document = await (await fetch('http://127.0.0.1:' + proxy.address().port + '/web/index.html')).text();
    const module = [...document.matchAll(new RegExp('<script type="module">([^]*?)</script>', 'g'))][1][1];
    assert.ok(module.startsWith("import { fs } from 'acde:fs';"));
    assert.match(module, /dopameInstallLibraryTools/);
    const script = await (await fetch('http://127.0.0.1:' + proxy.address().port + '/web/dopame-compat.js')).text();
    assert.match(script, /watch-time/);
    assert.match(script, /library-export/);
    new Function(script);
});
test('adds Back to the right end of the bottom video controls and uses Jellyfin navigation', async (t) => {
    const template = '<div class="videoOsdBottom"><div class="buttons"><button class="btnFullscreen hide autoSize">Full</button> </div></div>';
    const controller = 'e.querySelector(".btnPause").addEventListener("click",(function(){y.f.playPause(j)}))';
    const upstream = createServer((req, res) => {
        res.writeHead(200, { 'content-type': 'text/javascript' });
        res.end(req.url.includes('index-html') ? template : controller);
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');
    const origin = 'http://127.0.0.1:' + proxy.address().port;

    const html = await (await fetch(origin + '/web/playback-video-index-html.abb07b3cc445e060d9d2.chunk.js')).text();
    assert.match(html, /class="videoOsdBottom"[^]*<button[^>]*class="btnFullscreen hide autoSize"[^>]*>Full<\/button> <button[^>]*class="dopame-player-back autoSize"[^>]*aria-label="\$\{ButtonBack\}"/);
    const js = await (await fetch(origin + '/web/playback-video.cef7bb9285428e16489d.chunk.js')).text();
    const buttons = {};
    let navigatedBack = false;
    const page = { querySelector(selector) { return { addEventListener(type, handler) { buttons[selector] = handler; } }; } };
    new Function('e', 'H', js)(page, { appRouter: { back() { navigatedBack = true; } } });
    buttons['.dopame-player-back']();
    assert.equal(navigatedBack, true);
});

test('keeps the setup completion navigation explicit in the Dopame window', async (t) => {
    const upstream = createServer((req, res) => {
        res.writeHead(200, { 'content-type': 'text/javascript' });
        res.end('complete().then(function(){spinner.hide(),window.location.href=""})');
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');
    const response = await fetch(`http://127.0.0.1:${proxy.address().port}/web/finish.82e044aca6e27ae7f374.chunk.js`);

    assert.match(await response.text(), /window\.location\.replace\("\/web\/index\.html\?dopameSetup=complete#\/home"\)/);
});

test('keeps Jellyfin private when the startup wizard enables remote access', async (t) => {
    const upstream = createServer(async (req, res) => {
        res.end(await new Response(req).text());
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');

    const origin = `http://127.0.0.1:${proxy.address().port}`;
    const options = {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ enableRemoteAccess: true, EnableIPv4: true, EnableIPv6: true, AutoDiscovery: true }),
    };
    const startup = await fetch(origin + '/Startup/RemoteAccess', options);
    const startupConfig = await startup.json();
    assert.equal(startupConfig.EnableRemoteAccess, false);
    assert.equal(startupConfig.enableRemoteAccess, undefined);
    const network = await fetch(origin + '/System/Configuration/network', options);
    const networkConfig = await network.json();
    assert.equal(networkConfig.EnableIPv4, false);
    assert.equal(networkConfig.EnableIPv6, false);
    assert.equal(networkConfig.AutoDiscovery, false);
});

test('keeps the initial document request open while Jellyfin starts', async (t) => {
    const upstream = createServer((req, res) => res.end('Web client')).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    let ready = false;
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }, {
        isReady: () => ready,
    }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');
    setTimeout(() => { ready = true; }, 50);

    const response = await fetch(`http://127.0.0.1:${proxy.address().port}/web/index.html`);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'Web client');
    const root = await fetch(`http://127.0.0.1:${proxy.address().port}/`);
    assert.match(await root.text(), /location\.replace\('\/web\/index\.html'\)/);
});

test('passes a byte range, query string, and auth through the proxy', async (t) => {
    const upstream = createServer((req, res) => {
        assert.equal(req.url, '/Videos/movie/stream.mp4?Static=true');
        assert.equal(req.headers.range, 'bytes=3-5');
        assert.equal(req.headers['x-emby-token'], 'test-token');
        res.writeHead(206, {
            'content-range': 'bytes 3-5/10',
            'content-length': '3',
            'content-type': 'video/mp4',
        });
        res.end('345');
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');

    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');
    const response = await fetch(`http://127.0.0.1:${proxy.address().port}/Videos/movie/stream.mp4?Static=true`, {
        headers: { Range: 'bytes=3-5', 'X-Emby-Token': 'test-token' },
    });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('content-range'), 'bytes 3-5/10');
    assert.equal(await response.text(), '345');
});

test('rejects HLS and streaming transcodes while preserving direct-play URLs', async (t) => {
    const upstream = createServer((req, res) => res.end(req.url)).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');
    const origin = `http://127.0.0.1:${proxy.address().port}`;

    assert.equal((await fetch(origin + '/Videos/movie/master.m3u8')).status, 415);
    assert.equal((await fetch(origin + '/Videos/movie/hls1/main/0.mp4')).status, 415);
    assert.equal((await fetch(origin + '/Audio/movie/hls/0/stream.mp3')).status, 415);
    assert.equal((await fetch(origin + '/Videos/movie/stream.mp4?Static=false')).status, 415);
    assert.equal((await fetch(origin + '/Videos/movie/stream.mp4?Static=true')).status, 200);
});

test('disables transcoding in playback negotiation and preserves the request body', async (t) => {
    const upstream = createServer(async (req, res) => {
        const body = JSON.parse(await new Response(req).text());
        res.end(JSON.stringify({ url: req.url, body }));
    }).listen(0, '127.0.0.1');
    t.after(() => upstream.close());
    await once(upstream, 'listening');
    const proxy = createProxy({ hostname: '127.0.0.1', port: upstream.address().port }).listen(0, '127.0.0.1');
    t.after(() => proxy.close());
    await once(proxy, 'listening');

    const response = await fetch(`http://127.0.0.1:${proxy.address().port}/Items/movie/PlaybackInfo?EnableTranscoding=true`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ EnableTranscoding: true, EnableDirectStream: true, UserId: 'tester' }),
    });
    assert.equal(response.status, 200);
    const { url, body } = await response.json();
    assert.match(url, /EnableTranscoding=false/i);
    assert.equal(body.EnableTranscoding, false);
    assert.equal(body.EnableDirectStream, false);
    assert.equal(body.UserId, 'tester');
});
