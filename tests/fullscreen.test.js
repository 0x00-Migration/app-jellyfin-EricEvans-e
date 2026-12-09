import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installFullscreenButton } from '../src/backend/fullscreen.js';

class TestTarget {
    listeners = new Map();
    elements = new Map();
    documentElement = { lang: 'zh-CN' };

    addEventListener(type, handler, capture = false) {
        this.listeners.set(type, { handler, capture });
    }

    querySelector(selector) {
        return this.elements.get(selector) ?? null;
    }

    dispatch(event) {
        const registered = this.listeners.get(event.type);
        if (!registered) return;
        const wrapped = {
            ...event,
            preventDefault() { event.preventDefault?.(); this.defaultPrevented = true; },
            stopImmediatePropagation() { event.stopImmediatePropagation?.(); this.stopped = true; },
        };
        registered.handler(wrapped);
    }
}

function createFullscreenFixture(initialState = 'filled') {
    const document = new TestTarget();
    const states = [];
    const callbacks = [];
    const windowControl = {
        state: initialState,
        requestState(state) {
            states.push(state);
            this.state = state;
            callbacks.forEach((callback) => callback({ state }));
        },
        on(name, handler) {
            assert.equal(name, 'state');
            callbacks.push(handler);
            return () => true;
        },
    };
    const button = { title: '全屏 (F)', attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
    document.elements.set('.btnFullscreen', button);
    const event = {
        type: 'click',
        defaultPrevented: false,
        prevented: false,
        stopped: false,
        target: { closest: (selector) => selector === '.btnFullscreen' ? button : null },
        preventDefault() { this.prevented = true; },
        stopImmediatePropagation() { this.stopped = true; },
    };
    const originalObserver = globalThis.MutationObserver;
    globalThis.MutationObserver = class { observe() {} disconnect() {} };
    try {
        installFullscreenButton(document, windowControl);
    } finally {
        globalThis.MutationObserver = originalObserver;
    }
    return { document, windowControl, states, button, event };
}

test('uses Dopame window fullscreen and returns to the previous window state', () => {
    const fixture = createFullscreenFixture('filled');

    fixture.document.dispatch(fixture.event);
    assert.deepEqual(fixture.states, ['fullscreen']);
    assert.equal(fixture.event.prevented, true);
    assert.equal(fixture.event.stopped, true);
    assert.equal(fixture.button.attributes['aria-label'], '退出全屏');

    fixture.document.dispatch({ ...fixture.event, defaultPrevented: false, prevented: false, stopped: false });
    assert.deepEqual(fixture.states, ['fullscreen', 'filled']);
    assert.equal(fixture.button.attributes['aria-label'], '全屏');
});

test('Escape restores a window that was normal before full screen', () => {
    const fixture = createFullscreenFixture('normal');
    fixture.document.dispatch(fixture.event);
    const escape = {
        type: 'keydown',
        key: 'Escape',
        defaultPrevented: false,
        preventDefault() { this.prevented = true; },
    };

    fixture.document.dispatch(escape);

    assert.deepEqual(fixture.states, ['fullscreen', 'normal']);
    assert.equal(escape.prevented, true);
});

test('state changes from the Dopame window update the full screen button', () => {
    const fixture = createFullscreenFixture('normal');
    fixture.windowControl.requestState('fullscreen');

    assert.equal(fixture.button.attributes['aria-label'], '退出全屏');
    assert.equal(fixture.button.attributes.title, '退出全屏 (F)');
});
