# Long words are cut short until they are asked for

> `<ui-more>` shows the first lines of words that may be long, a prompt or an answer, and the rest on a press, so a page keeps its shape whatever is written into it.

Part of: [[The design system]]

`<ui-more lines more less open>` (`host/web/ui/more.js`) holds words whose length nobody knows beforehand. It shows
their first `lines` (6) and fades out there; a button under them, with the words of `more` and `less`, shows all of
it and cuts it again. `open` shows all from the start; it fires `toggle`.

```html
<ui-more lines="6" more="Show more" less="Show less"><p class="prompt">${entry.prompt}</p></ui-more>
```

**No button for two lines.** What is only a little longer than its lines (up to two more) shows whole, without a
button: nothing is hidden where hiding saves no room.

**It measures what it holds.** The lines are those of what stands in it, so words in a larger type are cut after
as many lines as small ones. It follows words that change and a place that gets narrower.

**Words.** `more` and `less` are given by the app, in its language; without them the button says "More" and
"Less" in the language of the page.

Example: the page of one automation in the workspace: the prompt, and what the agent answered in a run.

## Why

A prompt of sixty lines pushed everything under it, the history of the automation, a screen and a half down. A
box that scrolls inside the page hides how much there is and catches the wheel; a cut with a button says both.

## See also

- [[Every app builds from the widgets of the design system]] — all widgets
- [[The page of the automations stays short however much ran]] — the page it was made for
- [[Work in progress shows as it runs]] — a placeholder holds the place of what is still coming

Source: host/web/ui/more.js; host/README.md, "The design system: one look for the workspace and every app"
