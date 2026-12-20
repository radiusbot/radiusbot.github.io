// Light and dark themes for every page of the site.
//
// Each page loads this in <head>, after its stylesheet and without defer, so
// data-theme is on <html> before the first paint and the page never flashes
// the other theme. (The pages' Content-Security-Policy forbids inline
// scripts, so this can't be inlined.)
//
// The theme is the visitor's last choice, kept in localStorage, or the
// system setting until they choose. Each page styles [data-theme="light"]
// and [data-theme="dark"], and has a [data-theme-toggle] button, hidden
// until this script reveals it.

(() => {
    const STORAGE_KEY = 'radiusbot-theme';
    const THEMES = ['light', 'dark'];

    const root = document.documentElement;
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)');

    // localStorage throws when the browser blocks storage (some private
    // modes, disabled cookies); the theme then lasts for the page only.
    function readChoice() {
        try {
            const stored = window.localStorage.getItem(STORAGE_KEY);
            return THEMES.includes(stored) ? stored : null;
        } catch {
            return null;
        }
    }

    function saveChoice(theme) {
        try {
            window.localStorage.setItem(STORAGE_KEY, theme);
        } catch {
            // Storage blocked: the choice still applies to this page.
        }
    }

    function preferredTheme() {
        return readChoice() ?? (systemPrefersDark.matches ? 'dark' : 'light');
    }

    function applyTheme(theme) {
        root.dataset.theme = theme;

        const nextTheme = theme === 'dark' ? 'light' : 'dark';
        for (const toggle of document.querySelectorAll('[data-theme-toggle]')) {
            toggle.setAttribute('aria-label', `Switch to ${nextTheme} theme`);
            toggle.title = `Switch to ${nextTheme} theme`;
        }

        // Tints the browser's toolbar on mobile. The colour lives in the
        // stylesheet (--browser-chrome) so each theme defines it once.
        const themeColor = document.querySelector('meta[name="theme-color"]');
        const chromeColor = getComputedStyle(root).getPropertyValue('--browser-chrome').trim();
        if (themeColor && chromeColor) themeColor.content = chromeColor;
    }

    applyTheme(preferredTheme());

    document.addEventListener('DOMContentLoaded', () => {
        for (const toggle of document.querySelectorAll('[data-theme-toggle]')) {
            toggle.addEventListener('click', () => {
                const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
                saveChoice(theme);
                applyTheme(theme);
            });
            toggle.hidden = false;
        }
        applyTheme(root.dataset.theme);
    });

    // Follow the system setting while the visitor hasn't chosen.
    systemPrefersDark.addEventListener('change', () => {
        if (readChoice() === null) applyTheme(preferredTheme());
    });

    // Keep other open tabs of the site in step with a choice made here.
    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) applyTheme(preferredTheme());
    });
})();
