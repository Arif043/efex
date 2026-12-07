# A page stands under a large title

> Every page of an app begins the same way, with `<ui-page>`: the way back above, a large title with a small line under it, the buttons beside it and a search field that becomes a line of its own on a phone.

Part of: [[The design system]]

`<ui-page heading detail back back-label>` (`host/web/ui/page.js`) draws the head of a page, as the navigation bar
with a large title of an iPhone or a Mac; what the page holds is its content.

| Part | How it is given | What it is |
|---|---|---|
| the title | `heading` | the name of the page |
| the line under it | `detail` | a count, a day, what the page is about |
| a line with more than words | slot `detail` | tags, a date with a state |
| the way back | `back`, `back-label` | the address one step up and its name, above the title with an arrow |
| the buttons | slot `tools` | what can be done on the page, beside the title |
| the search | slot `search` | beside the buttons at a desk; up to 720px wide a line of its own under the title, as wide as the page |

The title is twice the size of the text: 26px with a pointer, 34px on a touch screen, as on a Mac and an iPhone
([[One design system has two densities]]).

**The way back** follows its address as a row does. Before, the page fires `back`, which can be cancelled: a page
that goes back without a new address (a detail that closes) does it itself.

**It does not scroll.** The place it stands in scrolls, mostly the page of a split view
([[An app is framed by a split view with a sidebar]]); a page inside the detail of a list stands in that.

## See also

- [[A list and what is open of it stand side by side]] — the page inside the detail
- [[Every app builds from the widgets of the design system]] — the widgets in its content

Source: host/web/ui/page.js; host/README.md, "The design system"
