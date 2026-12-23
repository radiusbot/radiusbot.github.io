# RadiusBot website

Published at https://radiusbot.com/ (GitHub Pages, repo `radiusbot/radiusbot.github.io`, `main` branch, root; custom domain set in `CNAME`).

It's the developer website listed in Play Console, the App Store (Marketing URL) and AdMob, and it serves `app-ads.txt` at the domain root, where AdMob looks for it.

| File | What it is |
|---|---|
| `index.html` | The page: hero, our work, services, process, technology, why us, FAQ, contact. Every claim on it must be true: no invented stats, clients, awards or reviews. |
| `styles.css` | All styling. Colours and type follow the RadiusBot brand guidelines (ink navy #14213D, marigold #F0A202, Avenir Next). Light and dark themes: every theme-sensitive colour is a token defined in both the `:root, [data-theme="dark"]` and `[data-theme="light"]` blocks. |
| `theme.js` | Light/dark theme for every page: the visitor's choice (saved in `localStorage`), else the system setting. Loaded in each page's `<head>` without `defer`, so the theme is set before the first paint; it also reveals the page's toggle button (top right of the header). |
| `main.js` | Mobile menu, process tabs, contact form, scroll reveal. The page works without it. |
| `assets/` | Logo lockups (`lockup-on-dark.png`, `lockup-on-light.png`, one per theme), icons, share image (`og-image.png`) and app screenshots/icons. |
| `favicon.ico`, `favicon.svg`, `site.webmanifest` | Browser-tab and Google Search icon. Google picks a square icon whose size is a multiple of 48px. |
| `llms.txt` | Plain-text summary of services for AI assistants. Keep it in step with the page. |
| `robots.txt`, `sitemap.xml` | Let search engines find the page. |
| `app-ads.txt` | Authorized ad sellers. The Google line covers both the Android and iOS apps (publisher `pub-1337229327886397`). |
| `google39ce9a81df6c3925.html` | Google Search Console ownership check. Don't delete. |
| `tests/` | `node --test tests/*.test.mjs` (Node 20+, no dependencies): the theme script's behaviour, and checks that every page loads `theme.js` and has the toggle, both themes define the same tokens, and the `?v=` stamps are current. |

## Contact form

The form posts to [FormSubmit](https://formsubmit.co), which forwards each message to `radiusbot@gmail.com` (GitHub Pages can't run a server). It's activated, and the page addresses it by FormSubmit's alias (`FORM_ID` in `main.js`, and the form's `action`) instead of the email address. The email address isn't shown on the page; it appears only if a message fails to send, with a link to a pre-filled email.

## Search (SEO)

- `<title>`, meta description and headings use the terms people search for: Flutter, React Native, mobile app development, website development.
- Structured data in `index.html` (JSON-LD): Organization (name, logo, services), WebSite (site name in results), each app as MobileApplication, and the FAQ. Check it with Google's Rich Results Test after changes.
- `sitemap.xml` (update `lastmod` when the page changes) and `robots.txt`.
- In Search Console: submit `https://radiusbot.com/sitemap.xml`, and request indexing after big changes.

## Logo and brand

The brand kit (vector mark, lockups, guidelines) is kept outside this repo, in `RadiusBot Company/Logo` on the owner's Desktop. The current mark (a speech bubble with a radius to a marigold dot) is in `assets/mark.svg`; the site icons and lockups come from it. The brand kit still holds the earlier robot mark.

## Themes

The homepage defaults to dark (the brand's look) and the privacy pages to their own light look when JavaScript is off; with it, `theme.js` picks the theme and shows the toggle. A new page needs: `<script src="/theme.js?v=…"></script>` in `<head>` after its styles (not `defer`), a `<button type="button" data-theme-toggle hidden>` last in its header holding an `icon-sun` and an `icon-moon`, and styles for both `[data-theme="light"]` and `[data-theme="dark"]`, including `--browser-chrome` (the mobile toolbar colour). The tests check all of this.

## Deploying

Run the tests. After editing `styles.css`, `main.js` or `theme.js`, update the `?v=` stamp on its link in every page that loads it (first 10 characters of `shasum -a 256 <file>`). GitHub Pages lets browsers cache files for 10 minutes; a new stamp makes them fetch the new file at once instead of mixing new HTML with old styles.

Push to `main`. GitHub Pages updates within a few minutes. Google refreshes the search icon and site name the next time it crawls the page, which can take days to weeks; Search Console → URL Inspection → Request indexing speeds it up.
