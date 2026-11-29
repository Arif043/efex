// The sign-in page of a host a team uses. After signing in it goes on to where the person wanted to be.
const GERMAN = { title: "Anmelden", name: "Name", password: "Passwort", go: "Anmelden",
  "Name or password is wrong.": "Name oder Passwort stimmt nicht.",
  "Too many wrong tries. Wait five minutes.": "Zu viele falsche Versuche. Warte fünf Minuten.",
  "Name and password are needed.": "Name und Passwort fehlen.",
  "No connection to the server.": "Keine Verbindung zum Server." };
const german = (navigator.language || "").startsWith("de");
const t = (text) => (german && GERMAN[text]) || text;

if (german) {
  document.documentElement.lang = "de";
  document.title = GERMAN.title;
  for (const part of document.querySelectorAll("[data-text]")) part.textContent = GERMAN[part.dataset.text];
}

// Only a place on this host: never an address someone put into the link.
function wanted() {
  const next = new URLSearchParams(location.search).get("next") || "/";
  return next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/";
}

const form = document.getElementById("sign-in");
const problem = document.getElementById("problem");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  problem.textContent = "";
  const body = JSON.stringify({ name: form.elements.name.value, password: form.elements.password.value });
  const answer = await fetch("/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => null);
  if (answer?.ok) return location.replace(wanted());
  problem.textContent = t(answer ? (await answer.json().catch(() => ({}))).error || answer.statusText : "No connection to the server.");
  button.disabled = false;
  form.elements.password.select();
});
