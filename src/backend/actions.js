export function installJellyfinActions(actions) {
    function fail(code, message) {
        throw Object.assign(new Error(message), { code });
    }

    function required(value, label, max = 160) {
        if (typeof value !== 'string' || !value.trim() || value.length > max) {
            fail('bad_args', `请填写有效的${label}。`);
        }
        return value.trim();
    }

    function byName(items, name, label) {
        const matches = items.filter((item) => item.Name?.toLowerCase() === name.toLowerCase());
        if (!matches.length) fail('not_found', `找不到${label}「${name}」。`);
        if (matches.length !== 1) fail('ambiguous', `${label}「${name}」有多个匹配项。`);
        return matches[0];
    }

    async function waitFor(check, signal, milliseconds, error, interval = 500) {
        const deadline = Date.now() + milliseconds;
        do {
            signal.throwIfAborted();
            const result = await check();
            if (result) return result;
            await new Promise((resolve) => setTimeout(resolve, interval));
        } while (Date.now() < deadline);
        fail(...error);
    }

    async function createContext(signal) {
        const client = await waitFor(() => window.ApiClient, signal, 5000, ['not_ready', '请先完成 Jellyfin 首次向导。']);
        const userId = client.getCurrentUserId();
        const token = client.accessToken();
        if (!userId || !token) fail('sign_in', '请先在 Jellyfin 窗口登录。');

        async function request(path, options = {}) {
            signal.throwIfAborted();
            const { method = 'GET', query, body } = options;
            const url = new URL(client.getUrl(path, query), location.href);
            if (url.origin !== location.origin) fail('wrong_server', '此动作只支持随包运行的 Jellyfin。');
            const headers = { Authorization: `MediaBrowser Token="${token}"` };
            if (body !== undefined) headers['Content-Type'] = 'application/json';
            const res = await fetch(url.href, { method, headers, body: JSON.stringify(body), signal });
            if (res.status === 401) fail('sign_in', 'Jellyfin 登录已失效。');
            if (res.status === 403) fail('forbidden', '当前 Jellyfin 账号没有这项权限。');
            if (!res.ok) fail('server_error', `Jellyfin 返回 HTTP ${res.status}。`);
            return res.status === 204 ? undefined : res.json();
        }

        async function requireAdmin() {
            const user = await request('/Users/Me');
            if (!user.Policy?.IsAdministrator) fail('forbidden', '请使用 Jellyfin 管理员账号。');
        }

        async function findMovie(libraryId, title) {
            const { Items } = await request('/Items', { query: {
                userId, parentId: libraryId, searchTerm: title, includeItemTypes: 'Movie',
                recursive: true, limit: 50,
            } });
            const matches = Items.filter((item) => item.Name?.toLowerCase() === title.toLowerCase());
            if (matches.length > 1) fail('ambiguous', `媒体库中有多部名为「${title}」的电影。`);
            return matches[0];
        }

        return { client, userId, request, requireAdmin, findMovie };
    }

    const handlers = {
        async add_movie_library(args, _call, { request, requireAdmin }) {
            const name = required(args.library, '媒体库名称');
            const path = required(args.path, '目录路径', 4096);
            if (!path.startsWith('/') || path.includes('\0')) fail('bad_args', '请输入已有本地目录的绝对路径。');
            await requireAdmin();
            await request('/Library/VirtualFolders', {
                method: 'POST', query: { name, collectionType: 'movies', refreshLibrary: true },
                body: { LibraryOptions: { PathInfos: [{ Path: path }] } },
            });
            const library = byName(await request('/Library/VirtualFolders'), name, '媒体库');
            return { library: library.Name, id: library.ItemId };
        },

        async scan_movie_library(args, call, { request, requireAdmin, findMovie, userId }) {
            const name = required(args.library, '媒体库名称');
            const title = required(args.title, '电影标题');
            await requireAdmin();
            const library = byName(await request('/Library/VirtualFolders'), name, '媒体库');
            await request(`/Items/${library.ItemId}/Refresh`, { method: 'POST', query: {
                metadataRefreshMode: 'Default', imageRefreshMode: 'Default',
            } });
            call.progress(0.25, `正在扫描「${library.Name}」。`);
            const info = await waitFor(async () => {
                const movie = await findMovie(library.ItemId, title);
                if (!movie) return;
                const item = await request(`/Items/${movie.Id}`, { query: { userId } });
                if (item.RunTimeTicks > 0 && item.MediaStreams?.some((stream) => stream.Type === 'Video' && stream.Codec)) {
                    return item;
                }
            }, call.signal, 240000, ['scan_timeout', `暂未读到「${title}」的完整媒体信息，请核对库路径和文件。`], 1500);
            return {
                library: library.Name, title: info.Name, id: info.Id, year: info.ProductionYear,
                durationSeconds: (info.RunTimeTicks ?? 0) / 10_000_000,
                codecs: [...new Set((info.MediaStreams ?? []).filter((stream) => ['Audio', 'Video'].includes(stream.Type)).map((stream) => stream.Codec).filter(Boolean))],
            };
        },

        async play_movie_at(args, call, { client, request, userId, findMovie }) {
            const name = required(args.library, '媒体库名称');
            const title = required(args.title, '电影标题');
            const seconds = args.seconds;
            if (!Number.isFinite(seconds) || seconds < 0 || seconds > 86400) fail('bad_args', '请输入有效的起播秒数。');
            const { Items } = await request('/UserViews', { query: { userId } });
            const library = byName(Items, name, '媒体库');
            const movie = await findMovie(library.Id, title);
            if (!movie) fail('not_found', `未在「${library.Name}」中找到「${title}」。`);
            const info = await request(`/Items/${movie.Id}`, { query: { userId } });
            if (info.RunTimeTicks > 0 && seconds * 10_000_000 >= info.RunTimeTicks) fail('bad_args', '起播位置超过了影片时长。');
            const session = await waitFor(async () => (await request('/Sessions')).find((item) =>
                item.DeviceId === client.deviceId() && item.UserId === userId && item.SupportsRemoteControl),
            call.signal, 6000, ['no_session', '当前 Jellyfin 窗口的播放会话尚未就绪。']);
            const playbackPath = `/Sessions/${session.Id}/Playing`;
            const positionTicks = Math.round(seconds * 10_000_000);
            const activeVideo = document.querySelector('video');
            if (session.NowPlayingItem?.Id === movie.Id && activeVideo?.readyState >= 2 && !activeVideo.ended) {
                await request(`${playbackPath}/Seek`, { method: 'POST', query: { seekPositionTicks: positionTicks } });
                if (activeVideo.paused) await request(`${playbackPath}/Unpause`, { method: 'POST' });
            } else {
                await request(playbackPath, { method: 'POST', query: {
                    playCommand: 'PlayNow', itemIds: movie.Id, startPositionTicks: positionTicks,
                } });
            }
            const state = await waitFor(async () => {
                const current = (await request('/Sessions')).find((item) => item.Id === session.Id);
                const video = document.querySelector('video');
                if (current?.NowPlayingItem?.Id === movie.Id && current.PlayState?.PlayMethod === 'DirectPlay'
                    && video?.readyState >= 2 && !video.paused && !video.seeking && Math.abs(video.currentTime - seconds) <= 2) {
                    return { positionSeconds: video.currentTime };
                }
            }, call.signal, 12000, ['playback_unverified', '已发送播放指令，但当前窗口未确认开始直放。']);
            return { title: movie.Name, id: movie.Id, method: 'DirectPlay', ...state };
        },

        async restrict_user_libraries(args, _call, { request, requireAdmin }) {
            const username = required(args.username, '用户名');
            if (!Array.isArray(args.libraries) || !args.libraries.length || args.libraries.length > 30) {
                fail('bad_args', '请提供允许访问的媒体库名称列表。');
            }
            const names = args.libraries.map((name) => required(name, '媒体库名称'));
            await requireAdmin();
            const [users, folders] = await Promise.all([request('/Users'), request('/Library/VirtualFolders')]);
            const user = byName(users, username, '用户');
            if (!user.Policy || user.Policy.IsAdministrator) fail('forbidden', '此动作只可调整普通用户的媒体库权限。');
            const allowed = names.map((name) => byName(folders, name, '媒体库'));
            const enabledFolders = [...new Set(allowed.map((folder) => folder.ItemId))];
            await request(`/Users/${user.Id}/Policy`, { method: 'POST',
                body: { ...user.Policy, EnableAllFolders: false, EnabledFolders: enabledFolders } });
            const saved = (await request(`/Users/${user.Id}`)).Policy;
            if (saved.EnableAllFolders || saved.EnabledFolders?.length !== enabledFolders.length
                || enabledFolders.some((id) => !saved.EnabledFolders.includes(id))) {
                fail('policy_unverified', '权限已提交，但读回的媒体库清单不一致。');
            }
            return { username: user.Name, libraries: [...new Set(allowed.map((folder) => folder.Name))], allLibraries: false };
        },
    };

    for (const [name, handler] of Object.entries(handlers)) {
        actions.handle(name, async (args, call) => {
            try {
                const context = await createContext(call.signal);
                return { ok: true, output: await handler(args, call, context) };
            } catch (error) {
                if (call.signal.aborted) return { error: { code: 'cancelled', message: '操作已取消。' } };
                return { error: { code: error.code ?? 'action_failed', message: error.code ? error.message : 'Jellyfin 请求失败，请在应用内重试。' } };
            }
        });
    }
}
