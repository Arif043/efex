// A link of the workspace leads to a place in it. It is no link of the browser: it carries no address, so the
// browser shows none while the pointer is over it. It is drawn as <a role="link" tabindex="0"> with what a
// click does; `entered` lets the Enter key do the same.
export const entered = (event) => { if (event.key === "Enter") event.currentTarget.click(); };

// The workspace is an app, not a document: the browser's own menu comes only where text is written, for
// pasting and spelling. Everywhere else the right mouse button is the app's.
const WRITTEN = "input, textarea, [contenteditable]";
export const ownMenu = (event) => { if (!event.composedPath()[0]?.closest?.(WRITTEN)) event.preventDefault(); };
