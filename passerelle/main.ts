import { avecPartage, copieBrute, fichier, lireProgression, NOUVELLE, type Progression } from './progression';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const nombre = (n: number, mot: string) => `${n.toLocaleString('fr-FR')} ${mot}${n > 1 ? 's' : ''}`;
const montrer = (id: string, visible: boolean) => { $(id).hidden = !visible; };

function lire(): Progression {
    try {
        return lireProgression(localStorage);
    } catch {
        return { ...lireProgression({ getItem: () => null }), etat: 'illisible' }; // stockage refusé par le navigateur
    }
}

function telecharger(contenu: string, nom: string) {
    const url = URL.createObjectURL(new Blob([contenu], { type: 'application/json' }));
    const lien = document.createElement('a');
    lien.href = url;
    lien.download = nom;
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    $('fait').textContent = `Fichier « ${nom} » préparé. Vérifiez qu'il est bien dans vos téléchargements avant de continuer.`;
}

const jour = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-JJ, à l'heure locale
const nomFichier = () => `energenie-${jour()}.json`;

function afficher() {
    const p = lire();
    const titre = {
        vide: 'Aucune progression dans ce navigateur',
        presente: `${nombre(p.decks.length, 'paquet')} et ${nombre(p.cartes, 'carte')} dans ce navigateur`,
        illisible: "Votre progression est là, mais cette page n'arrive pas à la lire",
    }[p.etat];
    const texte = {
        vide: "Vous révisiez sur un autre appareil ou un autre navigateur ? Ouvrez cette page là-bas : chaque navigateur garde ses propres cartes. Sinon, commencez directement dans la nouvelle application.",
        presente: [
            p.revisees ? `${nombre(p.revisees, 'carte')} déjà ${p.revisees > 1 ? 'révisées' : 'révisée'}.` : 'Aucune carte encore révisée.',
            p.stats.totalReviews ? `${nombre(p.stats.totalReviews, 'réponse')} en tout.` : '',
            p.ecartes ? `${nombre(p.ecartes, 'élément')} vide${p.ecartes > 1 ? 's' : ''} ou abîmé${p.ecartes > 1 ? 's' : ''} ne ${p.ecartes > 1 ? 'seront' : 'sera'} pas dans le fichier : prenez aussi la copie brute.` : '',
            p.statsIllisibles ? "Vos statistiques et votre série sont abîmées et ne seront pas dans le fichier : prenez aussi la copie brute." : '',
        ].filter(Boolean).join(' '),
        illisible: "Rien n'a été effacé. Téléchargez une copie brute et gardez-la : elle pourra peut-être être réparée. Faites-le avant d'ouvrir l'ancienne application, qui pourrait écrire par-dessus.",
    }[p.etat];
    $('titre-etat').textContent = titre;
    $('texte-etat').textContent = texte;
    montrer('emporter', p.etat === 'presente');
    montrer('brute', p.etat === 'illisible' || p.ecartes > 0 || p.statsIllisibles);
    montrer('etapes', p.etat === 'presente');
    montrer('envoyer', p.etat === 'presente' && partageable());
    $('ouvrir').className = p.etat === 'presente' ? 'bouton second' : 'bouton';
    return p;
}

const enFichier = () => new File([fichier(lire())], nomFichier(), { type: 'application/json' });
/** Sur iPhone, une application installée télécharge mal : la feuille de partage sait enregistrer le fichier. */
function partageable() {
    try {
        return !!navigator.canShare?.({ files: [new File(['{}'], 'essai.json', { type: 'application/json' })] });
    } catch {
        return false;
    }
}

const shareId = new URLSearchParams(location.search).get('shareId');
montrer('partage', !!shareId);
for (const lien of document.querySelectorAll<HTMLAnchorElement>('[data-nouvelle]')) lien.href = avecPartage(NOUVELLE, shareId);

$('emporter').addEventListener('click', () => telecharger(fichier(lire()), nomFichier()));
$('envoyer').addEventListener('click', () => void navigator.share({ files: [enFichier()] }).catch(() => undefined));
$('brute').addEventListener('click', () => {
    try {
        telecharger(copieBrute(localStorage), `energenie6p-copie-brute-${jour()}.json`);
    } catch {
        $('fait').textContent = "Ce navigateur refuse l'accès à ses données. Autorisez les données de ce site dans ses réglages, puis rechargez la page.";
    }
});

const depart = afficher();
addEventListener('pageshow', (e) => { if (e.persisted) afficher(); });
addEventListener('storage', () => afficher());

/** Attend que le service worker soit en place. */
const actif = (r: ServiceWorkerRegistration) => new Promise<void>((ok) => {
    const sw = r.installing || r.waiting || r.active;
    if (!sw || sw.state === 'activated') return ok();
    sw.addEventListener('statechange', () => { if (sw.state === 'activated') ok(); });
});

/**
 * L'ancien cache sert l'ancienne application hors ligne. Il n'est retiré qu'une fois celle-ci
 * installée à sa nouvelle adresse, ou s'il n'y a rien à réviser ici.
 */
async function installer() {
    const racine = await navigator.serviceWorker.register('sw.js');
    await actif(racine);
    if (depart.etat === 'illisible') return;
    if (depart.etat === 'presente') await actif(await navigator.serviceWorker.register('application/sw.js', { scope: 'application/' }));
    await caches.delete(`workbox-precache-v2-${racine.scope}`);
}
if ('serviceWorker' in navigator) addEventListener('load', () => void installer().catch(() => undefined));
