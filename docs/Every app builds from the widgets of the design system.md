# Every app builds from the widgets of the design system

> The workspace and every app build their pages from the widgets in `host/web/ui/`, not from native controls styled per app.

Part of: [[The design system]]

`host/web/ui/` holds the widgets every app and the workspace build from. A host serves them below `ui/` of every
app, beside the chat below `kit/`. All of them can be seen on one page: `<base>ui/demo.html`.

```js
import { tokens } from "../ui/all.js";   // registers every widget
static styles = [tokens, css`:host { --ui-accent: #6b4ee6; --ui-fill: #6b4ee6; }`];
```

**The widgets.**

- `<ui-group>` and `<ui-row>`: rows that belong together in one box; a row has its label left and its control right.
- `<ui-button>`: a push button, `filled` for the one thing to do, `quiet`, `bad` for removing, or an `icon` alone.
- `<ui-select>` (one of many, a pop-up), `<ui-segmented>` (one of a few, all in sight), `<ui-toggles>` (any number
  of a few), `<ui-switch>` (on or off), `<ui-slider>` (a value on a line).
- `<ui-input>` (one line) and `<ui-text>` (several lines, growing); `check()` says whether they are filled as they must be.
- `<ui-fold>` (a row that opens), `<ui-sheet>` (something to settle over the page), `<ui-card>` (one thing on its own, or a box under a title).
- `<ui-more>`: words that may be long, cut after their first lines ([[Long words are cut short until they are asked for]]).
- `<ui-tag>`, `<ui-note>` and `<ui-empty>`: a marking word, a line that says what happened, what an empty place says.
- `<ui-split>`, `<ui-sidebar>` and `<ui-icon>`: the frame of an app, its places, and the icons they show ([[An app is framed by a split view with a sidebar]]).
- `<ui-page>` and `<ui-list-detail>`: a page under a large title ([[A page stands under a large title]]), a list beside what is open of it ([[A list and what is open of it stand side by side]]).
- `<ui-menu>`, `<ui-toast>` and `<ui-badge>`: commands behind a button, a line that says what happened, a number beside something ([[Commands, news and counts float above the page]]).
- `<ui-tiles>` and `<ui-tile>`: an overview, every part as a tile that says what is in it ([[An overview shows every part as a tile]]).
- `<ui-stepper>`: a number made a step smaller or larger with − and +, e.g. minutes between two rounds.
- `<ui-actions>`: the commands of one thing in a list, at a right click, a long press or wiped aside ([[What can be done with a thing shows without opening it]]).
- `<ui-activity>`, `<ui-progress>` and `<ui-placeholder>`: something at work, how far it has come, and what is still coming ([[Work in progress shows as it runs]]).
- `<ui-messages>`, `<ui-bubble>`, `<ui-composer>` and `<ui-avatar>`: a conversation and whom it is with ([[A conversation is a column of bubbles]]).
- `<ui-drop>`: a place that takes dropped files ([[Files are dropped where they belong]]).
- `<ui-banner>`: what went wrong, at the foot of the app until it is dealt with ([[What went wrong stays until it is dealt with]]).
- `<ui-date>` and `<ui-time>`: a day chosen from a month, with `time` also its time ([[A day is chosen from a month]]), a time of the day.
- `<ui-table>`: things compared in columns, sorted by a press ([[Things side by side stand in a table]]).
- `<ui-ring>`, `<ui-meter>`, `<ui-columns>` and `<ui-days>`: numbers as a drawing ([[Numbers are drawn where a glance says more]]).

**Reading them.** What was chosen is read from the element: `event.target.value` (`checked` for a switch,
`values` for toggles). The widgets are no fields of a `<form>`: each gets a `name`, and they are read where the
button is pressed.

**An app without Lit** adopts the tokens into the shadow root it draws in:
`root.adoptedStyleSheets = [...root.adoptedStyleSheets, tokens.styleSheet]`.

**A missing widget** is added to the design system, not to an app. The context app follows this too: no
native control is styled there.

## See also

- [[An app's own is its accent, nothing else]] — the one thing an app sets on top
- [[One design system has two densities]] — how the same widgets look with a pointer and on a touch screen
- [[The frontend of an app is a module that is mounted]] — where an app's page is drawn
- [[The dashboard follows four product principles]] — the product the widgets serve

Source: host/README.md, "The design system: one look for the workspace and every app"; references/notes-design.md, "From the design system"
