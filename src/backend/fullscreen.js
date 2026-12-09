export function installFullscreenButton(document, windowControl) {
    const selector = '.btnFullscreen';
    let previousState = windowControl.state === 'filled' ? 'filled' : 'normal';

    function updateButton() {
        const button = document.querySelector(selector);
        if (!button) return;
        const fullscreen = windowControl.state === 'fullscreen';
        const chinese = document.documentElement.lang?.startsWith('zh');
        const label = fullscreen ? (chinese ? '退出全屏' : 'Exit full screen') : (chinese ? '全屏' : 'Fullscreen');
        button.setAttribute('aria-label', label);
        button.setAttribute('title', label + ' (F)');
        button.setAttribute('aria-pressed', String(fullscreen));
        const icon = button.querySelector?.('.material-icons');
        icon?.classList.toggle('fullscreen', !fullscreen);
        icon?.classList.toggle('fullscreen_exit', fullscreen);
    }

    function toggleFullscreen() {
        if (windowControl.state === 'fullscreen') {
            windowControl.requestState(previousState);
        } else {
            previousState = windowControl.state === 'filled' ? 'filled' : 'normal';
            windowControl.requestState('fullscreen');
        }
    }

    document.addEventListener('click', (event) => {
        if (!event.target.closest?.(selector)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleFullscreen();
    }, true);

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && windowControl.state === 'fullscreen') {
            event.preventDefault();
            event.stopImmediatePropagation?.();
            toggleFullscreen();
        } else if (event.key.toLowerCase() === 'f' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey
            && !event.target?.closest?.('input, textarea, select, [contenteditable="true"]')
            && document.querySelector('video.htmlvideoplayer')) {
            event.preventDefault();
            event.stopImmediatePropagation?.();
            toggleFullscreen();
        }
    }, true);

    windowControl.on('state', updateButton);
    const observer = new MutationObserver(updateButton);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    updateButton();
}
