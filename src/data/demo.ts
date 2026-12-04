import { Deck, Card } from '../store/useDeckStore';
export const DEMO_DECKS: Deck[] = [
{
        id: 'deck-michoko',
        title: 'Michoko Quiz',
        description: 'Tout savoir sur le bonbon légendaire',
        cardCount: 10,
        mastery: 0,
        tags: ['Culture', 'Gourmandise'],
    }
];

// Michoko Cards
const generateMichokoCards = (): Card[] => {
    return [
        { q: "En quelle année le Michoko a-t-il été créé ?", a: "Il a été créé en 1936. C'est un bonbon historique qui approche bientôt de son centenaire." },
        { q: "Quelle est la marque historique qui commercialise le Michoko ?", a: "C'est la marque La Pie Qui Chante. C'est l'une des plus vieilles marques de confiserie française (fondée en 1921)." },
        { q: "Quelle est la composition classique d'un Michoko ?", a: "C'est un bonbon composé d'un cœur au caramel tendre enrobé d'une couche de chocolat noir." },
        { q: "D'où vient le nom \"Michoko\" ?", a: "Le nom est une contraction ludique pour signifier qu'il est \"Mi-chocolat\" (et implicitement mi-caramel)." },
        { q: "Il existe une autre version permanente du Michoko classique (emballage vert). Laquelle ?", a: "Il existe le Michoko au Lait (emballage bleu), où l'enrobage est fait de chocolat au lait au lieu du chocolat noir." },
        { q: "À quel groupe appartient aujourd'hui la marque (depuis 2017) ?", a: "Après avoir appartenu à des géants américains (Kraft Foods, Mondelez), la marque a été rachetée par Carambar & Co, un groupe français créé par le fonds d'investissement Eurazeo. Le Michoko est donc redevenu \"français\"." },
        { q: "Où sont fabriqués les Michoko aujourd'hui ?", a: "Ils sont fabriqués en France, plus précisément dans l'usine de Strasbourg (qui appartient au groupe Carambar & Co)." },
        { q: "Quelle est la texture caractéristique qui fait la réputation (et parfois la critique) du Michoko ?", a: "Il est connu pour être très collant. Le caramel à l'intérieur a tendance à coller aux dents, ce qui fait partie de l'expérience de dégustation." },
        { q: "Combien de calories contient environ un seul bonbon Michoko ?", a: "Un bonbon représente environ 45 à 50 calories (kcal). C'est une confiserie riche en sucre et en gras." },
        { q: "Quel était le slogan célèbre des publicités Michoko dans les années 80/90 ?", a: "\"Michoko, c'est bon mais c'est pas pour les petits\" (ou des variantes jouant sur le fait que c'est un bonbon au chocolat noir, souvent préféré par les adultes)." }
    ].map((s, i) => ({
        id: `mi-${i}`,
        question: s.q,
        answer: s.a,
        tag: 'Michoko',
        interval: 0,
        repetition: 0,
        easeFactor: 2.5
    }));
};

export const DEMO_CARDS: Card[] = [
    ...generateMichokoCards()
];
