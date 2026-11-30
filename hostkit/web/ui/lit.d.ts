// What the widgets use of Lit, which the chat kit carries as one file without types (kit/vendor/lit.js).
// Only what is used is named here; add to it when a widget needs more.
declare module "*/kit/vendor/lit.js" {
  export class CSSResult { readonly cssText: string; }
  export interface TemplateResult { readonly strings: TemplateStringsArray; readonly values: readonly unknown[]; }
  export const nothing: unique symbol;
  export function html(strings: TemplateStringsArray, ...values: unknown[]): TemplateResult;
  export function css(strings: TemplateStringsArray, ...values: (CSSResult | number)[]): CSSResult;
  export function unsafeCSS(value: unknown): CSSResult;

  export interface PropertyDeclaration {
    type?: typeof String | typeof Number | typeof Boolean | typeof Object | typeof Array;
    attribute?: boolean | string;
    reflect?: boolean;
    state?: boolean;
  }
  export type Changed = Map<PropertyKey, unknown>;

  export class LitElement extends HTMLElement {
    static properties?: Record<string, PropertyDeclaration>;
    static styles?: CSSResult | CSSResult[];
    readonly renderRoot: HTMLElement | ShadowRoot;
    readonly updateComplete: Promise<boolean>;
    requestUpdate(name?: PropertyKey, oldValue?: unknown): void;
    connectedCallback(): void;
    disconnectedCallback(): void;
    protected render(): unknown;
    protected willUpdate(changed: Changed): void;
    protected firstUpdated(changed: Changed): void;
    protected updated(changed: Changed): void;
  }
}
