# An app keeps to its element

> A mounted app draws only inside the element it was given and touches nothing of the page around it, so a page of another design can take it in.

Part of: [[The app contract]]

`mount(target, host)` hands the app `target`, an element or a shadow root ([[The frontend of an app is a module that is mounted]]). From then on:

- The app draws only inside `target` and brings its own style sheets. A shadow root keeps the app's styles and the page's apart.
- It does not reach `document.body`.
- It puts no events on `window`.
- Choices it stores are kept under a key that begins with `base`.
- It sets no `color-scheme` of its own and follows the scheme it inherits, writing its colours with `light-dark(…)`.

An app that is no LitElement adopts the design tokens into the shadow root it draws in:

```js
root.adoptedStyleSheets = [...root.adoptedStyleSheets, tokens.styleSheet];
```

## Known limit

The app's media queries follow the window, not the element it stands in.

## Why

Because an app keeps to its element, a page of another design can take it in, and the same app still stands on a page of its own: a few lines that call `mount`.

## See also

- [[An app's own is its accent, nothing else]] — what an app may set of the look
- [[The chat takes its look as design tokens]] — the same separation for the chat

Source: host/README.md, "The frontend of an app: a module that is mounted", "The design system"
