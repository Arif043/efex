// The contents of the docs: folded on a phone, open beside the text on a wide screen, marking the section in view.
const toc = document.querySelector(".efex-toc");
const wide = matchMedia("(min-width: 64rem)");
const fold = () => { toc.open = wide.matches; };
fold();
wide.addEventListener("change", fold);

const links = new Map([...toc.querySelectorAll("a")].map((link) => [link.hash.slice(1), link]));
// On a phone the contents fold first and the jump follows, so the folding does not shift the place jumped to.
toc.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || wide.matches) return;
    event.preventDefault();
    toc.open = false;
    history.pushState(null, "", link.hash);
    document.getElementById(link.hash.slice(1))?.scrollIntoView();
});
const sections = [...document.querySelectorAll(".efex-prose section[id]")];
let queued = false;
const mark = () => {
    queued = false;
    const line = innerHeight * 0.3;
    const current = sections.filter((section) => section.getBoundingClientRect().top <= line).pop() ?? sections[0];
    links.forEach((link, id) => (id === current.id ? link.setAttribute("aria-current", "true") : link.removeAttribute("aria-current")));
};
addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(mark); } }, { passive: true });
mark();
