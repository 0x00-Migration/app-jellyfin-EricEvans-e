export function createMediaDownloader({ origin, fs, fetch, notify = () => {} }) {
    if (typeof fs?.openWrite !== 'function' || typeof fetch !== 'function') return null;
    let pending = Promise.resolve();

    return (entries) => {
        if (!Array.isArray(entries) || !entries.length) return false;
        const downloads = [];
        for (const entry of entries) {
            if (typeof entry?.url !== 'string' || typeof entry.filename !== 'string' || !entry.filename) return false;
            let url;
            try {
                url = new URL(entry.url, origin);
            } catch {
                return false;
            }
            if (url.origin !== origin || !/^\/items\/[\da-f-]{32,36}\/download\/?$/i.test(url.pathname)) return false;
            const filename = entry.filename.split(/[\\/]/).pop().trim();
            if (!filename || filename === '.' || filename === '..') return false;
            downloads.push({ url: url.href, filename });
        }

        pending = pending.then(() => saveAll(downloads));
        return true;
    };

    async function saveAll(downloads) {
        for (const { url, filename } of downloads) {
            notify({ state: 'saving', filename });
            let uploadId;
            let reader;
            try {
                const roots = await fs.roots();
                if (!roots.some((root) => root.id === 'downloads' && root.mode === 'writable')) {
                    notify({ state: 'unavailable', filename });
                    return;
                }
                const response = await fetch(url, { credentials: 'same-origin', redirect: 'error' });
                if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
                reader = response.body.getReader();
                const extensionStart = filename.lastIndexOf('.');
                const stem = extensionStart > 0 ? filename.slice(0, extensionStart) : filename;
                const extension = extensionStart > 0 ? filename.slice(extensionStart) : '';
                let destination = filename;
                for (let copy = 1; !uploadId; copy++) {
                    try {
                        ({ id: uploadId } = await fs.openWrite('downloads', destination, { create: 'new' }));
                    } catch (error) {
                        if (error.code !== 'EEXIST') throw error;
                        destination = `${stem} (${copy + 1})${extension}`;
                    }
                }
                let offset = 0;
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    for (let index = 0; index < value.byteLength; index += 1024 * 1024) {
                        const chunk = value.subarray(index, index + 1024 * 1024);
                        await fs.writeChunk(uploadId, offset, chunk);
                        offset += chunk.byteLength;
                    }
                }
                await fs.commitWrite(uploadId);
                notify({ state: 'saved', filename: destination });
            } catch {
                await reader?.cancel().catch(() => {});
                if (uploadId) await fs.abortWrite(uploadId).catch(() => {});
                notify({ state: 'failed', filename });
                return;
            }
        }
    }
}

export function installJellyfinDownloads(document, windowObject, fs, createDownloader) {
    let status;
    let hideTimer;
    const downloader = createDownloader({
        origin: windowObject.location.origin,
        fs,
        fetch: windowObject.fetch?.bind(windowObject),
        notify({ state, filename }) {
            if (!status) {
                status = document.createElement('div');
                status.id = 'dopame-download-status';
                status.setAttribute('role', 'status');
                document.body.append(status);
            }
            const chinese = document.documentElement.lang?.startsWith('zh');
            const messages = chinese ? {
                saving: `正在下载「${filename}」…`, saved: `已保存到「下载」文件夹：${filename}`,
                unavailable: '无法写入「下载」文件夹。', failed: `「${filename}」下载失败。`,
            } : {
                saving: `Downloading ${filename}…`, saved: `Saved ${filename} to Downloads.`,
                unavailable: 'The Downloads folder is unavailable.', failed: `Could not download ${filename}.`,
            };
            status.textContent = messages[state];
            status.hidden = false;
            clearTimeout(hideTimer);
            if (state !== 'saving') hideTimer = setTimeout(() => { status.hidden = true; }, 5000);
        },
    });
    if (downloader) windowObject.dopameDownloadMedia = downloader;
}
