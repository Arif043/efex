// The maker's mark of an agent, drawn from a file in img/. The chat shows it, and so may a page of an app: it takes
// logoStyles into its styles and draws logo(agent), as large as the words around it.
import { css, html, unsafeCSS } from "./vendor/lit.js";

const image = (name) => unsafeCSS(`url("${new URL(`./img/${name}.svg`, import.meta.url).href}")`);
const IMAGE = { claude: image("claude"), openai: image("openai"), pi: image("pi"), auto: image("auto") };

export const logo = (agent) => html`<span class="logo ${agent.logo}" aria-hidden="true"></span>`;

export const logoStyles = css`
.logo { display: inline-block; width: 1.15em; height: 1.15em; flex-shrink: 0; vertical-align: -0.2em; margin-right: 0.45em; background: currentColor; mask: center / contain no-repeat; -webkit-mask: center / contain no-repeat; }
.logo.claude { background: #d97757; mask-image: ${IMAGE.claude}; -webkit-mask-image: ${IMAGE.claude}; }
.logo.openai { mask-image: ${IMAGE.openai}; -webkit-mask-image: ${IMAGE.openai}; }
/* Pi's mark has three colours of its own: it is shown as it is, not cut out of one colour. */
.logo.pi { background: center / contain no-repeat ${IMAGE.pi}; mask: none; -webkit-mask: none; }
.logo.auto { mask-image: ${IMAGE.auto}; -webkit-mask-image: ${IMAGE.auto}; }
`;
