// Le calendrier en relief : une dalle par jour. Il se déroule en route, puis se range en mur de mois.
import * as THREE from "./vendor/three.module.min.js";
import { souvenir } from "./sm2.js";

const SERIF = '"Didot","Bodoni 72","Bodoni MT","Playfair Display",Georgia,serif', SANS = '"Gill Sans","Gill Sans MT",Calibri,"Segoe UI",system-ui,sans-serif';
const T = 1.3, NB = 61 * 7, FOCALE = 34;
const TONS = {
  clair: { fond: "#efece6", dalle: "#fffefb", fin: "#e4dfd5", passe: "#d3cdc1", encre: "#16130f", rose: "#f0a3c9", vif: "#d1006c", ciel: 2.3, soleil: 1.5 },
  sombre: { fond: "#191715", dalle: "#37322d", fin: "#2b2723", passe: "#211e1b", encre: "#f6f2ea", rose: "#8c1a55", vif: "#ff5fae", ciel: 2.2, soleil: 1.9 },
};
const toile = (l, h) => { const c = document.createElement("canvas"); c.width = l; c.height = h; return [c, c.getContext("2d")]; };
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (t) => t * t * (3 - 2 * t), mel = (a, b, t) => a + (b - a) * t;
const image = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });

/** Une carte de musée : passe-partout blanc, image, cartel. */
function carteImprimee(img, titre, sous, drapeau) {
  const [c, x] = toile(960, 864);
  x.fillStyle = "#fffefb"; x.fillRect(0, 0, 960, 864);
  if (drapeau) {
    x.fillStyle = "#efece6"; x.fillRect(48, 48, 864, 600);
    const e = Math.min(640 / img.width, 430 / img.height), l = img.width * e, h = img.height * e;
    x.shadowColor = "#0004"; x.shadowBlur = 26; x.shadowOffsetY = 10; x.drawImage(img, 480 - l / 2, 348 - h / 2, l, h); x.shadowColor = "transparent";
  } else { const h = 864 * 0.694; x.drawImage(img, 0, (img.height - img.width * 0.694) / 2, img.width, img.width * 0.694, 48, 48, 864, h); }
  x.fillStyle = "#16130f"; x.textAlign = "center"; x.textBaseline = "alphabetic";
  let t = 112; do { x.font = `${t -= 4}px ${SERIF}`; } while (x.measureText(titre).width > 850);
  x.fillText(titre, 480, 752); x.fillStyle = "#5c564d"; x.font = `38px ${SANS}`; x.fillText(sous, 480, 818);
  return texture(c);
}

export async function creerScene(hote, barres, etat, { reduit, sombre, dateDe, surRetour, surJour, surCarte }) {
  const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  const [photos, drapeaux] = await Promise.all(["photo", "drapeau"].map((k) => Promise.all(etat.cartes.map((c) => image(`images/${k === "photo" ? "" : "drapeau-"}${c[k]}.webp`)))));
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
  const el = rendu.domElement; el.setAttribute("aria-hidden", "true");
  const monde = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOCALE, 1, 0.1, 260);
  const brume = monde.fog = new THREE.Fog(0xffffff, 18, 50);
  const ciel = new THREE.HemisphereLight(0xffffff, 0xcfc6b8, 2), soleil = new THREE.DirectionalLight(0xfff6ea, 2);
  soleil.position.set(-6, 13, 6); soleil.target.position.set(0, 0, -4); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.normalBias = 0.03; soleil.shadow.bias = -0.0005;
  Object.assign(soleil.shadow.camera, { left: -13, right: 13, top: 14, bottom: -14, near: 1, far: 40 });
  monde.add(ciel, soleil, soleil.target);
  let tons = TONS.clair;

  /* ---- Dalles des jours ---- */
  const lundi = (dateDe(0).getDay() + 6) % 7, rang = (j) => (j + lundi) / 7; // numéro de semaine, continu
  const dalles = new THREE.InstancedMesh(new THREE.BoxGeometry(T * 0.94, 1, T * 0.94), new THREE.MeshLambertMaterial(), NB);
  dalles.castShadow = dalles.receiveShadow = true; dalles.frustumCulled = false; dalles.setColorAt(0, new THREE.Color());
  const plaque = new THREE.PlaneGeometry(T * 0.88, T * 0.88); plaque.rotateX(-Math.PI / 2);
  const cellule = new THREE.InstancedBufferAttribute(new Float32Array(NB * 2), 2); plaque.setAttribute("cellule", cellule);
  const [atlas, xa] = toile(1024, 1024), texAtlas = texture(atlas);
  const matNum = new THREE.MeshBasicMaterial({ map: texAtlas, transparent: true, depthWrite: false });
  matNum.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 cellule;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = uv / 8.0 + cellule;"); };
  const numeros = new THREE.InstancedMesh(plaque, matNum, NB); numeros.frustumCulled = false; monde.add(dalles, numeros);
  const moisCourt = new Intl.DateTimeFormat("fr-FR", { month: "short" }), moisLong = new Intl.DateTimeFormat("fr-FR", { month: "long" });
  function graver() {
    xa.clearRect(0, 0, 1024, 1024); xa.fillStyle = tons.encre; xa.textAlign = "center"; xa.textBaseline = "middle";
    for (let i = 0; i < 43; i++) {
      const x = (i % 8) * 128 + 64, y = Math.floor(i / 8) * 128 + 64;
      if (i < 31) { xa.font = `76px ${SERIF}`; xa.fillText(i + 1, x, y + 4); }
      else { xa.font = `62px ${SERIF}`; xa.fillText("1", x, y - 18); xa.font = `700 30px ${SANS}`; xa.fillText(moisCourt.format(new Date(2026, i - 31, 1)), x, y + 34); }
    }
    texAtlas.needsUpdate = true;
  }
  const jours = Array.from({ length: NB }, () => ({})), d0 = dateDe(0), m0 = d0.getFullYear() * 12 + d0.getMonth();
  let debut = null, colonnes = 5;
  function dater(sem) {
    debut = sem;
    for (let i = 0; i < NB; i++) {
      const j = sem * 7 + i - lundi, d = dateDe(j), n = d.getDate(), m = d.getFullYear() * 12 + d.getMonth() - m0, un = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7, c = n === 1 ? 31 + d.getMonth() : n - 1;
      Object.assign(jours[i], { j, m, n, col: i % 7, cm: (n - 1 + un) % 7, rm: Math.floor((n - 1 + un) / 7) });
      cellule.setXY(i, (c % 8) / 8, 1 - (Math.floor(c / 8) + 1) / 8);
    }
    cellule.needsUpdate = true;
  }
  const LM = 7 * T + 1.5, HM = 6 * T + 3.1;
  const murX = (o) => ((o.m % colonnes) - (colonnes - 1) / 2) * LM + (o.cm - 3) * T, murZ = (o) => (Math.floor(o.m / colonnes) - (Math.ceil(13 / colonnes) - 1) / 2) * HM + (o.rm - 1.9) * T;

  /* ---- Noms des mois ---- */
  const noms = Array.from({ length: 16 }, () => { const p = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.8), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); p.rotation.x = -Math.PI / 2; monde.add(p); return p; });
  const nomTex = new Map();
  function nom(m) {
    if (!nomTex.has(m)) { const [c, x] = toile(1024, 256), d = new Date(d0.getFullYear(), d0.getMonth() + m, 1); x.fillStyle = tons.encre; x.font = `190px ${SERIF}`; x.textBaseline = "middle"; x.fillText(moisLong.format(d), 8, 132, 1010); nomTex.set(m, texture(c)); }
    return nomTex.get(m);
  }

  /* ---- Cartes ---- */
  const L = 2, H = 1.8, plan = new THREE.PlaneGeometry(L, H), bloc = new THREE.BoxGeometry(L, H, 0.05), socle = new THREE.BoxGeometry(L * 0.5, 0.12, 0.45), tranche = new THREE.MeshLambertMaterial({ color: "#e9e4da" }), noir = new THREE.MeshLambertMaterial({ color: "#16130f" });
  const cartes = etat.cartes.map((c, i) => {
    const g = new THREE.Group(), pale = { value: 0 };
    const recto = new THREE.Mesh(plan, new THREE.MeshBasicMaterial({ map: carteImprimee(drapeaux[i], c.pays, "Quelle est la capitale ?", true) }));
    const mv = new THREE.MeshBasicMaterial({ map: carteImprimee(photos[i], c.capitale, c.vue) });
    mv.onBeforeCompile = (s) => { // la photo perd ses couleurs puis ses contrastes ; le cadre reste
      s.uniforms.pale = pale;
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float pale;").replace("#include <map_fragment>", "#include <map_fragment>\nfloat dedans = step(.05, vMapUv.x) * step(vMapUv.x, .95) * step(.25, vMapUv.y) * step(vMapUv.y, .945);\nfloat gris = dot(diffuseColor.rgb, vec3(.3, .59, .11));\nvec3 efface = mix(mix(diffuseColor.rgb, vec3(gris), min(1., pale * 1.4)), vec3(.84, .82, .78), pale * .93);\ndiffuseColor.rgb = mix(diffuseColor.rgb, efface, dedans);");
    };
    const verso = new THREE.Mesh(plan, mv), corps = new THREE.Mesh(bloc, tranche), pied = new THREE.Mesh(socle, noir);
    recto.position.z = 0.027; verso.position.z = -0.027; verso.rotation.y = Math.PI; pied.position.y = -H / 2 - 0.02; corps.castShadow = true;
    for (const o of [recto, verso, corps]) o.userData.i = i;
    g.add(recto, verso, corps, pied); monde.add(g);
    return { g, pale, pied, corps, p: 1, tour: Math.PI, pvu: 1, ech: c.echeance, cibles: [recto, verso, corps] };
  });

  /* ---- Mouvement ---- */
  const v = { jour: 0, px: 0, py: 0, az: 0, wa: 0, wb: 0, ja: 0, entree: reduit ? 1 : 0, main: 0 }, regard = { x: 0, y: 0 };
  let cadre = { r: 1.6, haut: 1, bas: 0.16, etroit: false }, orbite = 0, main = 0, visible = true, trame = 0, avant = 0, zero = 0;
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QT = new THREE.Quaternion(), QF = new THREE.Quaternion(), AXE = new THREE.Vector3(0, 1, 0), EU = new THREE.Euler(), Cl = new THREE.Color();
  const C = Object.fromEntries(["dalle", "fin", "passe", "rose", "vif"].map((k) => [k, new THREE.Color()]));
  const route = (j, o) => { const r = Math.floor(rang(j) + 1e-6); return o.set((((j + lundi) % 7 + 7) % 7 - 3) * T, 0, -(r + 0.5 - zero) * T); };

  function dessinerJours(auj) {
    const w = v.wb, ew = reduit ? 0 : v.wa, marques = new Set(ew > 0.02 ? etat.passages.map((p) => p.jour) : []), dues = new Set(ew < 0.5 ? etat.cartes.map((c) => c.echeance) : []);
    for (let i = 0; i < NB; i++) {
      const o = jours[i], t = w && doux(borne(w * 1.7 - (borne(o.j, 0, 365) / 365) * 0.7)), dans = o.j >= 0 && o.j < 365;
      let h = 0.12, x = (o.col - 3) * T, z = -(debut + Math.floor(i / 7) + 0.5 - zero) * T, y = 0;
      const ce = Math.floor(auj + 0.02);
      Cl.copy(o.col > 4 ? C.fin : C.dalle); if (o.j < ce) Cl.lerp(C.passe, 1 - t);
      if (dues.has(o.j) && o.j > ce) { Cl.lerp(C.rose, 1 - ew); h += 0.1 * (1 - ew); }
      if (marques.has(o.j)) { Cl.lerp(C.rose, ew * (1 - t)); h += 0.16 * ew * (1 - t); }
      if (o.j === ce) { Cl.lerp(C.vif, 1 - t); h += 0.2 * (1 - t); }
      if (t) { const n = dans ? etat.charge[o.j] || 0 : 0; h += t * Math.sqrt(n) * 0.36; Cl.lerp(C.vif, t * Math.sqrt(borne(n / 60)) * 0.95); x = mel(x, murX(o), t); z = mel(z, murZ(o), t); y = Math.sin(Math.PI * t) * (3 + (i % 5)); }
      if (v.entree < 1) { const e = doux(borne(v.entree * 2.6 - Math.abs(Math.floor(i / 7) - 4) * 0.09 - o.col * 0.05)); y -= (1 - e) * 5; }
      const s = dans || !t ? 1 : Math.max(0.0001, 1 - t);
      M.compose(P.set(x, y + h / 2, z), Q.identity(), E.set(s, h, s)); dalles.setMatrixAt(i, M); dalles.setColorAt(i, Cl);
      M.compose(P.set(x, y + h + 0.012, z), Q, E.set(s, 1, s)); numeros.setMatrixAt(i, M);
    }
    dalles.instanceMatrix.needsUpdate = dalles.instanceColor.needsUpdate = numeros.instanceMatrix.needsUpdate = true;
    let k = 0; const t = doux(borne(w * 1.7 - 0.5));
    for (const o of jours) {
      if (k >= noms.length) break;
      const premierDuMur = w > 0.3 && o.j === 0; if (o.n !== 1 && !premierDuMur) continue; if (w > 0.3 && (o.j < 0 || o.j > 364)) continue;
      const p = noms[k++]; p.visible = w > 0.3 || !cadre.etroit; p.material.map = nom(o.m); p.material.opacity = w > 0.05 && w < 0.7 ? Math.abs(w - 0.35) * 2.8 : 1; p.scale.setScalar(w > 0.3 ? 1 : 0.8);
      if (w > 0.3) p.position.set(((o.m % colonnes) - (colonnes - 1) / 2) * LM - 3.5 * T + 3.6, 0.05, (Math.floor(o.m / colonnes) - (Math.ceil(13 / colonnes) - 1) / 2) * HM - 3.75 * T);
      else p.position.set(3.5 * T + 3.2, 0.02, -(Math.floor(rang(o.j) + 1e-6) + 0.5 - zero) * T);
      p.userData.t = t;
    }
    while (k < noms.length) noms[k++].visible = false;
  }

  const palir = (m) => borne(1 - m) ** 0.75;
  function poserCarte(c, l, i) {
    const p = doux(l.p), ew = v.wa, reste = (1 - v.wb * 3);
    // devant le visiteur
    A.set(0, cadre.fy, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(7).add(camera.position);
    QA.copy(camera.quaternion).multiply(QT.setFromEuler(EU.set(v.py * -0.1, v.px * 0.22 + v.main * (i === etat.active ? 1 : 0), 0)));
    // debout sur son jour
    route(l.ech, B); const memeJour = etat.cartes.findIndex((o) => o.echeance === c.echeance); B.x += (i - memeJour) * 0.25; B.z += (i - memeJour) * 0.4;
    const retard = borne((v.jour - l.ech) / 2); // en retard : la carte attend, pâlie, de part et d'autre du jour présent
    if (retard) { const n = etat.cartes.filter((o, k) => k < i && k !== etat.active && o.echeance < etat.jour).length; B.lerp(P.set((n % 2 ? 1 : -1) * (cadre.etroit ? 1.7 : 3.1 + (n > 1 ? 1.35 : 0)), 0, (n > 1 ? -3.4 : -1.2) * 1), retard); }
    const loin = borne(-B.z / 30), sd = 0.62 + loin * 0.7; B.y = 0.24 + (H / 2) * sd; QB.setFromEuler(EU.set(-0.1, 0, 0));
    l.g.position.lerpVectors(A, B, p); l.g.position.y += Math.sin(Math.PI * p) * 1.6;
    l.g.quaternion.slerpQuaternions(QA, QB, p).multiply(QT.setFromAxisAngle(AXE, l.tour + (l.envol ? p * Math.PI * 2 : 0)));
    let s = mel(cadre.fs, sd, p);
    if (!reduit && ew > 0) { // l'année : seule Berne reste, et saute de date en date
      if (i) s *= Math.max(0, 1 - ew * 1.6);
      else {
        const j = v.ja, ps = etat.passages, k = Math.max(0, ps.findLastIndex((x) => x.jour <= j)), x = ps[k], q = doux(borne((j - x.jour) / Math.min(14, x.i * 0.6)));
        route(x.jour, A); route(x.jour + x.i, B); A.lerp(B, q); const d = borne(-A.z / 34), sa = 0.95 + d * 1.9;
        A.y = 0.3 + (H / 2) * sa + Math.sin(Math.PI * q) * 2.6; suivi.x = A.x; QB.setFromEuler(EU.set(-0.12, Math.PI + q * Math.PI * 2, 0));
        l.g.position.lerp(A, ew); l.g.quaternion.slerp(QB, ew); s = mel(s, sa, ew) * Math.max(0, reste);
        l.pale.value = mel(l.pale.value, palir(souvenir(j - x.jour, x.i)), ew);
      }
    }
    l.g.visible = s > 0.01; l.g.scale.setScalar(Math.max(0.01, s)); l.pied.visible = l.p > 0.95 || (i === 0 && ew > 0.9);
  }

  const suivi = { x: 0 }, POS = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], VUE = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], but = new THREE.Vector3();
  function placerCamera() {
    const e = cadre.etroit;
    POS[0].set(0, e ? 5.2 : 4.3, e ? 12 : 9.8); VUE[0].set(0, e ? 2.2 : 2.3, -5);
    POS[1].set(e ? suivi.x * 0.55 : -2.6, e ? 7 : 5.6, e ? 13 : 9.6); VUE[1].set(e ? suivi.x : 0, e ? 1 : 1.3, -7);
    const large = colonnes * LM + 1, hautMur = Math.ceil(13 / colonnes) * HM + 1, tan = Math.tan((FOCALE * Math.PI) / 360), d = Math.max(hautMur / 2 / tan / cadre.libre, large / 2 / tan / cadre.r) * 1.02;
    POS[2].set(0, d * 0.9, d * 0.42 + 3); VUE[2].set(0, 0, 0.5);
    const a = v.wa, b = doux(borne(v.wb * 1.15));
    camera.position.lerpVectors(POS[0], POS[1], a).lerp(POS[2], b); but.lerpVectors(VUE[0], VUE[1], a).lerp(VUE[2], b);
    const az = (v.az + v.px * 0.05) * (1 - b * 0.6); camera.position.sub(but).applyAxisAngle(AXE, az).add(but); camera.position.y -= v.py * 0.25;
    camera.lookAt(but); camera.updateMatrixWorld();
    brume.near = mel(16, 200, b); brume.far = mel(e ? 34 : 40, 420, b);
  }

  function dessiner(t) {
    trame = 0; const dt = Math.min(0.05, (t - avant) / 1000 || 0.016); avant = t;
    const k = reduit ? 1 : 1 - Math.exp(-dt * 6); let bouge = false;
    const vers = (o, cle, b, seuil = 0.0006, f = k) => { const e = b - o[cle]; if (Math.abs(e) < seuil) o[cle] = b; else { o[cle] += e * f; bouge = true; } };
    const file = (o, cle, b, duree) => { if (o[cle] === b) return; const s = reduit ? 1 : dt / duree; o[cle] = o[cle] < b ? Math.min(b, o[cle] + s) : Math.max(b, o[cle] - s); bouge = true; };
    file(v, "entree", 1, 1.5); vers(v, "jour", etat.jour, 0.004); vers(v, "px", regard.x); vers(v, "py", regard.y); vers(v, "az", orbite); vers(v, "main", main, 0.002, reduit ? 1 : 1 - Math.exp(-dt * 14));
    vers(v, "wa", etat.wa, 0.0004, k * 1.4 > 1 ? 1 : k * 1.4); vers(v, "wb", etat.wb, 0.0004); vers(v, "ja", etat.jourAnnee, 0.01, Math.min(1, k * 1.4));
    const auj = mel(v.jour, v.ja, v.wa); zero = rang(auj) - 0.85; // le jour présent reste sous la caméra
    const sem = v.wa > 0.5 ? -4 : Math.floor(rang(v.jour)) - 4; if (sem !== debut) dater(sem);
    placerCamera(); dessinerJours(auj);
    cartes.forEach((l, i) => {
      const c = etat.cartes[i], active = i === etat.active, e = c.journal.at(-1);
      if (active && l.p === 1) l.envol = false;
      if (!active || reduit || v.entree > 0.55 && cartes.every((o) => o === l || !o.envol || o.p > 0.6)) file(l, "p", active ? 0 : 1, active ? 0.8 : 1.3); else bouge = true;
      vers(l, "ech", c.echeance, 0.01); if (l.p < 0.5 && !active) l.ech = c.echeance;
      vers(l, "tour", active && !etat.retournee ? 0 : Math.PI, 0.002, reduit ? 1 : 1 - Math.exp(-dt * 8));
      vers(l.pale, "value", palir(souvenir(Math.max(0, v.jour - e.jour), e.intervalle)), 0.002, reduit ? 1 : 1 - Math.exp(-dt * 3.5));
      const garde = l.pale.value; poserCarte(c, l, i); if (v.wa === 0) l.pale.value = garde;
    });
    rendu.render(monde, camera); if (bouge) demander();
  }
  const demander = () => { if (!trame && visible && !document.hidden) trame = requestAnimationFrame(dessiner); };

  function cadrer() {
    const { clientWidth: l, clientHeight: h } = hote; if (!l || !h) return;
    const b = reduit ? 0 : barres.offsetHeight, bas = Math.min(0.5, b / h), etroit = l / h < 0.95;
    colonnes = etroit ? 3 : l / h > 1.25 ? 5 : 4;
    cadre = { r: l / h, etroit, libre: 1 - bas - 0.04, fs: etroit ? Math.min(1.18, (l / h) * 2.05) : 1.18 };
    camera.aspect = l / h; camera.setViewOffset(l, h, 0, (bas / 2) * h * 0.9, l, h);
    // la carte tient entre le titre et la barre
    const titre = hote.parentElement.querySelector(".affiche").getBoundingClientRect(), hautLibre = (titre.bottom - hote.getBoundingClientRect().top) / h, place = 1 - bas - hautLibre;
    const taille = (H * cadre.fs) / (2 * 7 * Math.tan((FOCALE * Math.PI) / 360)); if (taille > place * (etroit ? 0.84 : 0.93)) cadre.fs *= (place * (etroit ? 0.84 : 0.93)) / taille;
    cadre.fy = 1 - 2 * (hautLibre + place * 0.5); rendu.setSize(l, h, false); demander();
  }

  /* ---- Gestes : la carte se retourne à la main, le reste du décor tourne, un jour touché devient aujourd'hui ---- */
  const rayon = new THREE.Raycaster(), pt = new THREE.Vector2(), cibles = cartes.flatMap((l) => l.cibles); let prise = null;
  const libre = () => reduit || etat.wa < 0.35;
  function viser(e) {
    const r = hote.getBoundingClientRect(); pt.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rayon.setFromCamera(pt, camera);
    if (!libre()) return {};
    const c = rayon.intersectObjects(cibles)[0]; if (c) return { carte: c.object.userData.i };
    dalles.computeBoundingSphere(); const d = rayon.intersectObject(dalles)[0]; return d ? { jour: jours[d.instanceId].j } : {};
  }
  el.addEventListener("pointerdown", (e) => { if (e.button) return; const q = viser(e); prise = { x: e.clientX, az: orbite, tire: false, q, surActive: q.carte !== undefined && q.carte === etat.active && !etat.retournee }; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (prise) {
      const dx = e.clientX - prise.x; if (!prise.tire && Math.abs(dx) > 6) { prise.tire = true; el.classList.add("tire"); }
      if (prise.tire) { if (prise.surActive) main = borne((dx / Math.min(420, hote.clientWidth * 0.7)) * Math.PI, -Math.PI, Math.PI); else orbite = borne(prise.az - dx / hote.clientWidth * 1.6, -0.75, 0.75); demander(); }
      return;
    }
    if (e.pointerType === "touch") return;
    const q = viser(e); el.style.cursor = q.carte !== undefined || q.jour > etat.base ? "pointer" : "";
    if (!reduit) { regard.x = pt.x; regard.y = pt.y; demander(); }
  });
  const lacher = (e) => {
    const p = prise; prise = null; el.classList.remove("tire"); if (!p) return;
    if (p.tire) {
      if (p.surActive && Math.abs(main) > Math.PI * 0.32) { const l = cartes[etat.active]; l.tour = Math.abs(v.main); v.main = 0; surRetour(); }
      main = 0; return demander();
    }
    if (e.type === "pointercancel") return;
    if (p.q.carte === etat.active && etat.active >= 0) surRetour(); else if (p.q.carte !== undefined) surCarte(p.q.carte); else if (p.q.jour >= etat.base) surJour(p.q.jour);
  };
  el.addEventListener("pointerup", lacher); el.addEventListener("pointercancel", lacher);
  el.addEventListener("pointerleave", () => { regard.x = regard.y = 0; demander(); });

  const scene = {
    maj: demander, cadrer,
    envoyer(i) { cartes[i].envol = true; cartes[i].ech = etat.cartes[i].echeance; demander(); },
    reprendre() { orbite = 0; for (const l of cartes) l.envol = false; if (!reduit) v.entree = 0; demander(); },
    theme(s) {
      tons = TONS[s ? "sombre" : "clair"]; for (const k in C) C[k].set(tons[k]);
      brume.color.set(tons.fond); ciel.intensity = tons.ciel; soleil.intensity = tons.soleil;
      for (const t of nomTex.values()) t.dispose(); nomTex.clear(); graver(); demander();
    },
  };
  scene.theme(sombre); hote.append(el); cadrer();
  new ResizeObserver(cadrer).observe(hote); new ResizeObserver(cadrer).observe(barres);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; demander(); }).observe(hote);
  document.addEventListener("visibilitychange", demander);
  return scene;
}
