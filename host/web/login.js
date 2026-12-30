// The sign-in page of a host. After signing in it goes on to where the person wanted to be. While nobody has an
// account it makes the first one instead, for whoever comes with the link from the terminal (its key stands after
// the #); without that link it says where to find it.
// It stands alone, before anybody is signed in, so it brings its own words: the English ones are the page's and the
// server's, and here is how they read in German and Turkish. The language is the one chosen for this browser in the
// settings of a workspace (kit/language.js keeps it under this key), else the browser's own.
const WORDS = {
  de: { repeat: "Wiederholen", "Create your account": "Konto anlegen", "Create account": "Konto anlegen", "Nobody has an account yet": "Noch hat niemand ein Konto",
    "This is the first account, so it is an administrator. The password has at least 12 characters.": "Es ist das erste Konto und deshalb Verwalter. Das Passwort hat mindestens 12 Zeichen.",
    "Open the link that efex shows in the terminal. Only with it the first account can be made.": "Öffne den Link, den efex im Terminal zeigt. Nur damit lässt sich das erste Konto anlegen.",
    "The two passwords differ.": "Die beiden Passwörter sind verschieden.",
    "This link is not the one of this start. Open the one in the terminal.": "Dieser Link gehört nicht zu diesem Start. Öffne den aus dem Terminal.",
    "There is an account already. Sign in with it.": "Es gibt schon ein Konto. Melde dich damit an.",
    "A password has 12 to 256 characters": "Ein Passwort hat 12 bis 256 Zeichen.",
    "An account name has 2 to 32 characters: letters, digits, dot, hyphen, underscore": "Ein Kontoname hat 2 bis 32 Zeichen: Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich.",
    title: "Anmelden", name: "Name", password: "Passwort", go: "Anmelden",
    "Name or password is wrong.": "Name oder Passwort stimmt nicht.",
    "Too many wrong tries. Wait five minutes.": "Zu viele falsche Versuche. Warte fünf Minuten.",
    "Name and password are needed.": "Name und Passwort fehlen.",
    "No connection to the server.": "Keine Verbindung zum Server." },
  tr: { repeat: "Tekrarla", "Create your account": "Hesabını oluştur", "Create account": "Hesap oluştur", "Nobody has an account yet": "Henüz kimsenin hesabı yok",
    "This is the first account, so it is an administrator. The password has at least 12 characters.": "Bu ilk hesap, bu yüzden yöneticidir. Parola en az 12 karakterdir.",
    "Open the link that efex shows in the terminal. Only with it the first account can be made.": "efex'in terminalde gösterdiği bağlantıyı aç. İlk hesap yalnızca onunla oluşturulabilir.",
    "The two passwords differ.": "İki parola birbirinden farklı.",
    "This link is not the one of this start. Open the one in the terminal.": "Bu bağlantı bu başlatmaya ait değil. Terminaldekini aç.",
    "There is an account already. Sign in with it.": "Zaten bir hesap var. Onunla oturum aç.",
    "A password has 12 to 256 characters": "Bir parola 12 ile 256 karakter arasındadır.",
    "An account name has 2 to 32 characters: letters, digits, dot, hyphen, underscore": "Bir hesap adı 2 ile 32 karakter arasındadır: harfler, rakamlar, nokta, tire, alt çizgi.",
    title: "Oturum aç", name: "Ad", password: "Parola", go: "Oturum aç",
    "Name or password is wrong.": "Ad veya parola yanlış.",
    "Too many wrong tries. Wait five minutes.": "Çok fazla yanlış deneme. Beş dakika bekle.",
    "Name and password are needed.": "Ad ve parola gerekli.",
    "No connection to the server.": "Sunucuyla bağlantı yok." },
};
function chosen() {
  try {
    return localStorage.getItem("efex.language") || "";
  } catch {
    return "";
  }
}
const language = (chosen() || navigator.language || "en").slice(0, 2).toLowerCase();
const said = WORDS[language];
const t = (text) => said?.[text] || text;

if (said) {
  document.documentElement.lang = language;
  document.title = said.title;
  for (const part of document.querySelectorAll("[data-text]")) part.textContent = said[part.dataset.text];
}

// Only a place on this host: never an address someone put into the link.
function wanted() {
  const next = new URLSearchParams(location.search).get("next") || "/";
  return next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/";
}

const form = document.getElementById("sign-in");
const problem = document.getElementById("problem");
const hint = document.getElementById("hint");
const key = location.hash.startsWith("#key=") ? location.hash.slice(5) : "";
window.addEventListener("hashchange", () => location.reload());  // the link of a new start differs only after the #
let first = false;  // this page makes the first account

function told(title, text) {
  form.querySelector("h1").textContent = document.title = t(title);
  Object.assign(hint, { textContent: t(text), hidden: false });
}

// Whether an account is there yet. The form listens before the answer comes, and waits for it: a form nobody listens
// to is sent by the browser itself.
const ready = fetch("/auth/first").then((answer) => answer.json()).catch(() => ({})).then(prepared);

function prepared(waiting) {
  if (!waiting.open) return;
  if (!key) {
    told("Nobody has an account yet", "Open the link that efex shows in the terminal. Only with it the first account can be made.");
    for (const part of form.querySelectorAll(".fields, button")) part.hidden = true;
    return;
  }
  first = true;
  told("Create your account", "This is the first account, so it is an administrator. The password has at least 12 characters.");
  form.querySelector("button").textContent = t("Create account");
  document.getElementById("again").hidden = false;
  form.elements.again.required = true;
  Object.assign(form.elements.password, { autocomplete: "new-password", minLength: 12 });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  if (button.disabled) return;
  button.disabled = true;
  await ready;
  button.disabled = false;
  if (first && form.elements.password.value !== form.elements.again.value) {
    problem.textContent = t("The two passwords differ.");
    return form.elements.again.select();
  }
  button.disabled = true;
  problem.textContent = "";
  const body = JSON.stringify({ ...(first && { key }), name: form.elements.name.value, password: form.elements.password.value });
  const answer = await fetch(first ? "/auth/first" : "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => null);
  if (answer?.ok) return location.replace(wanted());
  problem.textContent = t(answer ? (await answer.json().catch(() => ({}))).error || answer.statusText : "No connection to the server.");
  button.disabled = false;
  form.elements.password.select();
});
form.querySelector("button").disabled = false;
