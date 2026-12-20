// Checks the site's pages and stylesheet support both themes: every page
// loads theme.js before it paints and has the toggle in its header, and
// every theme token is defined for both themes. Run with: node --test tests/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_ROOT = fileURLToPath(new URL('..', import.meta.url));

// Files Google or other services read; not pages people visit.
const NOT_PAGES = new Set(['google39ce9a81df6c3925.html']);

function findPages(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'tests') return [];
        const path = join(directory, entry.name);
        if (entry.isDirectory()) return findPages(path);
        return entry.name.endsWith('.html') && !NOT_PAGES.has(entry.name) ? [path] : [];
    });
}

function cacheStamp(file) {
    return createHash('sha256').update(readFileSync(join(SITE_ROOT, file))).digest('hex').slice(0, 10);
}

/** Custom properties declared inside the first rule whose selector matches. */
function tokensIn(css, selector) {
    const start = css.indexOf(`${selector} {`);
    assert.notEqual(start, -1, `no "${selector}" rule in styles.css`);
    const body = css.slice(start, css.indexOf('\n}', start));
    return new Set([...body.matchAll(/^\s*(--[\w-]+):/gm)].map((match) => match[1]));
}

const pages = findPages(SITE_ROOT);

test('the site has pages to check', () => {
    assert.ok(pages.length >= 2, `found only ${pages.length} page(s)`);
});

for (const page of pages) {
    const name = relative(SITE_ROOT, page);
    const html = readFileSync(page, 'utf8');

    test(`${name}: loads theme.js in <head>, blocking, with a current cache stamp`, () => {
        const head = html.slice(0, html.indexOf('</head>'));
        const tag = head.match(/<script src="\/theme\.js\?v=([0-9a-f]{10})"( defer| async)?><\/script>/);
        assert.ok(tag, 'theme.js is not loaded in <head>');
        assert.equal(tag[2], undefined, 'theme.js must not be deferred: the theme would flash');
        assert.equal(tag[1], cacheStamp('theme.js'), 'stale ?v= stamp on theme.js');
    });

    test(`${name}: has one theme toggle, last in the header, hidden until theme.js runs`, () => {
        const toggles = html.match(/<button[^>]*data-theme-toggle[^>]*>/g) ?? [];
        assert.equal(toggles.length, 1);
        assert.match(toggles[0], /type="button"/);
        assert.match(toggles[0], /\shidden[\s>]/);

        // The mobile menu panel opens below the header row, so it doesn't
        // count as coming after the toggle.
        const header = html.match(/<header[^>]*>([\s\S]*?)<\/header>/)[1]
            .replace(/<nav id="mobile-nav"[\s\S]*?<\/nav>/, '');
        const toggleAt = header.indexOf('data-theme-toggle');
        assert.notEqual(toggleAt, -1, 'toggle is not in the header');
        assert.doesNotMatch(
            header.slice(toggleAt).replace(/<\/?(?:svg|circle|path|use|button|div)\b[^>]*>/g, ''),
            /<(?:a|button|input)\b/,
            'something follows the toggle in the header row, so it is not in the top right corner',
        );
        assert.match(html, /class="icon-sun"|icon icon-sun/);
        assert.match(html, /class="icon-moon"|icon icon-moon/);
    });

    test(`${name}: styles both themes`, () => {
        if (html.includes('/styles.css')) return; // covered by the stylesheet tests below
        assert.match(html, /\[data-theme="dark"\]\s*{/);
        assert.match(html, /\[data-theme="light"\]|:root, \[data-theme="light"\]/);
        assert.match(html, /--browser-chrome:/);
    });
}

const css = readFileSync(join(SITE_ROOT, 'styles.css'), 'utf8');

test('styles.css: the light theme defines every token the dark theme does, and no others', () => {
    const dark = tokensIn(css, ':root,\n[data-theme="dark"]');
    const light = tokensIn(css, '[data-theme="light"]');
    assert.deepEqual([...dark].filter((token) => !light.has(token)), [], 'missing from the light theme');
    assert.deepEqual([...light].filter((token) => !dark.has(token)), [], 'missing from the dark theme');
});

test('styles.css: every token used is defined', () => {
    const defined = new Set([...css.matchAll(/(--[\w-]+):/g)].map((match) => match[1]));
    const used = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]));
    assert.deepEqual([...used].filter((token) => !defined.has(token)), []);
});

test('index.html: links styles.css with a current cache stamp', () => {
    const html = readFileSync(join(SITE_ROOT, 'index.html'), 'utf8');
    const stamp = html.match(/\/styles\.css\?v=([0-9a-f]{10})"/);
    assert.ok(stamp, 'styles.css link has no ?v= stamp');
    assert.equal(stamp[1], cacheStamp('styles.css'));
});

test('index.html: a light lockup accompanies every dark one', () => {
    const html = readFileSync(join(SITE_ROOT, 'index.html'), 'utf8');
    const dark = html.match(/class="logo-on-dark" src="\/assets\/lockup-on-dark\.png"/g) ?? [];
    const light = html.match(/class="logo-on-light" src="\/assets\/lockup-on-light\.png"/g) ?? [];
    assert.ok(dark.length > 0);
    assert.equal(light.length, dark.length);
    assert.doesNotMatch(html, /<img src="\/assets\/lockup-on-dark\.png"/, 'a lockup without a theme class');
});
