import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMediaDownloader } from '../src/backend/downloads.js';

function createFixture({ files = [], failCommit = false } = {}) {
    const writes = [];
    const committed = [];
    const aborted = [];
    const notifications = [];
    let nextId = 0;
    const fs = {
        async roots() { return [{ id: 'downloads', mode: 'writable' }]; },
        async openWrite(root, path) {
            assert.equal(root, 'downloads');
            if (files.includes(path) || writes.some((x) => x.path === path)) {
                throw Object.assign(new Error('exists'), { code: 'EEXIST' });
            }
            const id = String(++nextId);
            writes.push({ id, path, chunks: [] });
            return { id };
        },
        async writeChunk(id, offset, data) {
            writes.find((x) => x.id === id).chunks.push({ offset, bytes: [...data] });
        },
        async commitWrite(id) {
            if (failCommit) throw new Error('disk full');
            committed.push(id);
        },
        async abortWrite(id) { aborted.push(id); },
    };
    const downloader = createMediaDownloader({
        fs,
        origin: 'http://acde.local',
        fetch: async (url, options) => {
            assert.equal(options.credentials, 'same-origin');
            return new Response(new Uint8Array(64).fill(7));
        },
        notify: (value) => notifications.push(value),
    });
    return { downloader, writes, committed, aborted, notifications };
}

const file = {
    filename: 'Movie (2026).mp4',
    url: 'http://acde.local/Items/11111111111111111111111111111111/Download',
};

test('streams download chunks into the Downloads root', async () => {
    const fixture = createFixture();
    assert.equal(fixture.downloader([file]), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(fixture.writes[0].path, 'Movie (2026).mp4');
    assert.deepEqual(fixture.writes[0].chunks, [{ offset: 0, bytes: Array(64).fill(7) }]);
    assert.deepEqual(fixture.committed, ['1']);
    assert.deepEqual(fixture.notifications.map((x) => x.state), ['saving', 'saved']);
});

test('creates a numbered name without overwriting an existing download', async () => {
    const fixture = createFixture({ files: ['Movie (2026).mp4'] });
    fixture.downloader([file]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(fixture.writes[0].path, 'Movie (2026) (2).mp4');
    assert.deepEqual(fixture.committed, ['1']);
});

test('aborts an incomplete file after a failed commit', async () => {
    const fixture = createFixture({ failCommit: true });
    fixture.downloader([file]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(fixture.committed, []);
    assert.deepEqual(fixture.aborted, ['1']);
    assert.equal(fixture.notifications.at(-1).state, 'failed');
});

test('rejects external URLs and requires a writable Downloads root', async () => {
    const fixture = createFixture();
    assert.equal(fixture.downloader([{ ...file, url: 'https://files.example/movie.mp4' }]), false);
    const notifications = [];
    const unavailable = createMediaDownloader({
        fs: { roots: async () => [{ id: 'downloads', mode: 'read_only' }], openWrite: assert.fail },
        origin: 'http://acde.local', fetch: assert.fail, notify: (value) => notifications.push(value.state),
    });
    assert.equal(unavailable([file]), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(notifications, ['saving', 'unavailable']);
});
