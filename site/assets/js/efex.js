// Scrolling like the homepage: Lenis with its defaults and staggered blur-in reveals.
// Both are skipped when reduced motion is requested; without JavaScript every element stays visible.
const REVEAL_TARGETS = '.efex-heading, .efex-shot, .efex-points > li, .efex-card, .efex-call, .efex-steps > li, .efex-facts > div, .efex-stack, .efex-faq-list, .efex-cta > div';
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

// The examples of the hero: tabs, of which the arrow keys choose one, and an answer that says what follows from it.
// Without JavaScript the first example stands there to read.
function startExamples() {
    document.querySelectorAll('[data-examples]').forEach((examples) => {
        const tabs = [...examples.querySelectorAll('[role="tab"]')];
        const panels = [...examples.querySelectorAll('[role="tabpanel"]')];
        const select = (chosen) => {
            tabs.forEach((tab, index) => {
                tab.setAttribute('aria-selected', String(index === chosen));
                tab.tabIndex = index === chosen ? 0 : -1;
                panels[index].hidden = index !== chosen;
            });
            const list = tabs[chosen].parentElement;  // only the row of tabs scrolls, never the page
            list.scrollTo({ left: tabs[chosen].offsetLeft - (list.clientWidth - tabs[chosen].offsetWidth) / 2 });
        };
        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => select(index));
            tab.addEventListener('keydown', (event) => {
                const to = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
                if (to === undefined) return;
                event.preventDefault();
                select(to);
                tabs[to].focus({ preventScroll: true });
            });
        });
        examples.addEventListener('click', (event) => {
            const button = event.target.closest('[data-answer], [data-replay]');
            if (!button) return;
            const decision = button.closest('.efex-decision');
            const prompt = decision.querySelector('.efex-asks');
            const outcome = decision.querySelector('.efex-outcome');
            const replay = button.hasAttribute('data-replay');
            prompt.hidden = !replay;
            outcome.hidden = replay;
            if (replay) {
                prompt.querySelector('button').focus({ preventScroll: true });
                return;
            }
            const title = outcome.querySelector('strong');
            title.textContent = button.dataset.result;
            outcome.querySelector('p').textContent = button.dataset.answer;
            outcome.classList.toggle('approved', button.classList.contains('efex-answer-yes'));
            title.focus({ preventScroll: true });
        });
    });
}

// The commands of the quick start go to the clipboard; the words beside the button say whether it worked.
const COPIED_MS = 2000;
function startCopying() {
    document.querySelectorAll('[data-copy]').forEach((button) => {
        const said = button.nextElementSibling;
        let timer;
        button.addEventListener('click', async () => {
            clearTimeout(timer);
            let words = 'Copied';
            try {
                await navigator.clipboard.writeText(document.getElementById(button.dataset.copy).textContent);
            } catch {
                words = 'Copy failed';
            }
            said.textContent = words;
            timer = setTimeout(() => { said.textContent = ''; }, COPIED_MS);
        });
    });
}

function startMenu() {
    const button = document.querySelector('.efex-menu');
    if (!button) return;
    const nav = document.getElementById(button.getAttribute('aria-controls'));
    const close = () => button.setAttribute('aria-expanded', 'false');
    button.hidden = false;
    button.addEventListener('click', () => {
        button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
    });
    document.addEventListener('click', (event) => {
        if (!button.contains(event.target)) close();
    });
    document.addEventListener('focusin', (event) => {
        if (event.target !== button && !nav.contains(event.target)) close();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
            close();
            button.focus();
        }
    });
    matchMedia('(min-width: 64rem)').addEventListener('change', close);
}

startMenu();
startExamples();
startCopying();
if (motionAllowed) {
    startSmoothScroll();
    if ('IntersectionObserver' in window) startReveals();
}
