import { test } from "node:test";
import assert from "node:assert/strict";
import { planReflow } from "./reflowLines.ts";

const plan = (text) => planReflow(text.split("\n"));

test("l'exemple du ticket : une phrase continue et un mot coupé", () => {
    assert.deepEqual(
        plan(`Derrière le guichet à l’accueil du majestueux
bâtiment de l’Opéra, un jeune homme aux
cheveux fauves et au regard tombant compte précaution-
neusement des morceaux de papier. Il porte un costume en
tartan rouge et vert et s’arrête souvent dans son entreprise
pour bayer aux corneilles. À chaque client potentiel, il
réserve un sourire las mais des paroles passionnées lorsqu’il
s’agit de promouvoir l’un des spectacles.`),
        ["space", "space", "cut", "space", "space", "space", "space"]
    );
});

test("une ligne vide sépare deux paragraphes", () => {
    assert.deepEqual(
        plan("Le vieux gardien ferme la grille\net range ses clés.\n\nLa rue est vide à cette heure\net la pluie tombe."),
        ["space", "paragraph", "space"]
    );
});

test("des lignes toutes séparées par une ligne vide sont recollées", () => {
    assert.deepEqual(
        plan("Le vieux gardien ferme la grille\n\net range ses clés dans la poche\n\nde son manteau."),
        ["space", "space"]
    );
});

test("une ligne courte suivie d'une majuscule finit un paragraphe ou un intertitre", () => {
    assert.deepEqual(
        plan("L’accueil\nLe vieux gardien ferme la grille\net range ses clés.\nLa rue est vide à cette heure et\nla pluie tombe."),
        ["paragraph", "space", "paragraph", "space"]
    );
});

test("une longue ligne suivie d'une majuscule ne finit pas le paragraphe", () => {
    assert.deepEqual(
        plan("Le vieux gardien de l’Opéra appelle\nMarcel et lui tend les clés de la\nloge puis repart."),
        ["space", "space"]
    );
});

test("les puces et tirets de dialogue commencent un paragraphe", () => {
    assert.deepEqual(
        plan("Le gardien possède plusieurs objets\nrangés dans sa loge :\n• une lanterne à huile cabossée qui\nfonctionne encore\n– un trousseau de clés"),
        ["space", "paragraph", "space", "paragraph"]
    );
});

const joint = (left, right) => plan(`${left}\n${right}`)?.[0];

test("les mots composés gardent leur trait d'union", () => {
    assert.equal(joint("Le vieux gardien ne viendra peut-", "être pas ce soir."), "glue");
    assert.equal(joint("Le vieux gardien ouvre la porte lui-", "même."), "glue");
    assert.equal(joint("Le vieux gardien de l’Opéra a-", "t-il fermé la grille ?"), "glue");
    assert.equal(joint("Le vieux gardien vient de Saint-", "Denis."), "glue");
});

test("un mot qui commence comme un pronom reste un mot coupé", () => {
    assert.equal(joint("Le vieux gardien marche dans la tor-", "tueuse ruelle."), "cut");
    assert.equal(joint("Le vieux gardien admire les bro-", "celles du décor."), "cut");
});

test("la césure invisible est retirée", () => {
    assert.equal(joint("Le vieux gardien compte précaution\u00ad", "neusement."), "cut");
});

test("ne touche pas au texte qui n'a pas la forme d'un PDF", () => {
    const untouched = {
        poème: "Je fais souvent ce rêve étrange et pénétrant\nD’une femme inconnue, et que j’aime, et qui m’aime\nEt qui n’est, chaque fois, ni tout à fait la même",
        phrases: "Le gardien ferme la grille.\nLa rue est vide à cette heure.\nLa pluie tombe.",
        "deux lignes": "Le vieux gardien ferme la grille\net range ses clés.",
        "liste courte": "une épée\nun bouclier\nune corde",
        adresses: "https://example.com/une-page-assez-longue\nhttps://example.com/une-autre-page\nhttps://example.com/fin",
        "lignes longues": `${"mot ".repeat(35)}\n${"mot ".repeat(35)}\n${"mot ".repeat(35)}`,
        vide: "",
    };
    for (const [name, text] of Object.entries(untouched)) assert.equal(plan(text), null, name);
});
