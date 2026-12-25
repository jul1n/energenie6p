// Remplace l'ancien service worker de /energenie6p/ : les téléphones reçoivent la page passerelle.
// Il ne touche ni au stockage, ni aux caches des autres sites de jul1n.github.io.
// /application/ a le sien. /decouvrir/ n'est pas intercepté.
const CACHE = 'energenie6p-passerelle-v1';
const RACINE = self.registration.scope;
const ANCIEN = `workbox-precache-v2-${RACINE}`;

self.addEventListener('install', (e) => {
    self.skipWaiting();
    e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(RACINE, { cache: 'reload' }))));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys()
        .then((noms) => Promise.all(noms.filter((n) => n.startsWith('energenie6p-passerelle-') && n !== CACHE).map((n) => caches.delete(n))))
        .then(() => self.clients.claim()));
});

/** L'ancienne application reste lisible dans son cache tant que la passerelle ne l'a pas retiré. */
const ancien = (url) => caches.match(url, { cacheName: ANCIEN, ignoreSearch: true });

async function passerelle(requete) {
    try {
        const reponse = await fetch(requete);
        if (reponse.ok) await (await caches.open(CACHE)).put(RACINE, reponse.clone());
        return reponse;
    } catch (erreur) {
        const copie = await caches.match(RACINE, { cacheName: CACHE });
        if (copie) return copie;
        throw erreur;
    }
}

self.addEventListener('fetch', (e) => {
    const { request } = e;
    if (request.method !== 'GET' || !request.url.startsWith(RACINE)) return;
    const chemin = request.url.slice(RACINE.length).split(/[?#]/)[0];
    if (request.mode === 'navigate') {
        if (chemin === '' || chemin === 'index.html') e.respondWith(passerelle(request));
        else if (chemin === 'application/') e.respondWith(fetch(request).catch(async (erreur) => {
            const copie = await ancien(`${RACINE}index.html`);
            if (copie) return copie;
            throw erreur;
        }));
    } else if (chemin.startsWith('assets/') || chemin === 'sql-wasm.wasm') {
        // Une fenêtre de l'ancienne application restée ouverte garde ses fichiers.
        e.respondWith(ancien(request.url).then((copie) => copie || fetch(request)));
    }
});
