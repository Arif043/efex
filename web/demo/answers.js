// What the agent of the demo answers: prepared texts, chosen by the words of the message, told piece by piece as an
// agent's answer arrives. No agent runs; the last answer says so and what a real workspace would do. They stand in
// every language the pages speak (kit/language.js); the café itself is a German one in each.
const ANSWERS = { de: [
  { words: ["fällig", "melden", "erinner"], steps: ["crm today", "crm customers"],
    text: "Als Nächstes ist eine Erinnerung fällig: **Stadtwerke Beispielstadt**, das Angebot für die Weihnachtsfeier nachfassen. Ansprechpartnerin ist Julia Brandt.\n\nBei der **Buchhandlung Seitenweise** steht im Januar die Abstimmung der Lesungen fürs Frühjahr an." },
  { words: ["angebot", "deal", "pipeline"], steps: ["crm pipeline"],
    text: "Offen sind zwei Angebote: das **Kuchenbuffet für die Stadtwerke** (720 €, Angebot verschickt) und die **Lesung mit Kaffee und Kuchen** bei Seitenweise im Januar (240 €). Gewonnen: zwei Geburtstagskuchen für Helga Wagner." },
  { words: ["kaffee", "rösterei", "bestell"], steps: ["note-search Rösterei", "inbox"],
    text: "Die Kaffeebestellung geht jeden **Freitag bis 10 Uhr** an die Rösterei Bergfeld, geliefert wird am Dienstag. Üblich sind 12 kg Hausmischung und 3 kg Espresso.\n\nDie Bestellung für diese Woche ist vorbereitet und wartet im **Eingang** auf deine Freigabe." },
  { words: ["kuchen", "back", "mia"], steps: ["note-search Kuchen"],
    text: "Ab 5:30 Uhr backt die Backstube drei Kuchen und zwei Bleche Brötchen, am Wochenende einen vierten Kuchen. Verantwortlich ist **Mia**. Was abends übrig bleibt, geht an die Tafel." },
  { words: ["plan", "schicht", "woche", "jonas"], steps: ["automations", "runs"],
    text: "Den Wochenplan schreibe ich jeden **Montag um 9 Uhr** aus Schichten, Bestellungen und Terminen. Der letzte steht: 14 Schichten, Lieferung der Rösterei am Dienstag, eine Gruppe von 12 am Samstag um 15 Uhr." },
  { words: ["karte", "herbst", "preis", "suppe"], steps: ["note-search Herbstkarte", "file-list Speisekarte"],
    text: "Die Herbstkarte gilt vom 1. Oktober bis Ende November: Kürbissuppe mit Brot (6,50 €), Zwetschgenkuchen (4,20 €) und Chai mit Hafermilch (4,10 €). Die ganze Karte liegt unter Dateien in „Angebot“." },
], en: [
  { words: ["due", "get in touch", "remind"], steps: ["crm today", "crm customers"],
    text: "The next follow-up due: **Stadtwerke Beispielstadt**, follow up the offer for the Christmas party. The contact is Julia Brandt.\n\nWith the **bookshop Seitenweise**, the spring readings are to be agreed in January." },
  { words: ["offer", "deal", "pipeline"], steps: ["crm pipeline"],
    text: "Two offers are open: the **cake buffet for the Stadtwerke** (€720, offer sent) and the **reading with coffee and cake** at Seitenweise in January (€240). Won: two birthday cakes for Helga Wagner." },
  { words: ["coffee", "roast", "order"], steps: ["note-search roastery", "inbox"],
    text: "The coffee order goes to the roastery every **Friday before 10**, delivered on Tuesday: usually 12 kg house blend and 3 kg espresso.\n\nThis week's order is prepared and waits in the **inbox** for your approval." },
  { words: ["cake", "bak", "mia"], steps: ["note-search cake"],
    text: "From 5:30 the bakery bakes three cakes and two trays of rolls, a fourth cake at the weekend. **Mia** is in charge. What is left in the evening goes to the food bank." },
  { words: ["plan", "shift", "week", "jonas"], steps: ["automations", "runs"],
    text: "I write the weekly plan every **Monday at 9** from shifts, orders and bookings. The last one: 14 shifts, the roastery delivers on Tuesday, a group of 12 on Saturday at 3 pm." },
], tr: [
  { words: ["hatırlat", "ilgilen", "vadesi", "ara"], steps: ["crm today", "crm customers"],
    text: "Sıradaki hatırlatma: **Stadtwerke Beispielstadt**, yılbaşı kutlaması için verilen teklifi takip et. İlgili kişi Julia Brandt.\n\n**Seitenweise kitabevi** ile ilkbahar okumaları ocak ayında kararlaştırılacak." },
  { words: ["teklif", "fırsat", "pipeline"], steps: ["crm pipeline"],
    text: "İki teklif açık: **Stadtwerke için pasta büfesi** (720 €, teklif gönderildi) ve ocak ayında Seitenweise'de **kahve ve pastalı okuma** (240 €). Kazanılan: Helga Wagner için iki doğum günü pastası." },
  { words: ["kahve", "kavur", "sipariş"], steps: ["note-search Rösterei", "inbox"],
    text: "Kahve siparişi her **cuma saat 10'a kadar** kavurma atölyesine gider, salı günü teslim edilir: genellikle 12 kg ev harmanı ve 3 kg espresso.\n\nBu haftanın siparişi hazır ve **gelen kutusunda** onayını bekliyor." },
  { words: ["pasta", "kek", "fırın", "mia"], steps: ["note-search Kuchen"],
    text: "Fırın 5:30'dan itibaren üç pasta ve iki tepsi küçük ekmek pişirir, hafta sonu dördüncü bir pasta daha. Sorumlusu **Mia**. Akşam kalanlar gıda bankasına gider." },
  { words: ["plan", "vardiya", "hafta", "jonas"], steps: ["automations", "runs"],
    text: "Haftalık planı her **pazartesi saat 9'da** vardiyalardan, siparişlerden ve rezervasyonlardan yazarım. Sonuncusu: 14 vardiya, kavurma atölyesi salı günü teslim ediyor, cumartesi 15:00'te 12 kişilik bir grup." },
] };

const OTHERWISE = {
  de: "In dieser Demo antworte ich mit vorbereiteten Texten. Frag mich zum Beispiel nach der **Kaffeebestellung**, den **Kuchen** oder dem **Wochenplan**.\n\nIn einem echten Workspace kennt der Agent alle Apps und den Kontext, gibt Aufgaben an die Apps weiter und fragt nach, bevor er etwas verändert.",
  en: "In this demo I answer with prepared texts. Ask me, for example, about the **coffee order**, the **cakes** or the **weekly plan**.\n\nIn a real workspace the agent knows every app and the context, hands tasks to the apps and asks before anything that changes something.",
  tr: "Bu demoda hazır metinlerle yanıt veriyorum. Örneğin **kahve siparişini**, **pastaları** ya da **haftalık planı** sor.\n\nGerçek bir çalışma alanında ajan tüm uygulamaları ve bağlamı tanır, görevleri uygulamalara verir ve bir şeyi değiştirmeden önce sorar.",
};

// language: the one the page speaks; one the demo has no answers in is answered in English.
export function answered(message, language = "en") {
  const said = String(message).toLowerCase();
  const spoken = language in ANSWERS ? language : "en";
  return ANSWERS[spoken].find((answer) => answer.words.some((word) => said.includes(word))) || { steps: [], text: OTHERWISE[spoken] };
}

// The events of the answer, in the form the chat reads from the host's stream (kit/api.js, stream).
export function* events(message, language) {
  const { steps, text } = answered(message, language);
  for (const step of steps) yield { kind: "tool", text: step };
  for (const piece of text.match(/\S+\s*/g) || []) yield { kind: "text", text: piece };
}
