/** Pour les tests : à partir de Node 25, le localStorage vide de Node masque celui de jsdom. */
const page = (globalThis as any).jsdom?.window;
for (const name of ['localStorage', 'sessionStorage'] as const) {
    if (page) Object.defineProperty(globalThis, name, { value: page[name], configurable: true, writable: true });
}
export { };
