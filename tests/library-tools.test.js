import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLibraryTools } from '../src/backend/library-tools.js';

const ticks = (minutes) => minutes * 600_000_000;
const movie = (Id, minutes, Played = false) => ({ Id, Name: Id, RunTimeTicks: ticks(minutes), UserData: { Played } });

test('finds unwatched movies that fit and ranks them by closest runtime', () => {
    const items = [movie('short', 30), movie('long', 61), movie('exact', 60), movie('watched', 56, true), movie('unknown', 0)];
    const tools = createLibraryTools({});
    assert.deepEqual(tools.pickMovies(items, 60, true).map(({ Id }) => Id), ['exact', 'short']);
    assert.deepEqual(tools.pickMovies(items, 60, false).map(({ Id }) => Id), ['exact', 'watched', 'short']);
    assert.deepEqual(tools.pickMovies(items, 15, false), []);
});

test('requests paginated items scoped to the current account and library', async () => {
    const calls = [];
    const origin = 'http://acde.local';
    const client = {
        getCurrentUserId: () => 'viewer',
        accessToken: () => 'token',
        getUrl: (path, query) => new URL(path + '?' + new URLSearchParams(query), origin).href,
    };
    const tools = createLibraryTools({ origin, client, pageSize: 2, fetch: async (url, options) => {
        const request = new URL(url);
        calls.push(request);
        assert.equal(options.headers.Authorization, 'MediaBrowser Token="token"');
        assert.equal(request.searchParams.get('userId'), 'viewer');
        if (request.pathname === '/UserViews') return Response.json({ Items: [
            { Id: 'allowed', Name: '验收电影', CollectionType: 'movies' },
            { Id: 'playlists', Name: 'Playlists', CollectionType: 'playlists' },
        ] });
        assert.equal(request.pathname, '/Items');
        assert.equal(request.searchParams.get('parentId'), 'allowed');
        assert.equal(request.searchParams.get('includeItemTypes'), 'Movie');
        assert.equal(request.searchParams.has('filters'), false);
        const items = [movie('first', 30), movie('watched', 20, true), movie('second', 40), movie('third', 50)];
        const start = Number(request.searchParams.get('startIndex'));
        return Response.json({ Items: items.slice(start, start + 2), TotalRecordCount: items.length });
    } });
    const libraries = await tools.getLibraries();
    assert.deepEqual(libraries.map(({ Id }) => Id), ['allowed']);
    const items = [];
    for await (const page of tools.itemPages(libraries[0].Id)) items.push(...page);
    assert.deepEqual(items.map(({ Id }) => Id), ['first', 'watched', 'second', 'third']);
    assert.deepEqual(calls.slice(1).map(({ searchParams }) => searchParams.get('startIndex')), ['0', '2']);
    assert.deepEqual(tools.pickMovies(items, 60, true).map(({ Id }) => Id), ['third', 'second', 'first']);
    const providerPages = tools.itemPages('allowed', { fields: 'ProviderIds' });
    await providerPages.next();
    assert.equal(calls.at(-1).searchParams.get('userId'), 'viewer');
    assert.equal(calls.at(-1).searchParams.get('parentId'), 'allowed');
    assert.equal(calls.at(-1).searchParams.get('fields'), 'ProviderIds');
    await providerPages.return();
});

test('quotes CSV cells and stores formula-like metadata as text', () => {
    const tools = createLibraryTools({});
    assert.equal(tools.csvRows([{
        Name: '中文, "片名"\n下一行', Type: 'Movie', ProductionYear: 2026, RunTimeTicks: ticks(1.25),
        MediaStreams: [{ Type: 'Video', Codec: 'h264' }, { Type: 'Audio', Codec: 'aac' }],
        UserData: { Played: true },
    }, { Name: '=example', Type: 'Episode' }], { watched: '已看', unwatched: '未看' }),
    '"中文, ""片名""\n下一行","Movie","2026","75","h264","aac","已看"\r\n' +
    "\"'=example\",\"Episode\",\"\",\"\",\"\",\"\",\"未看\"\r\n");
});

test('saves a new UTF-8 CSV with a BOM and numbers duplicate names', async () => {
    const paths = [];
    const chunks = [];
    const fs = {
        async roots() { return [{ id: 'downloads', mode: 'writable' }]; },
        async openWrite(root, path, options) {
            assert.equal(root, 'downloads');
            assert.equal(options.create, 'new');
            paths.push(path);
            if (paths.length === 1) throw Object.assign(new Error('Exists'), { code: 'EEXIST' });
            return { id: 'pending' };
        },
        async writeChunk(id, offset, data) {
            assert.equal(id, 'pending');
            assert.equal(offset, Buffer.concat(chunks).byteLength);
            chunks.push(Buffer.from(data));
        },
        async commitWrite(id) { assert.equal(id, 'pending'); },
        async abortWrite() { assert.fail('a successful export must finish'); },
    };
    const tools = createLibraryTools({ fs });
    const result = await tools.saveCsv('中文/影片', (async function* () { yield [movie('中文片名', 1)]; })(), {
        name: '片名', type: '类型', year: '年份', runtime: '时长', video: '视频', audio: '音频',
        played: '状态', watched: '已看', unwatched: '未看',
    });
    const csv = Buffer.concat(chunks);
    assert.equal(result.count, 1);
    assert.match(result.filename, / \(2\)\.csv$/);
    assert.ok(paths.every((path) => !path.includes('/')));
    assert.deepEqual([...csv.subarray(0, 3)], [239, 187, 191]);
    assert.match(csv.toString('utf8'), /"片名","类型","年份"/);
    assert.match(csv.toString('utf8'), /"中文片名"/);
});

test('summarizes watch status, known runtime, decades and distinct codecs per movie across pages', async () => {
    const tools = createLibraryTools({});
    const pages = (async function* () {
        yield [{ ...movie('one', 1, true), ProductionYear: 1995, MediaStreams: [
            { Type: 'Video', Codec: 'h264' }, { Type: 'Video', Codec: 'H264' },
            { Type: 'Audio', Codec: 'aac' }, { Type: 'Audio', Codec: 'ac3' }, { Type: 'Subtitle', Codec: 'srt' },
        ] }];
        yield [{ ...movie('two', 2), ProductionYear: 1999, MediaStreams: [
            { Type: 'Video', Codec: 'h264' }, { Type: 'Audio', Codec: 'aac' },
        ] }, movie('three', 0)];
    })();
    assert.deepEqual(await tools.summarizeMovies(pages), {
        total: 3, watched: 1, unwatched: 2, runtimeTicks: ticks(3), runtimeKnown: 2,
        decades: [[1990, 2], [null, 1]], video: [['h264', 2], [null, 1]],
        audio: [['aac', 2], ['ac3', 1], [null, 1]],
    });
});

test('groups separate film entries by shared provider IDs and labels title-and-year candidates separately', async () => {
    const titled = (id, name, year, providerIds) => ({ ...movie(id, 1), Name: name, ProductionYear: year, ProviderIds: providerIds });
    const a = titled('a', 'First title', 2001, { Tmdb: '100', Imdb: 'tt0000100' });
    const b = titled('b', 'Different edition', 2001, { tmdb: '100', IMDB: 'TT0000100' });
    const c = titled('c', '  同名　影片 ', 2010, { Tmdb: '200' });
    const d = titled('d', '同名 影片', 2010);
    const pages = (async function* () {
        yield [a, c, titled('e', 'Shared title', 2015, { Tmdb: '300' }), titled('f', 'Yearless')];
        yield [b, d, a, titled('g', 'Shared title', 2015, { Tmdb: '400' }), titled('h', 'Yearless')];
    })();
    const groups = await createLibraryTools({}).findDuplicateMovies(pages);
    assert.deepEqual(groups.map(({ type, items }) => ({ type, ids: items.map(({ Id }) => Id).sort() })), [
        { type: 'provider', ids: ['a', 'b'] }, { type: 'title', ids: ['c', 'd'] },
    ]);
    assert.deepEqual(groups[0].providers, ['imdb', 'tmdb']);
});

test('leaves ambiguous same-title films with conflicting provider IDs out of the fallback', async () => {
    const movies = [
        { Id: 'one', Name: 'Same title', ProductionYear: 2018, ProviderIds: { Tmdb: '1' } },
        { Id: 'two', Name: 'Same title', ProductionYear: 2018, ProviderIds: { Tmdb: '2' } },
        { Id: 'no-id', Name: 'Same title', ProductionYear: 2018 },
    ];
    assert.deepEqual(await createLibraryTools({}).findDuplicateMovies([movies]), []);
});

test('does not repeat provider-confirmed movies as a separate title-only group', async () => {
    const movies = [
        { Id: 'one', Name: 'Same film', ProductionYear: 2018, ProviderIds: { Tmdb: '1' } },
        { Id: 'two', Name: 'Alternative title', ProductionYear: 2018, ProviderIds: { Tmdb: '1' } },
    ];
    const groups = await createLibraryTools({}).findDuplicateMovies([movies]);
    assert.deepEqual(groups.map(({ type }) => type), ['provider']);
});

test('aborts the file when a later library page fails', async () => {
    const fs = {
        async roots() { return [{ id: 'downloads', mode: 'writable' }]; },
        async openWrite() { return { id: 'pending' }; },
        async writeChunk() {},
        async commitWrite() { assert.fail('an incomplete export must not finish'); },
        async abortWrite(id) { assert.equal(id, 'pending'); this.aborted = true; },
    };
    const tools = createLibraryTools({ fs });
    const pages = (async function* () { yield [movie('first', 1)]; throw new Error('Connection lost'); })();
    await assert.rejects(tools.saveCsv('Movies', pages, { name: 'Name' }), /Connection lost/);
    assert.equal(fs.aborted, true);
});
