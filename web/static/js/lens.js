// The dock's glass bends what lies behind it, as a thick pane does: towards its rim the picture is drawn
// inwards, so an edge that passes under the glass curves before it leaves it.
//
// A browser can do that only where a filter of SVG may stand in backdrop-filter, which is Chromium alone.
// Elsewhere this module does nothing and the glass stays as its style sheet draws it (styles-dock.js).
// The filter moves every point by what a picture says, the map: red is the way to the side, green the way
// up or down, grey no way at all. The map is drawn for the glass as large as it is, and again when it grows.
// Glass bends blue light more than red: the three colours are moved each by its own measure and laid over one
// another again, so an edge behind the rim shows a fine seam of colour.
const ID = "dock-lens";
const RIM = 24;      // how far from its edge the glass bends, in pixels
const BEND = 120;    // how far a point at the very edge is moved
const BLUR = "2px";  // a bent picture needs little softening: the bend is to be seen
// colour: [how much of the bend it takes, the matrix that keeps this colour alone]
const COLOURS = { red: [1, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"], green: [0.86, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],
  blue: [0.72, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"] };
const SVG = "http://www.w3.org/2000/svg";

export const bends = () => Boolean(navigator.userAgentData?.brands?.some((brand) => brand.brand === "Chromium"));

// Where the point (x, y) of a rounded box lies: how deep inside it, and which way is inwards there.
function inside(x, y, width, height, radius) {
  const [px, py] = [x - width / 2, y - height / 2];
  const [qx, qy] = [Math.abs(px) - (width / 2 - radius), Math.abs(py) - (height / 2 - radius)];
  const corner = qx > 0 && qy > 0;
  const far = corner ? Math.hypot(qx, qy) : Math.max(qx, qy);
  const [nx, ny] = corner ? [qx / far, qy / far] : qx > qy ? [1, 0] : [0, 1];
  return { depth: radius - far, inX: -Math.sign(px) * nx, inY: -Math.sign(py) * ny };
}

// The map as a picture: grey in the middle, redder and greener the nearer the rim.
function map(width, height, radius) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const context = canvas.getContext("2d");
  const picture = context.createImageData(width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const { depth, inX, inY } = inside(x + 0.5, y + 0.5, width, height, radius);
    const pull = Math.max(0, Math.min(1, 1 - depth / RIM)) ** 2.4;  // gentle far inside, steep at the very edge, as a rounded rim
    picture.data.set([128 + 127 * inX * pull, 128 + 127 * inY * pull, 128, 255], (y * width + x) * 4);
  }
  context.putImageData(picture, 0, 0);
  return canvas.toDataURL();
}

// One colour of the picture, bent by its own measure.
const bent = ([name, [share, alone]]) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${BEND * share}" xChannelSelector="R" yChannelSelector="G" result="${name}-bent"/>
    <feColorMatrix in="${name}-bent" type="matrix" values="${alone}" result="${name}"/>`;

// The filter, kept beside the glass in the same tree, so the glass can name it.
function filter(root) {
  const found = root.querySelector(`#${ID}`);
  if (found) return found;
  const svg = root.appendChild(document.createElementNS(SVG, "svg"));
  svg.setAttribute("style", "position: absolute; width: 0; height: 0;");
  svg.innerHTML = `<filter id="${ID}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feImage result="map" preserveAspectRatio="none"/>${Object.entries(COLOURS).map(bent).join("")}
    <feBlend in="red" in2="green" mode="screen" result="warm"/><feBlend in="warm" in2="blue" mode="screen"/></filter>`;
  return svg.firstElementChild;
}

// Gives the glass its bend, fitted to its size now. Called again whenever the glass changes its size.
export function lens(root, glass) {
  if (!bends() || !glass) return;
  const [width, height] = [Math.round(glass.offsetWidth), Math.round(glass.offsetHeight)];
  if (!width || !height) return;
  const picture = filter(root).firstElementChild;
  for (const [name, value] of [["href", map(width, height, parseFloat(getComputedStyle(glass).borderRadius))], ["width", width], ["height", height]]) picture.setAttribute(name, value);
  glass.style.setProperty("--lens", `url(#${ID})`);
  glass.style.setProperty("--glass-blur", BLUR);
}
