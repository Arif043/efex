// Puts a text on the clipboard and says whether it got there. A browser has navigator.clipboard only over HTTPS and
// on the computer itself; a page opened by an address of the network (http://192.168.…) copies the older way, from a
// field that is there for a moment. It must be called from a press or a key.
function theOlderWay(text, page) {
  const before = page.activeElement;
  const field = page.createElement("textarea");
  field.value = text;
  field.readOnly = true;  // no keyboard comes up on a phone
  field.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px";
  page.body.append(field);
  field.select();
  try {
    return page.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    before?.focus?.();
  }
}

export async function copied(text, clipboard = globalThis.navigator?.clipboard, page = globalThis.document) {
  if (!clipboard) return theOlderWay(text, page);
  return clipboard.writeText(text).then(() => true, () => false);
}
