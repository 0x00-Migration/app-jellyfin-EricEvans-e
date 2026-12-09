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

input:not([type="range"]), textarea, [contenteditable="true"],
main :is(h1, h2, h3, p, label), .wizardPage :is(h1, p, label),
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
