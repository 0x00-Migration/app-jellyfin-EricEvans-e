import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installJellyfinActions } from '../src/backend/actions.js';

test('seeks an already playing movie and waits for the requested position', async (t) => {
    const origin = 'http://acde.local';
    const video = { currentTime: 38, readyState: 4, paused: false, seeking: false };
    const commands = [];
    const session = {
        Id: 'session', DeviceId: 'device', UserId: 'user', SupportsRemoteControl: true,
        NowPlayingItem: { Id: 'movie' }, PlayState: { PlayMethod: 'DirectPlay' },
    };
    const responses = {
        '/UserViews': { Items: [{ Id: 'library', Name: 'Movies' }] },
        '/Items': { Items: [{ Id: 'movie', Name: 'Example' }] },
        '/Items/movie': { RunTimeTicks: 600_000_000 },
        '/Sessions': [session],
    };
    const globals = {
        window: { ApiClient: {
            getCurrentUserId: () => 'user',
            accessToken: () => 'token',
            deviceId: () => 'device',
            getUrl: (path, query) => origin + path + '?' + new URLSearchParams(query),
        } },
        location: { origin, href: origin + '/web/' },
        document: { querySelector: () => video },
        async fetch(input, { method }) {
            const url = new URL(input);
            if (method === 'GET') return Response.json(responses[url.pathname]);
            commands.push(url.pathname);
            if (url.pathname.endsWith('/Seek')) {
                video.seeking = true;
                setTimeout(() => {
                    video.currentTime = Number(url.searchParams.get('seekPositionTicks')) / 10_000_000;
                    video.seeking = false;
                }, 20);
            }
            return new Response(null, { status: 204 });
        },
    };
    for (const [name, value] of Object.entries(globals)) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
        t.after(() => {
            if (previous) Object.defineProperty(globalThis, name, previous);
            else delete globalThis[name];
        });
    }

    const handlers = new Map();
    installJellyfinActions({ handle: (name, handler) => handlers.set(name, handler) });
    const result = await handlers.get('play_movie_at')(
        { library: 'Movies', title: 'Example', seconds: 10 },
        { signal: new AbortController().signal },
    );

    assert.equal(result.output?.positionSeconds, 10);
    assert.deepEqual(commands, ['/Sessions/session/Playing/Seek']);
});
