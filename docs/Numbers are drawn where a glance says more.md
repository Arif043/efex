# Numbers are drawn where a glance says more

> `<ui-ring>`, `<ui-meter>`, `<ui-columns>` and `<ui-days>` draw numbers: how many of a whole, one share, what things are made of, and on which days something happened.

Part of: [[The design system]]

The drawings lie in `host/web/ui/charts.js`; what they work out before they draw (the lines of a scale, the days of
the last weeks) lies in `host/web/ui/figures.js`.

| Widget | Shows |
|---|---|
| `<ui-ring value total kind label>` | how many of a whole, as a ring with "value/total" in its middle; `kind` says what that means: `ok` (green), `warn`, `bad` |
| `<ui-meter value series>` | one share (0 to 1) as a thin bar, in the colour of a series |
| `<ui-columns .columns .series .format value label>` | what each of a row of things is made of, as stacked columns over a scale; a column is a button that sets `value` to its id and fires `change` |
| `<ui-days .dates weeks label none more empty>` | the days of the last weeks from Monday on, darker where more happened; a gap is what one looks for |

**Series.** Five series have a colour of their own, `--ui-series-1` to `--ui-series-5`; whatever is beyond them
is drawn together in the grey of `--ui-series-rest` (a series with `rest`). A series keeps its colour wherever it
shows: `<ui-meter series="2">` is the second series of the columns beside it. The colours were checked for eyes
that see colours differently, by day and by night. The days take `--ui-day-1` to `--ui-day-3`.

**Words stay.** A drawing never stands alone: every widget takes a `label` a screen reader hears, a column says
its numbers where the pointer or the keyboard is, and the page says the same numbers in words beside it.

**Language.** Dates and numbers follow the reader's language ([[The pages speak German, English or Turkish]]); words (`none`, `more`, `empty`, the titles of the
series and columns) are given by the app, in its language. `format` turns a number into what people read ("1.2 MB").

Example: the page Backups of the workspace: a ring of how much is saved, columns of what each backup is made of,
the days a backup was made, and a bar for every part of a backup.

## See also

- [[Every app builds from the widgets of the design system]] — all widgets
- [[Things side by side stand in a table]] — numbers compared exactly
- [[Work in progress shows as it runs]] — `<ui-progress>`, how far something has come

Source: host/web/ui/charts.js; host/web/ui/figures.js; web/static/js/backups.js
