import { createServer, request } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { compatibilityStyles, installMouseSelection } from './web-compat.js';
import { installJellyfinActions } from './actions.js';
import { installFullscreenButton } from './fullscreen.js';
import { createMediaDownloader, installJellyfinDownloads } from './downloads.js';
import { createLibraryTools } from './library-tools.js';
import { installJellyfinLibraryTools } from './library-tools-ui.js';

const compatibilityPath = '/web/dopame-compat';
const compatibilityScript = `(${installMouseSelection.toString()})();
window.dopameInstallLibraryTools = (fs) => {
    delete window.dopameInstallLibraryTools;
    (${installJellyfinLibraryTools.toString()})(document, window, fs, (${createLibraryTools.toString()}));
};`;
const actionsScript = `import { actions } from 'acde:actions';
import { window as dopameWindow } from 'acde:window';
(${installJellyfinActions.toString()})(actions);
if (!document.fullscreenEnabled) (${installFullscreenButton.toString()})(document, dopameWindow);`;
const downloadScript = `import { fs } from 'acde:fs';
(${installJellyfinDownloads.toString()})(document, window, fs, (${createMediaDownloader.toString()}));
window.dopameInstallLibraryTools?.(fs);`;
const compatibilityTags = `<link rel="stylesheet" href="${compatibilityPath}.css"><script src="${compatibilityPath}.js"></script><script type="module">${actionsScript}</script><script type="module">${downloadScript}</script>`;
// Changing the document URL forces a reload after the wizard saves its completion flag.
const setupFinishScript = '/web/finish.82e044aca6e27ae7f374.chunk.js';
const downloadChunks = new Set([
    '/web/23717.861e86e2284855c24725.chunk.js',
    '/web/itemDetails.7f3acdf2f17231b2e891.chunk.js',
]);
const videoTemplate = '/web/playback-video-index-html.abb07b3cc445e060d9d2.chunk.js';
const videoController = '/web/playback-video.cef7bb9285428e16489d.chunk.js';
const playerBackButton = '<button type="button" is="paper-icon-button-light" class="dopame-player-back autoSize" title="${ButtonBack}" aria-label="${ButtonBack}"><span class="xlargePaperIconButton material-icons arrow_back" aria-hidden="true"></span></button>';

const hopHeaders = [
    'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
    'te', 'trailer', 'transfer-encoding', 'upgrade',
];

function endToEndHeaders(headers) {
    const result = { ...headers };
    for (const name of [...hopHeaders, ...String(headers.connection ?? '').toLowerCase().split(',')]) {
        delete result[name.trim()];
    }
    return result;
}

const directPlay = { EnableDirectStream: false, EnableTranscoding: false };
const localNetwork = {
    EnableRemoteAccess: false, EnableIPv4: false, EnableIPv6: false,
    AutoDiscovery: false, EnableHttps: false, RequireHttps: false, BaseUrl: '', LocalNetworkAddresses: [],
};

async function readJsonBody(req, overrides) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
        length += chunk.length;
        if (length > 1024 * 1024) throw new Error('Jellyfin request body too large');
        chunks.push(chunk);
    }
    const payload = length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Jellyfin request body must be a JSON object');
    }
    const managedKeys = new Set(Object.keys(overrides).map((name) => name.toLowerCase()));
    const preserved = Object.entries(payload).filter(([name]) => !managedKeys.has(name.toLowerCase()));
    return JSON.stringify({ ...Object.fromEntries(preserved), ...overrides });
}

function respondUnavailable(res) {
    if (res.headersSent) {
        res.destroy();
        return;
    }
    res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '3' });
    res.end('Jellyfin is starting or temporarily unavailable.');
}

export function createProxy(target, { isReady = () => true } = {}) {
    const server = createServer(async (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname === '/') {
            res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
            res.end("<!doctype html><meta charset=utf-8><title>Jellyfin</title><p role=status>正在启动 Jellyfin…</p><script>location.replace('/web/index.html')</script>");
            return;
        }
        if (url.pathname === compatibilityPath + '.css' || url.pathname === compatibilityPath + '.js') {
            const stylesheet = url.pathname.endsWith('.css');
            res.writeHead(200, {
                'content-type': stylesheet ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
                'cache-control': 'no-cache',
            });
            res.end(stylesheet ? compatibilityStyles : compatibilityScript);
            return;
        }
        const playbackInfo = /^\/items\/[^/]+\/playbackinfo\/?$/i.test(url.pathname);
        const startupNetwork = /^\/startup\/remoteaccess\/?$/i.test(url.pathname);
        const systemNetwork = /^\/system\/configuration\/network\/?$/i.test(url.pathname);
        const staticStream = [...url.searchParams].find(([key]) => key.toLowerCase() === 'static')?.[1];
        const streamingPath = url.pathname.match(/^\/(?:videos|audio)\/[^/]+\/(.+)$/i)?.[1] ?? '';
        const hls = /^hls[01]?\//i.test(streamingPath) || /\.m3u8?$/i.test(streamingPath);
        const transcode = /^stream(?:\.[^/]+)?\/?$/i.test(streamingPath) && staticStream?.toLowerCase() !== 'true';
        if (hls || transcode) {
            res.writeHead(415, { 'content-type': 'text/plain; charset=utf-8' });
            res.end('Dopame supports direct playback of compatible media, including H.264/AAC MP4.');
            return;
        }
        const webEntry = /^\/web\/(?:index\.html)?$/i.test(url.pathname);
        if (req.method === 'GET' && webEntry && !isReady()) {
            const deadline = Date.now() + 45000;
            while (!isReady() && !res.destroyed && Date.now() < deadline) {
                await delay(200);
            }
            if (res.destroyed) return;
        }
        if (!isReady()) {
            respondUnavailable(res);
            return;
        }
        const headers = endToEndHeaders(req.headers);
        const webDocument = req.method === 'GET' && webEntry;
        const setupFinish = req.method === 'GET' && url.pathname === setupFinishScript;
        const downloadChunk = req.method === 'GET' && downloadChunks.has(url.pathname);
        const playerTemplate = req.method === 'GET' && url.pathname === videoTemplate;
        const playerController = req.method === 'GET' && url.pathname === videoController;
        const patchedChunk = setupFinish || downloadChunk || playerTemplate || playerController;
        if (webDocument || patchedChunk) {
            headers['accept-encoding'] = 'identity';
            delete headers['if-none-match'];
            delete headers['if-modified-since'];
        }
        let body;
        if (playbackInfo) {
            for (const name of [...url.searchParams.keys()]) {
                if (/^enable(directstream|transcoding)$/i.test(name)) url.searchParams.delete(name);
            }
            url.searchParams.set('EnableDirectStream', 'false');
            url.searchParams.set('EnableTranscoding', 'false');
        }
        if (req.method === 'POST' && (playbackInfo || startupNetwork || systemNetwork)) {
            const overrides = playbackInfo ? directPlay
                : startupNetwork ? { EnableRemoteAccess: false, EnableAutomaticPortMapping: false }
                    : localNetwork;
            try {
                body = await readJsonBody(req, overrides);
            } catch {
                res.writeHead(400).end('Invalid Jellyfin request body.');
                return;
            }
            headers['content-length'] = Buffer.byteLength(body);
            headers['content-type'] = 'application/json';
        }

        const upstream = request({
            ...target,
            method: req.method,
            path: url.pathname + url.search,
            headers,
        }, async (reply) => {
            reply.on('error', () => res.destroy());
            const responseHeaders = endToEndHeaders(reply.headers);
            if (reply.statusCode === 200 && (patchedChunk || (webDocument && responseHeaders['content-type']?.startsWith('text/html')))) {
                try {
                    const chunks = [];
                    for await (const chunk of reply) chunks.push(chunk);
                    const content = Buffer.concat(chunks).toString('utf8');
                    let patched;
                    if (setupFinish) {
                        patched = content.replace('window.location.href=""', 'window.location.replace("/web/index.html?dopameSetup=complete#/home")');
                    } else if (downloadChunk) {
                        patched = content.replace(/\b([a-z]\.A\.downloadFiles\(e\)\|\|)/, 'window.dopameDownloadMedia?.(e)||$1');
                    } else if (playerTemplate) {
                        patched = content.replace(/<button[^>]+class="btnFullscreen\b[^>]*>[\s\S]*?<\/button>/, (button) => button + ' ' + playerBackButton);
                    } else if (playerController) {
                        patched = content.replace('e.querySelector(".btnPause").addEventListener("click",',
                            'e.querySelector(".dopame-player-back")?.addEventListener("click",()=>H.appRouter.back()),e.querySelector(".btnPause").addEventListener("click",');
                    } else {
                        patched = content.replace(/<head(?:\s[^>]*)?>/i, (head) => head + compatibilityTags);
                    }
                    delete responseHeaders.etag;
                    responseHeaders['content-length'] = Buffer.byteLength(patched);
                    responseHeaders['cache-control'] = 'no-cache';
                    res.writeHead(reply.statusCode, responseHeaders);
                    res.end(patched);
                } catch {
                    respondUnavailable(res);
                }
                return;
            }
            res.writeHead(reply.statusCode, responseHeaders);
            reply.pipe(res);
        });
        upstream.on('error', () => respondUnavailable(res));
        req.on('aborted', () => upstream.destroy());
        res.on('close', () => upstream.destroy());
        if (body === undefined) req.pipe(upstream);
        else upstream.end(body);
    });

    server.on('upgrade', (req, socket, head) => {
        const url = new URL(req.url, 'http://localhost');
        if (url.pathname.toLowerCase() !== '/socket' || !isReady()) {
            socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
            return;
        }
        const upstream = request({ ...target, path: url.pathname + url.search, headers: req.headers });
        upstream.on('upgrade', (reply, peer, pending) => {
            const headers = [];
            for (let index = 0; index < reply.rawHeaders.length; index += 2) {
                headers.push(`${reply.rawHeaders[index]}: ${reply.rawHeaders[index + 1]}`);
            }
            socket.write(`HTTP/1.1 101 Switching Protocols\r\n${headers.join('\r\n')}\r\n\r\n`);
            if (pending.length) socket.write(pending);
            if (head.length) peer.write(head);
            socket.on('error', () => peer.destroy());
            peer.on('error', () => socket.destroy());
            socket.on('close', () => peer.destroy());
            peer.on('close', () => socket.destroy());
            socket.pipe(peer).pipe(socket);
        });
        upstream.on('response', () => socket.destroy());
        upstream.on('error', () => socket.destroy());
        socket.on('close', () => upstream.destroy());
        upstream.end();
    });
    return server;
}
