// The site is dark only: checks no page or stylesheet brings a light theme
// back, and that cache stamps are current. Run with: node --test tests/*.test.mjs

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

const pages = findPages(SITE_ROOT);

test('the site has pages to check', () => {
    assert.ok(pages.length >= 2, `found only ${pages.length} page(s)`);
});

for (const page of pages) {
    const name = relative(SITE_ROOT, page);
    const html = readFileSync(page, 'utf8');

    test(`${name}: is dark only`, () => {
        assert.match(html, /<html lang="en" data-theme="dark">/);
        assert.doesNotMatch(html, /data-theme="light"|data-theme-toggle|theme\.js|logo-on-light/);
    });
}

const css = readFileSync(join(SITE_ROOT, 'styles.css'), 'utf8');

test('styles.css: has no light theme', () => {
    assert.doesNotMatch(css, /data-theme="light"|color-scheme: light/);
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
