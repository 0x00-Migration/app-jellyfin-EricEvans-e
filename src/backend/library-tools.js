export function createLibraryTools({ origin, client, fetch: fetchRequest, fs, pageSize = 200 }) {
    const textEncoder = new TextEncoder();

    async function request(path, query = {}) {
        const token = client?.accessToken();
        const userId = client?.getCurrentUserId();
        if (!token || !userId) throw new Error('请先登录 Jellyfin。');
        const url = new URL(client.getUrl(path, { ...query, userId }), origin);
        if (url.origin !== origin) throw new Error('Jellyfin 请求必须使用当前应用地址。');
        const response = await fetchRequest(url.href, {
            credentials: 'same-origin',
            headers: { Authorization: 'MediaBrowser Token="' + token + '"' },
        });
        if (response.status === 401) throw new Error('Jellyfin 登录已过期，请重新登录。');
        if (response.status === 403) throw new Error('当前账号没有访问此媒体库的权限。');
        if (!response.ok) throw new Error('Jellyfin 返回 HTTP ' + response.status + '。');
        return response.json();
    }

    async function getLibraries() {
        const response = await request('/UserViews');
        return (response.Items || []).filter((library) =>
            library.CollectionType === 'movies' && typeof library.Id === 'string' && typeof library.Name === 'string');
    }

    async function* itemPages(libraryId) {
        if (typeof libraryId !== 'string' || !libraryId) throw new Error('请选择有效的电影媒体库。');
        let startIndex = 0;
        while (true) {
            const response = await request('/Items', {
                parentId: libraryId,
                recursive: true,
                includeItemTypes: 'Movie',
                fields: 'MediaStreams',
                enableUserData: true,
                sortBy: 'SortName',
                startIndex,
                limit: pageSize,
                enableTotalRecordCount: true,
            });
            const items = response.Items || [];
            if (!items.length) return;
            yield items;
            startIndex += items.length;
            if (response.TotalRecordCount !== undefined && startIndex >= response.TotalRecordCount) return;
            if (response.TotalRecordCount === undefined && items.length < pageSize) return;
        }
    }

    function pickMovies(items, minutes, unwatchedOnly) {
        const maxTicks = minutes * 60 * 10_000_000;
        return items
            .filter((item) => Number.isFinite(item.RunTimeTicks) && item.RunTimeTicks > 0
                && item.RunTimeTicks <= maxTicks && (!unwatchedOnly || item.UserData?.Played !== true))
            .sort((first, second) => second.RunTimeTicks - first.RunTimeTicks
                || first.Name.localeCompare(second.Name));
    }

    function csvCell(value) {
        let text = value == null ? '' : String(value);
        if (/^\s*[=+\-@]/.test(text)) text = "'" + text;
        return '"' + text.replaceAll('"', '""') + '"';
    }

    function csvRows(items, words) {
        return items.map((item) => {
            const streams = item.MediaStreams || [];
            const video = [...new Set(streams.filter((stream) => stream.Type === 'Video').map((stream) => stream.Codec).filter(Boolean))].join(', ');
            const audio = [...new Set(streams.filter((stream) => stream.Type === 'Audio').map((stream) => stream.Codec).filter(Boolean))].join(', ');
            const cells = [
                item.Name,
                item.Type,
                item.ProductionYear,
                item.RunTimeTicks > 0 ? Math.round(item.RunTimeTicks / 10_000_000) : '',
                video,
                audio,
                item.UserData?.Played ? words.watched : words.unwatched,
            ];
            return cells.map(csvCell).join(',') + '\r\n';
        }).join('');
    }

    async function saveCsv(libraryName, pages, words = {}) {
        const root = (await fs.roots()).find((entry) => entry.id === 'downloads' && entry.mode === 'writable');
        if (!root) throw new Error('「下载」文件夹不可写入，请检查 Dopame 文件权限。');

        const now = new Date();
        const date = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
            String(now.getDate()).padStart(2, '0')].join('-');
        const safeLibrary = Array.from(libraryName.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim())
            .slice(0, 50).join('') || 'Media';
        const stem = 'Jellyfin-' + safeLibrary + '-' + date;
        let filename = stem + '.csv';
        let uploadId;
        let offset = 0;

        async function writeText(text) {
            const bytes = textEncoder.encode(text);
            for (let index = 0; index < bytes.byteLength; index += 1024 * 1024) {
                const chunk = bytes.subarray(index, index + 1024 * 1024);
                await fs.writeChunk(uploadId, offset, chunk);
                offset += chunk.byteLength;
            }
        }

        try {
            for (let copy = 1; !uploadId; copy++) {
                try {
                    ({ id: uploadId } = await fs.openWrite('downloads', filename, { create: 'new' }));
                } catch (error) {
                    if (error.code !== 'EEXIST') throw error;
                    filename = stem + ' (' + (copy + 1) + ').csv';
                }
            }

            let count = 0;
            await writeText('\uFEFF' + [words.name, words.type, words.year, words.runtime, words.video, words.audio, words.played]
                .map(csvCell).join(',') + '\r\n');
            for await (const page of pages) {
                await writeText(csvRows(page, words));
                count += page.length;
            }
            await fs.commitWrite(uploadId);
            return { filename, count };
        } catch (error) {
            if (uploadId) await fs.abortWrite(uploadId).catch(() => {});
            throw error;
        }
    }

    return { getLibraries, itemPages, pickMovies, csvRows, saveCsv };
}
