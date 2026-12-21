// Scrolling like the homepage: Lenis with its defaults and staggered blur-in reveals.
// Both are skipped when reduced motion is requested; without JavaScript every element stays visible.
const REVEAL_TARGETS = '.efex-heading, .efex-card, .efex-demo, .efex-call, .efex-steps > li, .efex-facts > div, .efex-stack, .efex-faq-list, .efex-cta > div';
const STAGGER_STEPS = 3;
const STAGGER_MS = 80;
const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)').matches;

function startSmoothScroll() {
    if (typeof Lenis !== 'function') return;
    const lenis = new Lenis({ autoRaf: true });
    document.addEventListener('click', (event) => {
        const link = event.target.closest('a[href^="#"]');
        const target = link && link.hash.length > 1 ? document.getElementById(decodeURIComponent(link.hash.slice(1))) : null;
        if (!target || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState(null, '', link.hash);
        // Keyboard and screen reader users land on the target at once; the skip link jumps without animation.
        if (!target.matches('a, button, summary, [tabindex]')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        lenis.scrollTo(target, { immediate: link.classList.contains('skip-link') });
    });
}

function startReveals() {
    const observer = new IntersectionObserver((entries) => {
        entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
        });
    }, { rootMargin: '0px 0px -10% 0px' });
    document.querySelectorAll(REVEAL_TARGETS).forEach((target) => {
        const position = [...target.parentElement.children].indexOf(target);
        target.style.setProperty('--reveal-delay', `${(position % STAGGER_STEPS) * STAGGER_MS}ms`);
        target.classList.add('reveal');
        observer.observe(target);
    });
}

// The demo starts in its frame where there is room for the dashboard; on a phone the button opens it as a page of its own.
// Without JavaScript the button is a plain link to the demo.
function startDemo() {
    const wide = matchMedia('(min-width: 48rem)');
    document.querySelectorAll('[data-demo]').forEach((demo) => {
        const start = demo.querySelector('[data-demo-start]');
        start?.addEventListener('click', (event) => {
            if (!wide.matches || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            const frame = document.createElement('iframe');
            frame.className = 'efex-demo-frame';
            frame.src = start.href;
            frame.title = demo.dataset.demo;
            frame.allow = 'fullscreen';
            demo.append(frame);
            demo.classList.add('is-live');
            frame.focus();
        });
    });
}

startDemo();
if (motionAllowed) {
    startSmoothScroll();
    if ('IntersectionObserver' in window) startReveals();
}
