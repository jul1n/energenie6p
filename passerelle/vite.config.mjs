import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ici = (chemin) => fileURLToPath(new URL(chemin, import.meta.url));

/** Une seule page, script compris : rien d'autre à charger, et jamais deux versions mélangées. */
const passerelle = {
    name: 'passerelle',
    enforce: 'post',
    transformIndexHtml: (html) => html.replace('<!-- decouvrir -->', existsSync(ici('public/decouvrir/index.html'))
        ? '<p><a href="decouvrir/">Découvrir la nouvelle application en images</a></p>' : ''),
    generateBundle(_, sortie) {
        const page = sortie['index.html'];
        for (const [nom, f] of Object.entries(sortie)) {
            if (f.type !== 'chunk') continue;
            const avant = page.source;
            page.source = avant.replace(new RegExp(`<script[^>]*${nom}"></script>`), () => `<script type="module">${f.code.replaceAll('</script', '<\\/script')}</script>`);
            if (page.source === avant) this.error(`Script ${nom} non intégré à la page`);
            delete sortie[nom];
        }
        for (const nom of ['pwa-192x192.png', 'pwa-512x512.png'])
            this.emitFile({ type: 'asset', fileName: nom, source: readFileSync(ici(`../public/${nom}`)) });
    },
};

export default defineConfig({
    root: ici('.'),
    base: './',
    css: { postcss: { plugins: [] } },
    build: { outDir: ici('../dist'), emptyOutDir: true, modulePreload: false },
    plugins: [passerelle],
});
