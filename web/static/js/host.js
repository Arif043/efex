// What the page that holds the workspace gives it: its element, where it is served, the key, and the
// part of the address that is its own. The workspace hands the same to every app it holds, one level down.
export const host = { root: null, base: "/", token: "", path: () => "", link: (path) => `#/${path}`, go: () => {}, onPath: () => {} };

export function setHost(given) {
  Object.assign(host, given);
}

const url = (path) => `${host.base}api/${path}`;

async function call(path, body) {
  const response = await fetch(url(path), { method: body ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: { "X-Host-Token": host.token, ...(body ? { "Content-Type": "application/json" } : {}) } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}

export const get = (path) => call(path);
export const post = (path, body) => call(path, body);

// The agent's answer as it arrives: one event after the other.
export async function* stream(body) {
  const response = await fetch(url("chat"), { method: "POST", body: JSON.stringify(body),
    headers: { "X-Host-Token": host.token, "Content-Type": "application/json" } });
  if (!response.ok) throw new Error((await response.json()).error || response.statusText);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    const blocks = (rest + value).split("\n\n");
    rest = blocks.pop();
    for (const block of blocks) if (block.startsWith("data: ")) yield JSON.parse(block.slice(6));
  }
}
