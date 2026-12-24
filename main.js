// RadiusBot site behaviour: mobile menu, process tabs, contact form and
// scroll reveal.
// Everything on the page works without this script; the contact form then
// falls back to a normal POST to FormSubmit.

// The address appears on the page only when a message fails to send, so
// customers are never stuck. It's assembled here rather than written out,
// so bots scanning the source for addresses don't find it.
const CONTACT_EMAIL = ['radiusbot', 'gmail.com'].join('@');

// FormSubmit (formsubmit.co) forwards the form to CONTACT_EMAIL. GitHub
// Pages can't run a server, so a forwarding service is the only way for a
// static site to send mail without opening the visitor's mail app. The
// form is activated; FORM_ID is FormSubmit's alias for CONTACT_EMAIL, so
// the address isn't sent to FormSubmit from the page.
const FORM_ID = 'e5fada3f0a762b5dd8ba140e8d99081b';
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${FORM_ID}`;
const FORM_TIMEOUT_MS = 15000;

document.addEventListener('DOMContentLoaded', () => {
    setUpMobileMenu();
    setUpProcessTabs();
    setUpContactForm();
    setUpTopicLinks();
    setUpRunDemo();
    setUpStickyCta();
    document.getElementById('year').textContent = String(new Date().getFullYear());
});

// ------------------------------------------------------------ mobile menu

function setUpMobileMenu() {
    const toggle = document.querySelector('.menu-toggle');
    const menu = document.getElementById('mobile-nav');
    const icon = toggle.querySelector('use');

    const setOpen = (open) => {
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        icon.setAttribute('href', open ? '#i-close' : '#i-menu');
    };

    toggle.addEventListener('click', () => setOpen(menu.hidden));
    menu.addEventListener('click', (event) => {
        if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !menu.hidden) {
            setOpen(false);
            toggle.focus();
        }
    });
}

// ----------------------------------------------------------- process tabs

// Turns the stacked steps into tabs (WAI-ARIA tabs pattern: arrow keys move
// between tabs). Without this script every step is shown in order.
function setUpProcessTabs() {
    if (!document.querySelector('[data-tabs]')) return;
    const root = document.querySelector('[data-tabs]');
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

    const select = (index, moveFocus) => {
        tabs.forEach((tab, i) => {
            const selected = i === index;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
            panels[i].hidden = !selected;
        });
        if (moveFocus) tabs[index].focus();
    };

    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => select(index, false));
        tab.addEventListener('keydown', (event) => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
            if (step === undefined) return;
            event.preventDefault();
            select((index + step + tabs.length) % tabs.length, true);
        });
    });

    root.classList.add('is-enhanced');
    select(0, false);
}

// A button such as "Automate my business" pre-selects its topic in the form.
function setUpTopicLinks() {
    if (!document.getElementById('contact-form')) return;
    const form = document.getElementById('contact-form');
    document.querySelectorAll('a[data-topic]').forEach((link) => {
        link.addEventListener('click', () => {
            form.querySelectorAll('[name="topic"]').forEach((box) => { box.checked = box.value === link.dataset.topic; });
        });
    });
}

// ----------------------------------------------------------- contact form

function setUpContactForm() {
    if (!document.getElementById('contact-form')) return;
    const form = document.getElementById('contact-form');
    const status = document.getElementById('form-status');
    const success = document.getElementById('form-success');
    const submit = form.querySelector('[type="submit"]');
    const submitLabel = submit.querySelector('.button-label');
    const fields = {
        name: form.elements.name,
        email: form.elements.email,
        phone: form.elements.phone,
        message: form.elements.message,
        honeypot: form.elements._honey,
    };

    const setStatus = (html, isError) => {
        status.innerHTML = html;
        status.classList.toggle('is-error', isError);
    };

    // Clear a field's error as soon as the visitor edits it.
    [fields.name, fields.email, fields.phone, fields.message].forEach((field) => {
        field.addEventListener('input', () => field.removeAttribute('aria-invalid'));
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const invalid = [fields.name, fields.email, fields.phone, fields.message].filter((field) => {
            const bad = !field.value.trim() || !field.checkValidity()
                || (field === fields.phone && !isPhoneNumber(field.value));
            if (bad) field.setAttribute('aria-invalid', 'true');
            return bad;
        });
        if (invalid.length > 0) {
            setStatus('Please fill in your name, a valid email, a phone number and a message.', true);
            invalid[0].focus();
            return;
        }

        const name = fields.name.value.trim();
        const email = fields.email.value.trim();
        const phone = fields.phone.value.trim();
        const topic = [...form.querySelectorAll('[name="topic"]:checked')]
            .map((box) => box.value).join(', ') || 'Something else';
        const message = fields.message.value.trim();

        // Bots fill every field; people never see this one. Pretend it
        // worked so the bot moves on.
        if (fields.honeypot.value) {
            showSuccess(email);
            return;
        }

        submit.disabled = true;
        submitLabel.textContent = 'Sending…';
        setStatus('', false);

        try {
            await sendMessage({ name, email, phone, topic, message });
            showSuccess(email);
        } catch {
            const mailto = buildMailto({ name, email, phone, topic, message });
            setStatus(
                `Your message couldn't be sent. Please try again, or email us at ` +
                `<a href="${mailto}">${CONTACT_EMAIL}</a>.`,
                true,
            );
        } finally {
            submit.disabled = false;
            submitLabel.textContent = 'Send message';
        }
    });

    document.getElementById('form-reset').addEventListener('click', () => {
        form.reset();
        success.hidden = true;
        form.hidden = false;
        fields.name.focus();
    });

    function showSuccess(email) {
        document.getElementById('success-email').textContent = email;
        form.hidden = true;
        success.hidden = false;
        success.focus();
    }
}

// 7 to 15 digits: the shortest local numbers to the longest international
// (E.164) ones. Spaces, dashes, brackets and a leading + are allowed.
function isPhoneNumber(value) {
    const digits = value.replace(/\D/g, '');
    return /^\+?[0-9 ()-]+$/.test(value.trim()) && digits.length >= 7 && digits.length <= 15;
}

async function sendMessage({ name, email, phone, topic, message }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FORM_TIMEOUT_MS);
    try {
        const response = await fetch(FORM_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
                name,
                email,
                phone,
                topic,
                message,
                _subject: `New enquiry from radiusbot.com: ${topic}`,
                _template: 'table',
                _captcha: 'false',
            }),
            signal: controller.signal,
        });
        const result = await response.json();
        // FormSubmit answers with the string "true" or "false".
        if (!response.ok || String(result.success) !== 'true') {
            throw new Error(result.message || `HTTP ${response.status}`);
        }
    } finally {
        clearTimeout(timeout);
    }
}

function buildMailto({ name, email, phone, topic, message }) {
    const subject = `Enquiry from ${name}: ${topic}`;
    const body = `${message}\n\nName: ${name}\nEmail: ${email}\nPhone: ${phone}`;
    return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// ------------------------------------------------------------- hero demo

// The visitor plays the business owner: the agents act only after approval.
function setUpRunDemo() {
    document.querySelectorAll('.run').forEach((run) => {
        const button = run.querySelector('.run-approve');
        button.addEventListener('click', () => {
            run.classList.add('is-approved');
            run.querySelector('.run-status').textContent = 'Approved and sent';
            button.hidden = true;
            run.querySelector('.console-done')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
    });
}

// ------------------------------------------------------ phone contact button

// Out of the way while the hero's own button or the form is on screen.
function setUpStickyCta() {
    const button = document.querySelector('.sticky-cta');
    if (!button || !('IntersectionObserver' in window)) return;
    const onScreen = new Set();
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => onScreen[entry.isIntersecting ? 'add' : 'delete'](entry.target));
        button.classList.toggle('is-hidden', onScreen.size > 0);
    });
    observer.observe(document.querySelector('.hero-actions'));
    observer.observe(document.getElementById('contact'));
    // The demo has its own Approve button; don't cover it.
    const demo = document.querySelector('.console');
    if (demo) observer.observe(demo);
}

// ------------------------------------------------------------- app filter

function setUpAppFilter() {
    const chips = document.querySelectorAll('.app-filter .chip');
    const cards = document.querySelectorAll('.app-grid .app-card');
    if (!chips.length || !cards.length) return;
    chips.forEach((chip) => {
        chip.addEventListener('click', () => {
            const filter = chip.dataset.filter;
            chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
            cards.forEach((card) => {
                const show = filter === 'all' || card.dataset.cat === filter;
                card.hidden = !show;
                if (show) card.classList.add('is-visible');
            });
        });
    });
}

document.addEventListener('DOMContentLoaded', setUpAppFilter);
