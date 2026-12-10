// These overrides are served only with the Dopame app's copy of Jellyfin Web.
export const compatibilityStyles = `
#reactRoot { isolation: isolate; }
#reactRoot > .backgroundContainer, #reactRoot > .backdropContainer {
    z-index: -1;
    pointer-events: none;
}
#reactRoot > .backgroundContainer { z-index: -2; }

/* The runtime otherwise uses the default 300 × 150 size for these inline SVGs. */
.playedIndicator svg { width: 1em; height: 1em; }

/* Keep the welcome text below the heading and use the runtime's select arrow. */
.wizardStartForm > div:first-child {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1em;
}
.wizardStartForm > div:first-child > * { float: none !important; }
.wizardStartForm > div:first-child + br { display: none; }
.wizardStartForm > p { text-align: start; }
.selectContainer .selectArrowContainer { display: none; }

/* Put the native control over Jellyfin's painted box so Dopame exposes its checked state. */
.userLibraryAccessForm input.emby-checkbox,
input.emby-checkbox.chkEnableAllFolders,
.folderAccess input.emby-checkbox {
    inset: 3px auto auto 0;
    width: 1.85em;
    height: 1.85em;
    opacity: 1;
    z-index: 1;
    appearance: none;
    background: transparent;
    cursor: pointer;
}
.userLibraryAccessForm .checkboxOutline,
label.emby-checkbox-label > input.chkEnableAllFolders ~ .checkboxOutline,
.folderAccess .checkboxOutline { pointer-events: none; }

/* Custom subtitles can overlap the bottom controls. Leave those controls clickable. */
.videoSubtitles, .videoSubtitles * { pointer-events: none; }

#dopame-download-status {
    position: fixed;
    inset: auto 1rem 1rem auto;
    z-index: 99999;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    background: #008577;
    color: white;
}

.MuiDrawer-paper .dopame-library-tools-menu {
    margin: 0.45rem 0.85rem 0.8rem;
    padding: 0.45rem 0 0.2rem;
    border-top: 1px solid rgba(128, 128, 128, 0.32);
}
.dopame-library-tools-menu-heading {
    padding: 0.55rem 0.85rem 0.4rem;
    font-size: 0.82rem;
    font-weight: 600;
    letter-spacing: 0.035em;
    opacity: 0.68;
}
.dopame-library-tools-menu-button {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    width: 100%;
    min-height: 2.8rem;
    padding: 0.55rem 0.85rem;
    border: 0;
    border-radius: 0.35rem;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
}
.dopame-library-tools-menu-button:hover { background: rgba(128, 128, 128, 0.14); }
.dopame-library-tools-menu-icon { flex: 0 0 1.4rem; font-size: 1.25rem; opacity: 0.82; }
.dopame-library-tools-menu-label { line-height: 1.4; }
.dopame-library-tools-menu-button:focus-visible {
    outline: 2px solid #00a4dc;
    outline-offset: -2px;
}
.dopame-library-tools-dialog[open] {
    box-sizing: border-box;
    position: fixed;
    inset: 0;
    z-index: 100000;
    display: flex;
    width: 100vw;
    max-width: none;
    height: 100vh;
    max-height: none;
    margin: 0;
    padding: 0;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: auto;
    border: 0;
    border-radius: 0;
    background: rgba(0, 0, 0, 0.58);
    font: inherit;
}
.dopame-library-tools-header {
    box-sizing: border-box;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    flex: none;
    width: min(var(--dopame-panel-width, 33rem), calc(100vw - 2rem));
    padding: 1.1rem 1.4rem 0.8rem;
    border: 1px solid rgba(128, 128, 128, 0.42);
    border-bottom: 0;
    border-radius: 0.85rem 0.85rem 0 0;
    background: var(--dopame-tool-surface);
    box-shadow: 0 1.2rem 4rem rgba(0, 0, 0, 0.38);
}
.dopame-library-tools-heading h2 {
    margin: 0;
    font-size: 1.35rem;
    line-height: 1.35;
}
.dopame-library-tools-heading p {
    margin: 0.35rem 0 0;
    opacity: 0.78;
}
.dopame-tool-close {
    flex: 0 0 auto;
    width: 2.5rem;
    min-width: 2.5rem;
    height: 2.5rem;
    margin: -0.25rem -0.5rem 0 0;
    border-radius: 50%;
    font-size: 1.5rem;
}
.dopame-library-tools-content {
    box-sizing: border-box;
    width: min(var(--dopame-panel-width, 33rem), calc(100vw - 2rem));
    min-height: 0;
    max-height: calc(100vh - 7rem);
    padding: 0 1.4rem 1.15rem;
    overflow: auto;
    border: 1px solid rgba(128, 128, 128, 0.42);
    border-top: 0;
    border-radius: 0 0 0.85rem 0.85rem;
    background: var(--dopame-tool-surface);
    box-shadow: 0 1.2rem 4rem rgba(0, 0, 0, 0.38);
}
.dopame-tool-picker { --dopame-panel-width: 46rem; }
.dopame-tool-review { --dopame-panel-width: 50rem; }
.dopame-tool-filters {
    display: flex;
    gap: 1.1rem;
    align-items: flex-start;
}
.dopame-tool-filters > .dopame-tool-field { flex: 1 1 12rem; }
.dopame-tool-filters > .dopame-time-field { flex: 0 1 23rem; }
.dopame-tool-field {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    min-width: 0;
    margin: 0 0 0.65rem;
}
.dopame-tool-field .fieldLabel,
.dopame-time-field legend {
    font-size: 0.88rem;
    font-weight: 600;
}
.dopame-library-tools-dialog .dopame-tool-field .emby-select,
.dopame-library-tools-dialog .dopame-tool-field .emby-input {
    box-sizing: border-box;
    width: 100%;
    min-height: 2.55rem;
    padding: 0.35rem 0.55rem;
    border-radius: 0.35rem;
    border: 1px solid rgba(128, 128, 128, 0.48);
    background: var(--dopame-tool-input, #f5f5f5);
    color: inherit;
}
.dopame-library-tools-dialog[data-theme="dark"] { --dopame-tool-input: #292929; }
.dopame-time-field {
    min-width: 0;
    margin: 0 0 1rem;
    padding: 0;
    border: 0;
}
.dopame-time-field legend { margin-bottom: 0.55rem; }
.dopame-time-choices {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
}
.dopame-library-tools-dialog .dopame-time-choice {
    min-width: 4.1rem;
    min-height: 2.2rem;
    margin: 0;
    padding: 0.35rem 0.6rem;
    border: 1px solid rgba(128, 128, 128, 0.46);
    border-radius: 0.45rem;
    background: transparent;
}
.dopame-library-tools-dialog .dopame-time-choice[aria-pressed="true"] {
    border-color: #0079a5;
    background: #0079a5;
    color: #fff;
}
.dopame-custom-time {
    flex-direction: row;
    align-items: center;
    width: max-content;
    margin-top: 0.55rem;
}
.dopame-library-tools-dialog .dopame-custom-time .emby-input { width: 5.5rem; min-height: 2.15rem; }
.dopame-tool-checkbox {
    display: inline-flex;
    align-items: center;
    gap: 0.65rem;
    min-height: 2rem;
    cursor: pointer;
}
.dopame-tool-checkbox input { width: 1.1rem; height: 1.1rem; accent-color: #00a4dc; }
.dopame-library-tools-dialog .dopame-tool-primary {
    min-height: 2.55rem;
    margin: 0;
    padding: 0.55rem 1.2rem;
    border-radius: 0.4rem;
    background: #0079a5;
    color: #fff;
}
.dopame-tool-primary:disabled { opacity: 0.52; cursor: wait; }
.dopame-tool-status {
    min-height: 1.5rem;
    margin: 0.7rem 0 0;
    line-height: 1.5;
    overflow-wrap: anywhere;
}
.dopame-time-results {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
    gap: 0.9rem;
    margin-top: 0.5rem;
}
.dopame-tool-movie-card {
    display: flex;
    min-width: 0;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid rgba(128, 128, 128, 0.35);
    border-radius: 0.55rem;
    color: inherit;
    text-decoration: none;
    transition: border-color 120ms ease, transform 120ms ease;
}
.dopame-tool-movie-card:hover {
    transform: translateY(-2px);
    border-color: #00a4dc;
}
.dopame-tool-movie-card:focus-visible,
.dopame-library-tools-dialog button:focus-visible,
.dopame-library-tools-dialog select:focus-visible,
.dopame-library-tools-dialog input:focus-visible,
.dopame-tool-close:focus-visible {
    outline: 2px solid #00a4dc;
    outline-offset: 2px;
}
.dopame-tool-artwork {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 2 / 3;
    max-height: 11rem;
    overflow: hidden;
    background: rgba(128, 128, 128, 0.18);
}
.dopame-tool-artwork::before {
    content: 'movie';
    font-family: 'Material Icons';
    font-size: 1.85rem;
    opacity: 0.48;
}
.dopame-tool-poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.dopame-tool-movie-details {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.65rem 0.7rem 0.75rem;
}
.dopame-tool-movie-title { overflow-wrap: anywhere; line-height: 1.4; }
.dopame-tool-movie-meta,
.dopame-tool-movie-remaining { font-size: 0.84rem; opacity: 0.78; }
.dopame-tool-review-results { margin-top: 1rem; }
.dopame-tool-stat-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.7rem;
    margin: 0 0 1.15rem;
    padding: 0;
    border: 0;
}
.dopame-tool-stat-card {
    display: flex;
    min-width: 0;
    flex-direction: column;
    gap: 0.32rem;
    padding: 0.85rem 0.9rem;
    border: 1px solid rgba(128, 128, 128, 0.3);
    border-radius: 0.6rem;
    background: color-mix(in srgb, var(--dopame-tool-surface), currentColor 3%);
}
.dopame-tool-stat-label, .dopame-tool-stat-detail, .dopame-tool-muted { margin: 0; font-size: 0.82rem; opacity: 0.72; }
.dopame-tool-stat-value { font-size: clamp(1.05rem, 2.5vw, 1.3rem); line-height: 1.35; overflow-wrap: anywhere; }
.dopame-tool-stat-description { display: flex; flex-direction: column; gap: 0.32rem; margin: 0; }
.dopame-tool-stat-detail { line-height: 1.45; overflow-wrap: anywhere; }
.dopame-tool-breakdown-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.8rem 1.1rem;
}
.dopame-tool-breakdown { min-width: 0; }
.dopame-tool-breakdown:first-child { grid-column: 1 / -1; }
.dopame-tool-breakdown h3 { margin: 0 0 0.55rem; font-size: 0.96rem; }
.dopame-tool-bar-list { display: grid; gap: 0.45rem; margin: 0; padding: 0; list-style: none; }
.dopame-tool-bar-row {
    display: grid;
    grid-template-columns: minmax(5.3rem, 7.5rem) minmax(2rem, 1fr) auto;
    gap: 0.55rem;
    align-items: center;
    min-height: 1.65rem;
}
.dopame-tool-bar-label { overflow-wrap: anywhere; font-size: 0.83rem; }
.dopame-tool-bar-track { display: block; min-width: 0.15rem; height: 0.48rem; overflow: hidden; border-radius: 999px; background: rgba(128, 128, 128, 0.15); }
.dopame-tool-bar-value {
    display: block;
    min-width: 0;
    height: 0.48rem;
    border-radius: 999px;
    background: linear-gradient(90deg, #00a4dc, #3eb9d0);
}
.dopame-tool-bar-count { min-width: 2rem; font-size: 0.81rem; text-align: end; }
.dopame-tool-duplicate-group {
    margin-top: 0.8rem;
    overflow: hidden;
    border: 1px solid rgba(128, 128, 128, 0.34);
    border-radius: 0.6rem;
}
.dopame-tool-duplicate-heading {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.65rem;
    align-items: baseline;
    padding: 0.7rem 0.85rem;
    background: rgba(128, 128, 128, 0.1);
}
.dopame-tool-duplicate-heading h3 { margin: 0; font-size: 0.9rem; }
.dopame-tool-duplicate-sources { opacity: 0.72; font-size: 0.78rem; }
.dopame-tool-duplicate-item {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    min-height: 3.2rem;
    padding: 0.35rem 0.85rem;
    border-top: 1px solid rgba(128, 128, 128, 0.2);
    color: inherit;
    text-decoration: none;
}
.dopame-tool-duplicate-item:hover { background: rgba(128, 128, 128, 0.1); }
.dopame-tool-duplicate-item:focus-visible { outline: 2px solid #00a4dc; outline-offset: -2px; }
.dopame-tool-duplicate-artwork {
    position: relative;
    display: grid;
    place-items: center;
    flex: 0 0 1.85rem;
    width: 1.85rem;
    height: 2.75rem;
    overflow: hidden;
    border-radius: 0.25rem;
    background: rgba(128, 128, 128, 0.2);
}
.dopame-tool-duplicate-artwork > .material-icons { font-size: 1.1rem; opacity: 0.6; }
.dopame-tool-duplicate-artwork img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.dopame-tool-duplicate-details { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 0.15rem; }
.dopame-tool-duplicate-details strong { overflow-wrap: anywhere; line-height: 1.35; }
.dopame-tool-duplicate-details span { opacity: 0.72; font-size: 0.82rem; overflow-wrap: anywhere; }
.dopame-tool-duplicate-open { font-size: 1.35rem; opacity: 0.72; }
@media (max-width: 620px) {
    .dopame-tool-filters { display: block; }
    .dopame-tool-stat-grid { grid-template-columns: 1fr; }
    .dopame-tool-breakdown-grid { grid-template-columns: 1fr; }
    .dopame-tool-breakdown:first-child { grid-column: auto; }
}
@media (max-height: 440px) {
    .dopame-library-tools-content { max-height: calc(100vh - 9rem); }
}
@media (max-width: 480px) {
    .dopame-library-tools-header,
    .dopame-library-tools-content { width: calc(100vw - 1rem); }
    .dopame-library-tools-header { padding: 1rem 1rem 0.75rem; }
    .dopame-library-tools-content { padding: 0 1rem 1rem; }
    .dopame-time-results { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

input:not([type="range"]), textarea, [contenteditable="true"],
main :is(h1, h2, h3, p, label), .wizardPage :is(h1, p, label),
.dopame-tool-review-results :is(h3, p, dt, dd, span, strong),
.cardText, .cardText a, .itemMiscInfo {
    -webkit-user-select: text !important;
    user-select: text !important;
}
`;

export function installMouseSelection() {
    // HTML ignores pattern on number inputs. Dopame 1205 applies it during form validation.
    const numberWithPattern = 'input[type="number"][pattern]';
    const playerSlider = 'input[type="range"]:is(.osdPositionSlider, .osdVolumeSlider, .subtitleSyncSlider):not([aria-label])';
    function namePlayerSlider(input) {
        const chinese = (document.documentElement.lang || navigator.language).startsWith('zh');
        if (input.classList.contains('osdPositionSlider')) {
            input.setAttribute('aria-label', chinese ? '播放进度' : 'Playback position');
        } else if (input.classList.contains('osdVolumeSlider')) {
            input.setAttribute('aria-label', chinese ? '音量' : 'Volume');
        } else {
            input.setAttribute('aria-label', chinese ? '字幕同步' : 'Subtitle offset');
        }
    }
    function normalizeFields(node) {
        if (node.matches?.(numberWithPattern)) node.removeAttribute('pattern');
        node.querySelectorAll?.(numberWithPattern).forEach((input) => input.removeAttribute('pattern'));
        if (node.matches?.(playerSlider)) namePlayerSlider(node);
        node.querySelectorAll?.(playerSlider).forEach(namePlayerSlider);
    }
    normalizeFields(document);
    new MutationObserver((records) => {
        for (const record of records) {
            if (record.type === 'attributes') {
                if (record.target.matches(numberWithPattern)) record.target.removeAttribute('pattern');
            } else {
                record.addedNodes.forEach(normalizeFields);
            }
        }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['type', 'pattern'] });

    const editable = 'textarea, input:not([type]), input:is([type="text"], [type="search"], [type="password"], [type="email"], [type="tel"], [type="url"])';
    const context = document.createElement('canvas').getContext('2d');
    const characters = typeof Intl.Segmenter === 'function'
        ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
        : null;
    let drag;

    function inputOffset(input, x) {
        const bounds = input.getBoundingClientRect();
        const style = getComputedStyle(input);
        const pixels = (value) => parseFloat(value) || 0;
        const left = pixels(style.borderLeftWidth) + pixels(style.paddingLeft);
        const right = pixels(style.borderRightWidth) + pixels(style.paddingRight);
        const width = bounds.width - left - right;
        context.font = style.font;
        const text = input.type === 'password' ? '•'.repeat(input.value.length) : input.value;
        const spacing = pixels(style.letterSpacing);
        const measure = (end) => context.measureText(text.slice(0, end)).width + spacing * end;
        let position = x - bounds.left - left + input.scrollLeft;
        const unused = Math.max(0, width - measure(text.length));
        if (style.textAlign === 'center') position -= unused / 2;
        if (style.textAlign === 'right' || (style.textAlign === 'end' && style.direction === 'ltr')
            || (style.textAlign === 'start' && style.direction === 'rtl')) position -= unused;
        if (style.direction === 'rtl') position = measure(text.length) - position;

        // Use grapheme boundaries so dragging never splits a visible character.
        const stops = [];
        if (characters) {
            for (const { index } of characters.segment(input.value)) stops.push(index);
        } else {
            let index = 0;
            for (const character of input.value) {
                stops.push(index);
                index += character.length;
            }
        }
        stops.push(text.length);
        let low = 0;
        let high = stops.length - 1;
        while (low < high) {
            const middle = (low + high) >> 1;
            if (position <= (measure(stops[middle]) + measure(stops[middle + 1])) / 2) high = middle;
            else low = middle + 1;
        }
        return stops[low];
    }

    function textareaOffset(input, x, y) {
        const bounds = input.getBoundingClientRect();
        const style = getComputedStyle(input);
        const mirror = document.createElement('div');
        Object.assign(mirror.style, {
            position: 'fixed', left: bounds.left + 'px', top: bounds.top + 'px',
            width: input.clientWidth + 'px', height: input.clientHeight + 'px',
            boxSizing: 'border-box', margin: '0', padding: style.padding,
            borderTop: style.borderTopWidth + ' solid transparent',
            borderLeft: style.borderLeftWidth + ' solid transparent',
            overflow: 'hidden', opacity: '0', zIndex: '2147483647',
            font: style.font, letterSpacing: style.letterSpacing,
            textAlign: style.textAlign, direction: style.direction,
            whiteSpace: input.wrap === 'off' ? 'pre' : 'pre-wrap', overflowWrap: 'break-word',
            userSelect: 'text',
        });
        mirror.textContent = input.value + '\u200b';
        document.body.append(mirror);
        let offset;
        try {
            mirror.scrollTop = input.scrollTop;
            mirror.scrollLeft = input.scrollLeft;
            const point = document.caretPositionFromPoint?.(
                Math.max(bounds.left + 1, Math.min(x, bounds.right - 2)),
                Math.max(bounds.top + 1, Math.min(y, bounds.bottom - 2)),
            );
            if (point?.offsetNode === mirror.firstChild) offset = Math.min(point.offset, input.value.length);
        } finally {
            mirror.remove();
        }
        return offset ?? (y < bounds.top + bounds.height / 2 ? 0 : input.value.length);
    }

    function offsetAt(input, event) {
        return input.tagName === 'TEXTAREA'
            ? textareaOffset(input, event.clientX, event.clientY)
            : inputOffset(input, event.clientX);
    }

    function updateSelection(event) {
        const end = offsetAt(drag.input, event);
        drag.input.setSelectionRange(Math.min(drag.start, end), Math.max(drag.start, end),
            end < drag.start ? 'backward' : 'forward');
    }

    document.addEventListener('mousedown', (event) => {
        if (event.button !== 0 || !context) return;
        const input = event.target.closest?.(editable);
        if (!input || input.disabled || typeof input.selectionStart !== 'number') return;
        // The Dopame renderer sends mouse events to inputs but leaves their selection unchanged.
        event.preventDefault();
        input.focus();
        const position = offsetAt(input, event);
        const anchor = input.selectionDirection === 'backward' ? input.selectionEnd : input.selectionStart;
        drag = { input, start: event.shiftKey ? anchor : position };
        updateSelection(event);
    }, true);
    document.addEventListener('mousemove', (event) => {
        if (!drag) return;
        if (!(event.buttons & 1)) {
            drag = undefined;
            return;
        }
        updateSelection(event);
    }, true);
    document.addEventListener('mouseup', (event) => {
        if (drag && event.button === 0) {
            updateSelection(event);
            drag = undefined;
        }
    }, true);
    window.addEventListener('blur', () => { drag = undefined; });
}
