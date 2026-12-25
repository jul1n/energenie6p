import { calculateSm2, formatInterval, NEUVE, souvenir } from "./sm2.js";

const $ = (id) => document.getElementById(id);
const racine = document.documentElement;
const reduit = !racine.classList.contains("defile");
const AUJOURDHUI = new Date(); AUJOURDHUI.setHours(12, 0, 0, 0);
const court = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const long = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const dateDe = (j) => { const d = new Date(AUJOURDHUI); d.setDate(d.getDate() + j); return d; };
const nJours = (n) => `${n} jour${n > 1 ? "s" : ""}`, borne = (x) => Math.min(1, Math.max(0, x));

/* ---- Cinq cartes et leur historique d'exemple, rejoué avec le vrai calcul ---- */
const EXEMPLE = [ // réponses passées, jours de retard à chaque passage, échéance
  { pays: "Suisse", capitale: "Berne", photo: "berne", drapeau: "suisse", vue: "Vue de l’hôtel Bellevue, vers 1890-1900", notes: [4, 0, 4, 4], retards: [0, 6, 0, 0], dans: 0 },
  { pays: "Cuba", capitale: "La Havane", photo: "havane", drapeau: "cuba", vue: "Théâtre Tacón, 1900", notes: [4, 4], retards: [0, 0], dans: 2 },
  { pays: "Danemark", capitale: "Copenhague", photo: "copenhague", drapeau: "danemark", vue: "Vue générale, vers 1890-1900", notes: [5, 4], retards: [0, 4], dans: 0 },
  { pays: "Algérie", capitale: "Alger", photo: "alger", drapeau: "algerie", vue: "Vue de l’Amirauté, vers 1899", notes: [4, 3, 4], retards: [0, 6, 0], dans: 5 },
  { pays: "Italie", capitale: "Rome", photo: "rome", drapeau: "italie", vue: "Le Forum, vers 1890-1900", notes: [5, 5], retards: [0, 0], dans: 10 },
];
const etat = { jour: 0, base: 0, cartes: [], active: 0, retournee: false, annee: 0, wa: 0, wb: 0, jourAnnee: 0, passages: [], charge: [] };

function repondre(c, note, jour) {
  Object.assign(c, calculateSm2(c, note));
  c.journal.push({ jour, intervalle: c.interval }); c.echeance = jour + c.interval;
}
function depart() {
  etat.cartes = EXEMPLE.map((x) => {
    const c = { ...x, ...NEUVE, journal: [], echeance: 0 };
    x.notes.forEach((n, i) => repondre(c, n, c.echeance + x.retards[i]));
    const decalage = x.dans - c.echeance;
    c.journal.forEach((e) => { e.jour += decalage; }); c.echeance = x.dans;
    return c;
  });
  Object.assign(etat, { jour: 0, base: 0, active: 0, retournee: false });
}
const memoire = (c) => { const e = c.journal.at(-1); return souvenir(etat.jour - e.jour, e.intervalle); };
const dues = () => etat.cartes.map((c, i) => i).filter((i) => etat.cartes[i].echeance <= etat.jour).sort((a, b) => etat.cartes[a].echeance - etat.cartes[b].echeance);

/* ---- Réviser ---- */
let scene = null;
const boutons = [...document.querySelectorAll("#notes button")];
function afficher(message) {
  const c = etat.cartes[etat.active];
  $("question").textContent = !c ? "Rien à revoir ce jour-là." : etat.retournee ? `${c.pays}\u00a0: ${c.capitale}` : `Quelle est la capitale\u00a0? ${c.pays}`;
  if (message !== undefined) $("message").textContent = message;
  $("retourner").hidden = !c || etat.retournee; $("prochain").hidden = !!c; $("notes").hidden = !c || !etat.retournee;
  if (c) for (const b of boutons) b.lastElementChild.textContent = formatInterval(calculateSm2(c, +b.dataset.note).interval);
  const passe = etat.jour - etat.base;
  $("jour").max = Math.max(60, passe, ...etat.cartes.map((x) => x.echeance - etat.base + 5)); $("jour").value = passe;
  $("date").textContent = long.format(dateDe(etat.jour));
  $("jour").setAttribute("aria-valuetext", `${long.format(dateDe(etat.jour))}, ${nJours(passe)} plus tard`);
  if (scene) return scene.maj();
  const m = c ? c : etat.cartes[0], vu = !c || etat.retournee; // sans 3D : la même carte, à plat
  $("repli-image").src = `images/${vu ? m.photo : `drapeau-${m.drapeau}`}.webp`;
  $("repli-image").alt = vu ? `${m.capitale} : ${m.vue}` : `Drapeau : ${m.pays}`;
  $("repli-image").style.filter = vu ? `saturate(${memoire(m)}) opacity(${0.25 + 0.75 * memoire(m)})` : "";
  $("repli-texte").textContent = vu ? `${m.pays}, capitale\u00a0: ${m.capitale}` : m.pays;
}
const dedans = () => $("reponses").contains(document.activeElement);
const viser = (avait) => { if (avait) $("reponses").querySelector("button:not([hidden]):not([hidden] *)")?.focus({ preventScroll: true }); };

function aller(jour, message) {
  etat.jour = Math.max(etat.base, Math.round(jour));
  const d = dues(), n = d.length;
  if (!d.includes(etat.active)) { etat.active = d[0] ?? -1; etat.retournee = false; }
  afficher(message ?? (n ? `${n} carte${n > 1 ? "s" : ""} à revoir. Les photos pâlissent.` : "Rien ne presse."));
}
function retourner() {
  if (etat.active < 0 || etat.retournee) return;
  const avait = dedans(); etat.retournee = true;
  afficher("Vous le saviez\u00a0? Chaque réponse a son délai."); viser(avait);
}
function noter(note) {
  const c = etat.cartes[etat.active]; if (!c || !etat.retournee) return;
  const avait = dedans(); repondre(c, note, etat.jour);
  etat.base = etat.jour; etat.retournee = false; scene?.envoyer(etat.active); etat.active = dues()[0] ?? -1;
  afficher(`${c.capitale} reviendra le ${court.format(dateDe(c.echeance))}, dans ${nJours(c.interval)}.`); viser(avait);
}
function prochain() {
  const avait = dedans(), c = [...etat.cartes].sort((a, b) => a.echeance - b.echeance)[0], n = c.echeance - etat.jour;
  aller(Math.max(etat.jour, c.echeance), n > 0 ? `${nJours(n)} plus tard.` : undefined); viser(avait);
}
$("retourner").onclick = retourner; $("prochain").onclick = prochain;
boutons.forEach((b) => { b.onclick = () => noter(+b.dataset.note); });
$("jour").oninput = (e) => aller(etat.base + +e.target.value);
$("absence").onclick = () => aller(etat.jour + 30, "Trente jours sans réviser. Voyez l’état des photos.");
$("reprendre").onclick = () => { depart(); scene?.reprendre(); afficher("Retour au point de départ."); };
$("libre").addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  const note = { 1: 0, 2: 3, 3: 4, 4: 5 }[e.key];
  if (note !== undefined && etat.retournee) { e.preventDefault(); noter(note); }
});

/* ---- Une année, une réponse ---- */
let toujours = 4;
function passagesDe(note) {
  let c = { ...NEUVE }, jour = 0; const out = [];
  while (jour < 365) { c = calculateSm2(c, note); out.push({ jour, i: c.interval }); jour += c.interval; }
  return out;
}
function calculer() {
  const p = etat.passages = passagesDe(toujours), n = +$("nombre").value, nom = { 3: "Dur", 4: "Bien", 5: "Facile" }[toujours];
  document.querySelectorAll("[data-toujours]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.toujours === toujours)));
  $("annee-total").textContent = `${p.length} passages dans l’année, aux jours ${p.map((x) => x.jour).join(", ").replace(/, (\d+)$/, " et $1")}.`;
  etat.charge = Array.from({ length: 365 }, (_, j) => n * p.filter((x) => j - x.jour >= 0 && j - x.jour < 30).length);
  const total = etat.charge.reduce((a, b) => a + b, 0), max = Math.max(...etat.charge), quand = etat.charge.indexOf(max);
  $("nombre-dit").textContent = n;
  $("mur-total").textContent = `${n * 30} cartes apprises, ${total.toLocaleString("fr-FR")} passages en un an si vous répondez toujours «\u00a0${nom}\u00a0». Jour le plus chargé\u00a0: ${max} cartes, le ${court.format(dateDe(quand))}.`;
  $("passages").innerHTML = p.map((x) => `<li><img src="images/berne.webp" width="800" height="600" loading="lazy" alt="">Jour ${x.jour}</li>`).join("");
  $("passages").setAttribute("aria-label", `Les passages d’une carte à qui l’on répond toujours ${nom}`);
  compter(); scene?.maj();
}
function compter() {
  const j = Math.floor(etat.jourAnnee), p = etat.passages, k = p.findLastIndex((x) => x.jour <= j), x = p[k];
  $("annee-jour").textContent = `Jour ${j}, ${court.format(dateDe(j))}`;
  $("annee-etat").textContent = `${k ? `${k + 1}e` : "1er"} passage fait. Souvenir supposé\u00a0: ${Math.round(100 * souvenir(j - x.jour, x.i))}\u00a0%. Suivant au jour ${x.jour + x.i}.`;
}
document.querySelectorAll("[data-toujours]").forEach((b) => { b.onclick = () => { toujours = +b.dataset.toujours; calculer(); }; });
$("nombre").oninput = calculer;

/* ---- Le défilement mène la scène, dans les deux sens ---- */
const lisse = (t) => t * t * (3 - 2 * t);
function defiler() {
  if (reduit || !scene) return;
  const h = $("scene").clientHeight, s = -$("parcours").getBoundingClientRect().top / h;
  etat.wa = lisse(borne((s - 0.15) / 0.5));
  etat.jourAnnee = 364.9 * borne((s - 0.65) / 3.1) ** 2.1;
  etat.wb = borne((s - 3.95) / 1.15);
  const phase = etat.wb > 0.25 ? "barre-mur" : etat.wa > 0.4 ? "barre-annee" : "libre";
  if (!$(phase).classList.contains("active")) { for (const b of $("barres").children) b.classList.toggle("active", b.id === phase); scene.cadrer(); }
  $("parcours").style.setProperty("--titre", borne(1 - s * 3).toFixed(2));
  compter(); scene.maj();
}
addEventListener("scroll", defiler, { passive: true }); addEventListener("resize", defiler);

/* ---- Le jeu des villes : trois autres vues réelles ---- */
const JEU = [
  { image: "jeu1", h: 637, ville: "Copenhague", choix: ["Berne", "Copenhague", "Rome", "La Havane"], alt: "Photographie ancienne d’une ville au bord d’un canal, avec une flèche torsadée.", dit: "La Bourse et sa flèche, vers 1890-1900." },
  { image: "jeu2", h: 640, ville: "Alger", choix: ["Alger", "La Havane", "Copenhague", "Rome"], alt: "Photographie ancienne d’un port de mer vu d’un boulevard, avec une jetée.", dit: "Le port et l’Amirauté, vers 1899." },
  { image: "jeu3", h: 658, ville: "Rome", choix: ["La Havane", "Berne", "Rome", "Alger"], alt: "Photographie ancienne d’une grande fontaine sculptée adossée à un palais.", dit: "La fontaine de Trevi, vers 1890-1900." },
];
let tour = 0, justes = 0;
function poser() {
  const q = JEU[tour]; Object.assign($("jeu-image"), { src: `images/${q.image}.webp`, height: q.h, alt: q.alt });
  $("verdict").textContent = ""; $("suivante").hidden = true;
  $("villes").replaceChildren(...q.choix.map((v) => { const b = document.createElement("button"); b.type = "button"; b.textContent = v; b.onclick = () => juger(b, q); return b; }));
}
function juger(b, q) {
  const bon = b.textContent === q.ville; justes += bon;
  for (const x of $("villes").children) { x.disabled = true; if (x.textContent === q.ville) x.classList.add("juste"); }
  if (!bon) b.classList.add("faux");
  const fin = tour === JEU.length - 1;
  $("verdict").textContent = `${bon ? "Oui" : `Non, c’est ${q.ville}`}. ${q.dit}${fin ? ` ${justes} sur ${JEU.length}.` : ""}`;
  $("suivante").textContent = fin ? "Rejouer" : "Photo suivante"; $("suivante").hidden = false; $("suivante").focus({ preventScroll: true });
}
$("suivante").onclick = () => { tour = (tour + 1) % JEU.length; if (!tour) justes = 0; poser(); $("villes").firstChild.focus({ preventScroll: true }); };

/* ---- Thème ---- */
const sombre = () => racine.dataset.theme === "sombre";
function peindre() { $("theme").setAttribute("aria-pressed", String(sombre())); document.querySelector("[name=theme-color]").content = sombre() ? "#191715" : "#efece6"; scene?.theme(sombre()); }
$("theme").onclick = () => {
  if (sombre()) delete racine.dataset.theme; else racine.dataset.theme = "sombre";
  try { localStorage.setItem("energenie-decouvrir-theme", sombre() ? "sombre" : "clair"); } catch { /* stockage refusé */ }
  peindre();
};

/* ---- Départ : le texte d'abord, la 3D ensuite ---- */
for (const id of ["theme", "barres", "villes"]) $(id).hidden = false;
depart(); calculer(); poser(); peindre(); afficher("Cherchez, puis touchez la carte.");
requestAnimationFrame(() => setTimeout(async () => {
  try {
    const { creerScene } = await import("./scene.js");
    scene = await creerScene($("scene"), $("barres"), etat, { reduit, sombre: sombre(), dateDe, surRetour: retourner, surJour: (j) => aller(j, j > etat.base ? `Nous voici le ${court.format(dateDe(j))}.` : undefined), surCarte(i) {
      const c = etat.cartes[i];
      if (c.echeance > etat.jour) aller(c.echeance, `${nJours(c.echeance - etat.jour)} plus tard.`);
      else { etat.active = i; etat.retournee = false; afficher(""); }
    } });
    racine.classList.add("relief"); $("libre").classList.add("active");
    scene.cadrer(); defiler(); scene.maj();
  } catch (e) { scene = null; racine.classList.remove("relief"); console.info("3D indisponible, la carte reste à plat.", e?.message); }
}));
