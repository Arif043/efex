// Elements without a framework. Text always goes in as text nodes, never as HTML.
function setAttribute(element, name, value) {
  if (name.startsWith("on")) element.addEventListener(name.slice(2), value);
  else if (name === "class") element.className = value;
  else if (name === "value") element.value = value;
  else if (value === true) element.setAttribute(name, "");
  else if (value !== false && value != null) element.setAttribute(name, value);
}

export function h(tag, attributes, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes || {})) setAttribute(element, name, value);
  element.append(...children.flat(Infinity).filter((child) => child != null && child !== false));
  return element;
}

export function show(target, ...children) {
  target.replaceChildren(...children.flat(Infinity).filter(Boolean));
}

// Where something that floats above an element is put: the nearest part marked data-layer, which
// carries the styles and the design tokens. Without one: the shadow root or the page.
export function layer(element) {
  const root = element.getRootNode();
  return element.closest("[data-layer]") || root.body || root;
}
