// Unit tests for theme.js: runs the real script against a minimal stand-in
// for the browser (document, matchMedia, localStorage), with no
// dependencies. Run with: node --test tests/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SCRIPT = readFileSync(new URL('../theme.js', import.meta.url), 'utf8');
const STORAGE_KEY = 'radiusbot-theme';
const BROWSER_CHROME = { dark: '#070C18', light: '#F7FAFC' };

class FakeToggle {
    hidden = true;
    title = '';
    #attributes = new Map();
    #clickListeners = [];

    setAttribute(name, value) { this.#attributes.set(name, String(value)); }
    getAttribute(name) { return this.#attributes.get(name) ?? null; }
    addEventListener(type, listener) { if (type === 'click') this.#clickListeners.push(listener); }
    click() { this.#clickListeners.forEach((listener) => listener()); }
}

class FakeStorage {
    #items = new Map();
    constructor(initial = {}) { Object.entries(initial).forEach(([k, v]) => this.#items.set(k, v)); }
    getItem(key) { return this.#items.has(key) ? this.#items.get(key) : null; }
    setItem(key, value) { this.#items.set(key, String(value)); }
}

class BlockedStorage {
    getItem() { throw new Error('SecurityError'); }
    setItem() { throw new Error('SecurityError'); }
}

/**
 * Loads theme.js into a fresh fake page. Returns handles for driving the
 * page (fire DOMContentLoaded, flip the system setting, fire a storage
 * event) and inspecting the result.
 */
function loadPage({ systemDark = false, storage = new FakeStorage(), toggleCount = 1 } = {}) {
    const root = { dataset: {} };
    const toggles = Array.from({ length: toggleCount }, () => new FakeToggle());
    const meta = { content: '#000000' };
    const documentListeners = {};
    const windowListeners = {};
    const mediaListeners = [];
    const media = {
        matches: systemDark,
        addEventListener: (type, listener) => { if (type === 'change') mediaListeners.push(listener); },
    };

    const window = {
        localStorage: storage,
        matchMedia: (query) => {
            assert.equal(query, '(prefers-color-scheme: dark)');
            return media;
        },
        addEventListener: (type, listener) => { windowListeners[type] = listener; },
    };
    const document = {
        documentElement: root,
        querySelectorAll: (selector) => (selector === '[data-theme-toggle]' ? toggles : []),
        querySelector: (selector) => (selector === 'meta[name="theme-color"]' ? meta : null),
        addEventListener: (type, listener) => { documentListeners[type] = listener; },
    };
    const getComputedStyle = (element) => ({
        getPropertyValue: (name) => {
            assert.equal(element, root);
            assert.equal(name, '--browser-chrome');
            return ` ${BROWSER_CHROME[root.dataset.theme] ?? ''}`;
        },
    });

    vm.runInNewContext(SCRIPT, { window, document, getComputedStyle });

    return {
        root,
        toggles,
        meta,
        storage,
        domReady: () => documentListeners.DOMContentLoaded(),
        setSystemDark: (dark) => {
            media.matches = dark;
            mediaListeners.forEach((listener) => listener());
        },
        fireStorage: (key) => windowListeners.storage({ key }),
    };
}

test('follows the system setting before the visitor has chosen', () => {
    assert.equal(loadPage({ systemDark: true }).root.dataset.theme, 'dark');
    assert.equal(loadPage({ systemDark: false }).root.dataset.theme, 'light');
});

test('a saved choice wins over the system setting', () => {
    const page = loadPage({ systemDark: true, storage: new FakeStorage({ [STORAGE_KEY]: 'light' }) });
    assert.equal(page.root.dataset.theme, 'light');
});

test('ignores an unknown saved value', () => {
    const page = loadPage({ systemDark: true, storage: new FakeStorage({ [STORAGE_KEY]: 'sepia' }) });
    assert.equal(page.root.dataset.theme, 'dark');
});

test('sets the theme before the page is parsed, so there is no flash', () => {
    // No DOMContentLoaded yet: the theme must already be on <html>.
    const page = loadPage({ systemDark: true });
    assert.equal(page.root.dataset.theme, 'dark');
    assert.equal(page.meta.content, BROWSER_CHROME.dark);
});

test('reveals every toggle and labels it with the theme it switches to', () => {
    const page = loadPage({ systemDark: true, toggleCount: 2 });
    assert.ok(page.toggles.every((toggle) => toggle.hidden));

    page.domReady();

    for (const toggle of page.toggles) {
        assert.equal(toggle.hidden, false);
        assert.equal(toggle.getAttribute('aria-label'), 'Switch to light theme');
        assert.equal(toggle.title, 'Switch to light theme');
    }
});

test('clicking the toggle switches theme, saves it and updates the toolbar colour', () => {
    const page = loadPage({ systemDark: true });
    page.domReady();
    const [toggle] = page.toggles;

    toggle.click();
    assert.equal(page.root.dataset.theme, 'light');
    assert.equal(page.storage.getItem(STORAGE_KEY), 'light');
    assert.equal(toggle.getAttribute('aria-label'), 'Switch to dark theme');
    assert.equal(page.meta.content, BROWSER_CHROME.light);

    toggle.click();
    assert.equal(page.root.dataset.theme, 'dark');
    assert.equal(page.storage.getItem(STORAGE_KEY), 'dark');
    assert.equal(page.meta.content, BROWSER_CHROME.dark);
});

test('tracks system changes until the visitor chooses, then stops', () => {
    const page = loadPage({ systemDark: false });
    page.domReady();

    page.setSystemDark(true);
    assert.equal(page.root.dataset.theme, 'dark');

    page.toggles[0].click(); // chooses light
    page.setSystemDark(false);
    page.setSystemDark(true);
    assert.equal(page.root.dataset.theme, 'light');
});

test('a choice made in another tab applies here', () => {
    const page = loadPage({ systemDark: false });
    page.domReady();

    page.storage.setItem(STORAGE_KEY, 'dark');
    page.fireStorage(STORAGE_KEY);
    assert.equal(page.root.dataset.theme, 'dark');

    page.fireStorage('unrelated-key');
    assert.equal(page.root.dataset.theme, 'dark');
});

test('still works when the browser blocks storage', () => {
    const page = loadPage({ systemDark: true, storage: new BlockedStorage() });
    assert.equal(page.root.dataset.theme, 'dark');

    page.domReady();
    page.toggles[0].click();
    assert.equal(page.root.dataset.theme, 'light');
});
