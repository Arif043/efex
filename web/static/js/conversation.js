// Which conversation a call has: with a provider's voice that hears and speaks at once, where the workspace
// has one and this browser can stream the microphone, else the one that takes turns with what this computer
// has. Both are used alike by the call (call.js): lines, mode, ear, blocked, start, press, end.
import { Ear, canHear } from "./ear.js";
import { LINES } from "./lines.js";
import { LiveTalk } from "./live-talk.js";
import { Mic } from "./mic.js";
import { Speaker } from "./speaker.js";
import { Voice } from "./speak.js";
import { Talk } from "./talk.js";
import { locale } from "./texts.js";

// What a call shows before its conversation is there.
export const WAITING = { mode: "connecting", lines: [], ear: null, blocked: false };

// provider: the name of the workspace's voice, or nothing. hears: this computer turns speech into text.
export function conversed(provider, { api, call, hears, changed }) {
  if (LINES[provider] && canHear() && globalThis.AudioWorkletNode) {
    return new LiveTalk({ api, call, changed, opened: () => api.call(`voice/${call.id}`), line: new LINES[provider](), mic: new Mic(), speaker: new Speaker() });
  }
  return new Talk({ api, call, changed, voice: new Voice(undefined, locale), ear: hears ? new Ear() : null });
}
