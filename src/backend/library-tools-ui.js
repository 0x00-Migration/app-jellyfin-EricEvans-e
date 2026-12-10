export function installJellyfinLibraryTools(document, windowObject, fs, createTools) {
    const chinese = () => (document.documentElement.lang || windowObject.navigator.language).toLowerCase().startsWith('zh');
    const chineseLabels = {
        picker: '按看片时间挑片',
        pickerDescription: '选择一部能在可用时间内看完的未看电影。',
        export: '导出媒体库',
        exportDescription: '将当前账号可见的电影信息保存为 CSV。',
        overview: '媒体库概览',
        overviewDescription: '查看当前账号可访问的电影数量、观看情况与片源构成。',
        duplicates: '查找重复影片',
        duplicatesDescription: '查看可能重复的影片记录，并打开原版详情核对。',
        toolHeading: 'Dopame 功能',
        close: '关闭',
        library: '电影媒体库',
        budget: '看片时间上限（分钟）',
        watched: '包含已看影片',
        find: '寻找影片',
        loadingLibraries: '正在读取可访问的媒体库…',
        loadingMovies: '正在查找符合时长的影片…',
        scanningMovies: '已检查 {count} 部影片…',
        noMovies: '没有符合时长的影片。可增加时间上限或包含已看影片。',
        found: '找到 {count} 部影片',
        showingFirst: '显示片长最接近上限的前 {shown} 部。',
        minutes: '{minutes} 分钟',
        remaining: '还剩 {minutes} 分钟',
        openMovie: '打开影片详情：{title}，片长 {runtime} 分钟',
        exportButton: '导出 CSV 到下载文件夹',
        exporting: '正在读取媒体库并导出 CSV…',
        exportProgress: '已读取 {count} 部影片，正在写入 CSV…',
        exported: '已导出 {count} 部影片到「下载」：{filename}',
        summarizeButton: '生成媒体库概览',
        duplicateButton: '检查重复影片',
        checkedMovies: '已检查 {count} 部影片…',
        movieCount: '影片数量',
        summaryReady: '已统计 {count} 部影片。',
        watchStatus: '观看状态',
        watchedCount: '已看 {count} 部',
        unwatchedCount: '未看 {count} 部',
        totalRuntime: '片库总时长',
        runtimeDetail: '基于 {count} 部时长已知的影片',
        decades: '上映年代',
        videoCodecs: '视频编码',
        audioCodecs: '音频编码',
        unknown: '未标注',
        hourUnit: '{hours} 小时',
        minuteUnit: '{minutes} 分钟',
        secondUnit: '{seconds} 秒',
        duplicateGroups: '找到 {count} 组重复候选',
        noDuplicates: '没有发现重复候选影片。',
        providerMatch: '外部影片 ID 一致',
        titleMatch: '片名和年份相同 · 请人工核对',
        providerSources: '匹配标识：{providers}',
        openDuplicateMovie: '打开影片详情：{title}，{details}',
        noLibraries: '当前账号没有可用的电影媒体库。',
        name: '片名',
        type: '类型',
        year: '年份',
        runtime: '时长（秒）',
        video: '视频编码',
        audio: '音频编码',
        played: '观看状态',
        watchedLabel: '已看',
        unwatchedLabel: '未看',
        failed: '操作失败：{reason}',
    };
    const englishLabels = {
        picker: 'Pick a movie by time',
        pickerDescription: 'Find an unwatched movie that fits the time you have.',
        export: 'Export movie library',
        exportDescription: 'Save movie details visible to your account as CSV.',
        overview: 'Library overview',
        overviewDescription: 'Review visible movie counts, watch status, and media formats.',
        duplicates: 'Find duplicate movies',
        duplicatesDescription: 'Review possible duplicate entries and open their Jellyfin details.',
        toolHeading: 'Dopame tools',
        close: 'Close',
        library: 'Movie library',
        budget: 'Maximum watch time (minutes)',
        watched: 'Include watched movies',
        find: 'Find movies',
        loadingLibraries: 'Loading accessible libraries…',
        loadingMovies: 'Finding movies that fit…',
        scanningMovies: 'Checked {count} movies…',
        noMovies: 'No movies fit that time. Increase the limit or include watched movies.',
        found: 'Found {count} movies',
        showingFirst: 'Showing the {shown} closest matches.',
        minutes: '{minutes} min',
        remaining: '{minutes} min remaining',
        openMovie: 'Open details for {title}, {runtime} minutes long',
        exportButton: 'Export CSV to Downloads',
        exporting: 'Reading the library and exporting CSV…',
        exportProgress: 'Read {count} movies. Writing CSV…',
        exported: 'Exported {count} movies to Downloads: {filename}',
        summarizeButton: 'Build library overview',
        duplicateButton: 'Check for duplicates',
        checkedMovies: 'Checked {count} movies…',
        movieCount: 'Movies',
        summaryReady: 'Summarized {count} movies.',
        watchStatus: 'Watch status',
        watchedCount: '{count} watched',
        unwatchedCount: '{count} unwatched',
        totalRuntime: 'Total runtime',
        runtimeDetail: 'Based on {count} movies with a known runtime',
        decades: 'Release decades',
        videoCodecs: 'Video codecs',
        audioCodecs: 'Audio codecs',
        unknown: 'Unspecified',
        hourUnit: '{hours} hr',
        minuteUnit: '{minutes} min',
        secondUnit: '{seconds} sec',
        duplicateGroups: 'Found {count} possible duplicate groups',
        noDuplicates: 'No possible duplicate entries found.',
        providerMatch: 'Matching external movie IDs',
        titleMatch: 'Same title and year · review manually',
        providerSources: 'Matching IDs: {providers}',
        openDuplicateMovie: 'Open movie details: {title}, {details}',
        noLibraries: 'This account has no accessible movie libraries.',
        name: 'Title',
        type: 'Type',
        year: 'Year',
        runtime: 'Runtime (seconds)',
        video: 'Video codec',
        audio: 'Audio codec',
        played: 'Watch status',
        watchedLabel: 'Watched',
        unwatchedLabel: 'Unwatched',
        failed: 'Could not finish: {reason}',
    };

    const words = (key, values = {}) => (chinese() ? chineseLabels : englishLabels)[key].replace(/\{(\w+)\}/g, (match, name) =>
        name in values ? String(values[name]) : match);
    let nextDialogId = 0;
    const tools = () => createTools({
        origin: windowObject.location.origin,
        client: windowObject.ApiClient,
        fetch: windowObject.fetch.bind(windowObject),
        fs,
    });

    function node(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    function makeSelect(labelText) {
        const field = node('label', 'dopame-tool-field');
        field.append(node('span', 'fieldLabel', labelText));
        const select = node('select', 'emby-select');
        select.setAttribute('aria-label', labelText);
        field.append(select);
        return { field, select };
    }

    function focusDrawerButton() {
        const standard = document.querySelector('.mainDrawerButton');
        if (standard?.isConnected && standard.getBoundingClientRect().width > 0) {
            standard.focus();
            return;
        }
        document.querySelector('.MuiAppBar-root [aria-label="打开菜单"]')?.focus();
    }

    function makeDialog(title, description) {
        const dialog = node('dialog', 'dopame-library-tools-dialog');
        dialog.setAttribute('aria-label', title);
        const header = node('header', 'dopame-library-tools-header');
        const text = node('div', 'dopame-library-tools-heading');
        const heading = node('h2', '', title);
        heading.id = 'dopame-dialog-title-' + (++nextDialogId);
        dialog.setAttribute('aria-labelledby', heading.id);
        text.append(heading, node('p', '', description));
        const close = node('button', 'emby-button paper-icon-button-light dopame-tool-close', '×');
        close.type = 'button';
        close.setAttribute('aria-label', words('close'));
        close.addEventListener('click', () => dialog.close());
        header.append(text, close);
        dialog.append(header);
        document.body.append(dialog);
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog) dialog.close();
        });
        dialog.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                dialog.close();
            }
        });
        dialog.addEventListener('close', () => {
            dialog.remove();
            focusDrawerButton();
        });
        const drawer = document.querySelector('.mainDrawer') || document.querySelector('.MuiDrawer-paper');
        const colorSource = drawer || document.body;
        const style = windowObject.getComputedStyle(colorSource);
        const background = style.backgroundColor.match(/\d+/g)?.slice(0, 3).map(Number) || [28, 28, 28];
        const luminance = (background[0] * 299 + background[1] * 587 + background[2] * 114) / 1000;
        dialog.style.color = style.color;
        dialog.style.setProperty('--dopame-tool-surface', luminance < 128 ? '#191919' : '#ffffff');
        dialog.dataset.theme = luminance < 128 ? 'dark' : 'light';
        dialog.style.colorScheme = luminance < 128 ? 'dark' : 'light';
        dialog.showModal();
        return dialog;
    }

    function addStatus(parent) {
        const status = node('p', 'dopame-tool-status');
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        parent.append(status);
        return status;
    }

    function fillLibraries(select, libraries) {
        libraries.forEach((library) => {
            const option = node('option', '', library.Name);
            option.value = library.Id;
            select.append(option);
        });
    }

    function runtimeMinutes(item) {
        return Math.ceil(item.RunTimeTicks / 600_000_000);
    }

    function reviewDialog(title, description, action, review) {
        const dialog = makeDialog(words(title), words(description));
        dialog.classList.add('dopame-tool-review');
        const content = node('div', 'dopame-library-tools-content');
        const { field, select } = makeSelect(words('library'));
        const button = node('button', 'emby-button raised dopame-tool-primary', words(action));
        button.type = 'button';
        button.disabled = true;
        content.append(field, button);
        const status = addStatus(content);
        const results = node('div', 'dopame-tool-review-results');
        content.append(results);
        dialog.append(content);

        select.addEventListener('change', () => {
            results.replaceChildren();
            status.textContent = '';
        });
        button.addEventListener('click', async () => {
            results.replaceChildren();
            button.disabled = true;
            select.disabled = true;
            status.textContent = words('checkedMovies', { count: 0 });
            const api = tools();
            const libraryId = select.value;
            async function* pages(fields) {
                let count = 0;
                for await (const page of api.itemPages(libraryId, { fields })) {
                    if (!dialog.open) return;
                    count += page.length;
                    status.textContent = words('checkedMovies', { count });
                    yield page;
                }
            }
            try {
                await review({ api, pages, results, status, dialog });
            } catch (error) {
                if (dialog.open) status.textContent = words('failed', { reason: error.message });
            } finally {
                button.disabled = false;
                select.disabled = false;
            }
        });

        status.textContent = words('loadingLibraries');
        void tools().getLibraries().then((libraries) => {
            if (!dialog.open) return;
            fillLibraries(select, libraries);
            status.textContent = libraries.length ? '' : words('noLibraries');
            button.disabled = !libraries.length;
        }).catch((error) => {
            if (dialog.open) status.textContent = words('failed', { reason: error.message });
        });
        select.focus();
    }

    function showPicker() {
        const dialog = makeDialog(words('picker'), words('pickerDescription'));
        dialog.classList.add('dopame-tool-picker');
        const content = node('div', 'dopame-library-tools-content');
        const filters = node('div', 'dopame-tool-filters');
        const { field, select } = makeSelect(words('library'));
        filters.append(field);

        const timeField = node('fieldset', 'dopame-tool-field dopame-time-field');
        timeField.append(node('legend', 'fieldLabel', words('budget')));
        const choices = node('div', 'dopame-time-choices');
        const presets = [30, 45, 60, 90].map((minutes) => {
            const button = node('button', 'emby-button dopame-time-choice', words('minutes', { minutes }));
            button.type = 'button';
            button.dataset.minutes = String(minutes);
            button.setAttribute('aria-pressed', minutes === 60 ? 'true' : 'false');
            choices.append(button);
            return button;
        });
        const customLabel = node('label', 'dopame-tool-field dopame-custom-time');
        customLabel.append(node('span', 'fieldLabel', chinese() ? '自定义' : 'Custom'));
        const customInput = node('input', 'emby-input');
        customInput.type = 'number';
        customInput.min = '1';
        customInput.max = '600';
        customInput.value = '60';
        customInput.inputMode = 'numeric';
        customInput.setAttribute('aria-label', words('budget'));
        customLabel.append(customInput);
        timeField.append(choices, customLabel);

        const includeWatchedLabel = node('label', 'dopame-tool-checkbox');
        const includeWatched = node('input', '');
        includeWatched.type = 'checkbox';
        includeWatchedLabel.append(includeWatched, node('span', '', words('watched')));
        timeField.append(includeWatchedLabel);
        filters.append(timeField);
        content.append(filters);

        const findButton = node('button', 'emby-button raised dopame-tool-primary', words('find'));
        findButton.type = 'button';
        findButton.disabled = true;
        content.append(findButton);
        const status = addStatus(content);
        const results = node('div', 'dopame-time-results');
        results.setAttribute('aria-live', 'polite');
        content.append(results);
        dialog.append(content);

        let selectedMinutes = 60;
        function updatePresetState() {
            presets.forEach((button) => button.setAttribute(
                'aria-pressed', Number(button.dataset.minutes) === selectedMinutes ? 'true' : 'false',
            ));
        }
        presets.forEach((button) => button.addEventListener('click', () => {
            selectedMinutes = Number(button.dataset.minutes);
            customInput.value = String(selectedMinutes);
            updatePresetState();
        }));
        customInput.addEventListener('input', () => {
            selectedMinutes = Number(customInput.value);
            updatePresetState();
        });

        findButton.addEventListener('click', async () => {
            const minutes = selectedMinutes;
            const unwatchedOnly = !includeWatched.checked;
            results.replaceChildren();
            if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
                status.textContent = words('failed', { reason: chinese() ? '看片时间须为 1–600 分钟。' : 'Enter 1–600 minutes.' });
                customInput.focus();
                return;
            }
            findButton.disabled = true;
            status.textContent = words('loadingMovies');
            try {
                const api = tools();
                const client = windowObject.ApiClient;
                const movies = [];
                for await (const page of api.itemPages(select.value)) {
                    if (!dialog.open) return;
                    movies.push(...page);
                    status.textContent = words('scanningMovies', { count: movies.length });
                }
                const matches = api.pickMovies(movies, minutes, unwatchedOnly);
                const visibleMatches = matches.slice(0, 60);
                status.textContent = matches.length
                    ? words('found', { count: matches.length }) + (matches.length > visibleMatches.length
                        ? ' ' + words('showingFirst', { shown: visibleMatches.length }) : '')
                    : words('noMovies');
                visibleMatches.forEach((movie) => {
                    const runtime = runtimeMinutes(movie);
                    const card = node('a', 'dopame-tool-movie-card');
                    const destination = '#/details?id=' + encodeURIComponent(movie.Id)
                        + '&serverId=' + encodeURIComponent(client.serverId());
                    card.href = destination;
                    card.setAttribute('aria-label', words('openMovie', { title: movie.Name, runtime }));
                    card.addEventListener('click', (event) => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        dialog.close();
                        // Dopame can update the hash without notifying Jellyfin's router.
                        windowObject.location.assign('/web/index.html?dopameTool=watch-time' + destination);
                    });
                    const artwork = node('span', 'dopame-tool-artwork');
                    if (movie.ImageTags?.Primary) {
                        const poster = node('img', 'dopame-tool-poster');
                        poster.alt = '';
                        poster.loading = 'lazy';
                        poster.decoding = 'async';
                        poster.src = client.getImageUrl(movie.Id, {
                            type: 'Primary', tag: movie.ImageTags.Primary, maxWidth: 360,
                        });
                        poster.addEventListener('error', () => poster.remove(), { once: true });
                        artwork.append(poster);
                    }
                    card.append(artwork);
                    const details = node('span', 'dopame-tool-movie-details');
                    details.append(node('strong', 'dopame-tool-movie-title', movie.Name));
                    details.append(node('span', 'dopame-tool-movie-meta',
                        [movie.ProductionYear, words('minutes', { minutes: runtime }),
                            words(movie.UserData?.Played ? 'watchedLabel' : 'unwatchedLabel')].filter(Boolean).join(' · ')));
                    details.append(node('span', 'dopame-tool-movie-remaining',
                        words('remaining', { minutes: minutes - runtime })));
                    card.append(details);
                    results.append(card);
                });
            } catch (error) {
                status.textContent = words('failed', { reason: error.message });
            } finally {
                findButton.disabled = false;
            }
        });

        status.textContent = words('loadingLibraries');
        void tools().getLibraries().then((libraries) => {
            fillLibraries(select, libraries);
            status.textContent = libraries.length ? '' : words('noLibraries');
            findButton.disabled = !libraries.length;
        }).catch((error) => {
            status.textContent = words('failed', { reason: error.message });
            findButton.disabled = true;
        });
        select.focus();
    }

    function showExporter() {
        const dialog = makeDialog(words('export'), words('exportDescription'));
        const content = node('div', 'dopame-library-tools-content');
        const { field, select } = makeSelect(words('library'));
        content.append(field);
        const exportButton = node('button', 'emby-button raised dopame-tool-primary', words('exportButton'));
        exportButton.type = 'button';
        exportButton.disabled = true;
        content.append(exportButton);
        const status = addStatus(content);
        dialog.append(content);

        exportButton.addEventListener('click', async () => {
            const library = libraries.find((entry) => entry.Id === select.value);
            if (!library) {
                status.textContent = words('noLibraries');
                return;
            }
            exportButton.disabled = true;
            status.textContent = words('exporting');
            try {
                const api = tools();
                let readCount = 0;
                const pages = (async function* () {
                    for await (const page of api.itemPages(library.Id)) {
                        if (!dialog.open) throw new Error(words('close'));
                        readCount += page.length;
                        status.textContent = words('exportProgress', { count: readCount });
                        yield page;
                    }
                })();
                const result = await api.saveCsv(library.Name, pages, {
                    name: words('name'), type: words('type'), year: words('year'), runtime: words('runtime'),
                    video: words('video'), audio: words('audio'), played: words('played'),
                    watched: words('watchedLabel'), unwatched: words('unwatchedLabel'),
                });
                status.textContent = words('exported', result);
            } catch (error) {
                status.textContent = words('failed', { reason: error.message });
            } finally {
                exportButton.disabled = false;
            }
        });

        let libraries = [];
        status.textContent = words('loadingLibraries');
        void tools().getLibraries().then((items) => {
            libraries = items;
            fillLibraries(select, libraries);
            status.textContent = libraries.length ? '' : words('noLibraries');
            exportButton.disabled = !libraries.length;
        }).catch((error) => {
            status.textContent = words('failed', { reason: error.message });
            exportButton.disabled = true;
        });
        select.focus();
    }

    function showOverview() {
        reviewDialog('overview', 'overviewDescription', 'summarizeButton', async ({ api, pages, results, status, dialog }) => {
            const summary = await api.summarizeMovies(pages());
            if (!dialog.open) return;
            const number = new Intl.NumberFormat(chinese() ? 'zh-CN' : 'en-US');
            const seconds = Math.round(summary.runtimeTicks / 10_000_000);
            const hours = Math.floor(seconds / 3600);
            const minutes = Math.floor((seconds % 3600) / 60);
            const remainder = seconds % 60;
            const runtime = [
                hours ? words('hourUnit', { hours: number.format(hours) }) : '',
                minutes ? words('minuteUnit', { minutes: number.format(minutes) }) : '',
                remainder || !seconds ? words('secondUnit', { seconds: number.format(remainder) }) : '',
            ].filter(Boolean).join(' ');

            const cards = node('dl', 'dopame-tool-stat-grid');
            for (const [title, value, detail] of [
                [words('movieCount'), number.format(summary.total)],
                [words('totalRuntime'), summary.runtimeKnown ? runtime : words('unknown'),
                    words('runtimeDetail', { count: number.format(summary.runtimeKnown) })],
                [words('watchStatus'), words('watchedCount', { count: number.format(summary.watched) }),
                    words('unwatchedCount', { count: number.format(summary.unwatched) })],
            ]) {
                const card = node('div', 'dopame-tool-stat-card');
                const description = node('dd', 'dopame-tool-stat-description');
                description.append(node('strong', 'dopame-tool-stat-value', value));
                if (detail) description.append(node('span', 'dopame-tool-stat-detail', detail));
                card.append(node('dt', 'dopame-tool-stat-label', title), description);
                cards.append(card);
            }

            const breakdowns = node('div', 'dopame-tool-breakdown-grid');
            for (const [title, entries, formatLabel] of [
                [words('decades'), summary.decades, (decade) => decade + (chinese() ? ' 年代' : 's')],
                [words('videoCodecs'), summary.video, (codec) => codec.toUpperCase()],
                [words('audioCodecs'), summary.audio, (codec) => codec.toUpperCase()],
            ]) {
                const section = node('section', 'dopame-tool-breakdown');
                section.append(node('h3', '', title));
                const list = node('ul', 'dopame-tool-bar-list');
                const maximum = entries.reduce((max, [, count]) => Math.max(max, count), 1);
                for (const [key, count] of entries) {
                    const row = node('li', 'dopame-tool-bar-row');
                    const track = node('span', 'dopame-tool-bar-track');
                    track.setAttribute('aria-hidden', 'true');
                    const bar = node('span', 'dopame-tool-bar-value');
                    bar.style.width = Math.round(count / maximum * 100) + '%';
                    track.append(bar);
                    row.append(node('span', 'dopame-tool-bar-label', key === null ? words('unknown') : formatLabel(key)),
                        track, node('span', 'dopame-tool-bar-count', number.format(count)));
                    list.append(row);
                }
                section.append(entries.length ? list : node('p', 'dopame-tool-muted', '—'));
                breakdowns.append(section);
            }
            results.append(cards, breakdowns);
            status.textContent = words('summaryReady', { count: number.format(summary.total) });
        });
    }

    function showDuplicateFinder() {
        reviewDialog('duplicates', 'duplicatesDescription', 'duplicateButton', async ({ api, pages, results, status, dialog }) => {
            const groups = await api.findDuplicateMovies(pages('ProviderIds,Path'));
            if (!dialog.open) return;
            const client = windowObject.ApiClient;
            status.textContent = groups.length ? words('duplicateGroups', { count: groups.length }) : words('noDuplicates');

            for (const group of groups) {
                const section = node('article', 'dopame-tool-duplicate-group');
                const heading = node('header', 'dopame-tool-duplicate-heading');
                heading.append(node('h3', '', words(group.type === 'provider' ? 'providerMatch' : 'titleMatch')));
                if (group.providers.length) {
                    heading.append(node('span', 'dopame-tool-duplicate-sources', words('providerSources', {
                        providers: group.providers.map((provider) => provider.toUpperCase()).join(' · '),
                    })));
                }
                section.append(heading);
                for (const movie of group.items) {
                    const destination = '#/details?id=' + encodeURIComponent(movie.Id)
                        + '&serverId=' + encodeURIComponent(client.serverId());
                    const link = node('a', 'dopame-tool-duplicate-item');
                    link.href = '/web/index.html?dopameTool=duplicate-review' + destination;
                    const title = movie.Name || words('unknown');
                    const filename = movie.Path?.split(/[\\/]/).at(-1);
                    const metadata = [movie.ProductionYear || words('unknown'), filename].filter(Boolean).join(' · ');
                    link.setAttribute('aria-label', words('openDuplicateMovie', { title, details: metadata }));
                    link.addEventListener('click', (event) => {
                        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        dialog.close();
                        windowObject.location.assign(link.href);
                    });
                    const artwork = node('span', 'dopame-tool-duplicate-artwork');
                    artwork.setAttribute('aria-hidden', 'true');
                    artwork.append(node('span', 'material-icons', 'movie'));
                    if (movie.ImageTags?.Primary) {
                        const poster = node('img');
                        poster.alt = '';
                        poster.loading = 'lazy';
                        poster.decoding = 'async';
                        poster.src = client.getImageUrl(movie.Id, {
                            type: 'Primary', tag: movie.ImageTags.Primary, maxWidth: 240,
                        });
                        poster.addEventListener('error', () => poster.remove(), { once: true });
                        artwork.append(poster);
                    }
                    const details = node('span', 'dopame-tool-duplicate-details');
                    details.append(node('strong', '', title), node('span', '', metadata));
                    const chevron = node('span', 'dopame-tool-duplicate-open', '›');
                    chevron.setAttribute('aria-hidden', 'true');
                    link.append(artwork, details, chevron);
                    section.append(link);
                }
                results.append(section);
            }
        });
    }

    function addMenuButton(group, icon, label, openDialog, key) {
        if (group.querySelector('[data-dopame-tool="' + key + '"]')) return;
        const button = node('button', 'dopame-library-tools-menu-button', '');
        button.type = 'button';
        button.dataset.dopameTool = key;
        button.setAttribute('aria-label', label);
        const glyph = node('span', 'material-icons dopame-library-tools-menu-icon', icon);
        glyph.setAttribute('aria-hidden', 'true');
        button.append(glyph, node('span', 'dopame-library-tools-menu-label', label));
        button.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') event.stopPropagation();
        });
        button.addEventListener('click', () => {
            const drawer = button.closest('.MuiDrawer-root');
            if (!drawer) {
                openDialog();
                return;
            }
            // Let the native drawer close before opening a second modal.
            const observer = new MutationObserver(() => {
                if (!drawer.classList.contains('MuiModal-hidden')) return;
                observer.disconnect();
                openDialog();
            });
            observer.observe(drawer, { attributes: true, attributeFilter: ['class'] });
        });
        group.append(button);
    }

    function mountMenu() {
        const drawerContent = document.querySelector('.MuiDrawer-paper > [role="presentation"]');
        if (drawerContent) {
            let group = drawerContent.querySelector('.dopame-library-tools-menu');
            if (!group) {
                group = node('section', 'dopame-library-tools-menu');
                group.append(node('h3', 'dopame-library-tools-menu-heading', words('toolHeading')));
                drawerContent.append(group);
            }
            addMenuButton(group, 'schedule', words('picker'), showPicker, 'watch-time');
            addMenuButton(group, 'file_download', words('export'), showExporter, 'library-export');
            addMenuButton(group, 'insights', words('overview'), showOverview, 'library-overview');
            addMenuButton(group, 'content_copy', words('duplicates'), showDuplicateFinder, 'duplicate-review');
        }

        const menu = document.querySelector('.mainDrawer .customMenuOptions');
        if (menu) {
            addMenuButton(menu, 'schedule', words('picker'), showPicker, 'watch-time');
            addMenuButton(menu, 'file_download', words('export'), showExporter, 'library-export');
            addMenuButton(menu, 'insights', words('overview'), showOverview, 'library-overview');
            addMenuButton(menu, 'content_copy', words('duplicates'), showDuplicateFinder, 'duplicate-review');
        }
    }

    mountMenu();
    const observer = new MutationObserver(mountMenu);
    observer.observe(document.documentElement, { childList: true, subtree: true });
}
