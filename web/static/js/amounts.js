// Tokens and money as people read them, in the reader's language: "1.2M", "$0.40".
import { locale } from "./texts.js";

const short = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
const money = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" });

export const tokens = (count) => short.format(count || 0);
// What it would cost, as the agents reckon; "" where none of them named a price.
export const priced = (usd) => (usd === null || usd === undefined ? "" : money.format(usd));
