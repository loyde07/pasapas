// Tests de la sauvegarde facultative (les trois routes : envoyer, restaurer, effacer).
//
// Comment lire ce fichier :
//  - Chaque « test(...) » est une petite histoire : on fait quelque chose, puis on vérifie le résultat avec « assert ».
//  - Si un assert n'est pas vrai, le test échoue et la CI devient rouge : on est prévenu avant que l'erreur arrive chez les utilisateurs.
//  - La base vit en mémoire (":memory:") : rien n'est écrit sur le disque, et chaque test repart d'une base vide.
//  - Codes de réponse utilisés : 200 = ok, 201 = créé, 204 = effacé (rien à renvoyer), 400 = demande fausse,
//    401 = secret ou identifiant incorrect, 404 = adresse inconnue, 413 = demande trop grande, 429 = trop de demandes.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { AddressInfo } from "node:net";
import { creerApp, type OptionsApp } from "../src/app.js";
import { ouvrirBase, type Base } from "../src/base.js";

// --- Les données de test ---------------------------------------------------------------

const ID = "a1".repeat(16); // un identifiant de 32 caractères (comme en inventera le téléphone)
const SECRET = "b2".repeat(32); // un secret de 64 caractères
const AUTRE_SECRET = "c3".repeat(32); // un autre secret, pour jouer « quelqu'un d'autre »

const LIEU = { nom: "Maison", adresse: "Rue de la Loi 1, Bruxelles", latitude: 50.8466, longitude: 4.3528, icone: "maison" };
const CONTACT = { nom: "Maman", telephone: "+32 470 12 34 56", icone: "femme" };
const DONNEES = { lieux: [LIEU], contacts: [CONTACT] };

type Reponse = { statut: number; corps: any };

// --- Les outils de test ----------------------------------------------------------------

// Démarre un vrai serveur (sur un port libre) avec une base vide en mémoire.
// Il renvoie de petits raccourcis : envoyer, restaurer, effacer, et la base elle-même pour aller voir dedans.
async function demarrer(options: OptionsApp = {}) {
  const base: Base | undefined = "base" in options ? options.base : ouvrirBase(":memory:");
  const app = creerApp({ journal: false, ...options, base });
  const serveur = app.listen(0, "127.0.0.1");
  await new Promise((r) => serveur.once("listening", r));
  const port = (serveur.address() as AddressInfo).port;

  // Fait une vraie demande HTTP, comme le téléphone le fera
  async function appeler(
    methode: string,
    identifiant: string,
    opt: { secret?: string; corps?: unknown; brut?: string } = {}
  ): Promise<Reponse> {
    const entetes: Record<string, string> = {};
    if (opt.secret) entetes["x-secret"] = opt.secret; // le secret voyage dans un en-tête, pas dans l'adresse
    let body: string | undefined;
    if (opt.brut !== undefined) body = opt.brut;
    else if (opt.corps !== undefined) body = JSON.stringify(opt.corps);
    if (body !== undefined) entetes["content-type"] = "application/json";
    const r = await fetch("http://127.0.0.1:" + port + "/v1/sauvegardes/" + identifiant, { method: methode, headers: entetes, body });
    const texte = await r.text();
    return { statut: r.status, corps: texte ? JSON.parse(texte) : undefined };
  }

  return {
    base,
    appeler,
    envoyer: (corps: unknown, secret = SECRET, id = ID) => appeler("PUT", id, { secret, corps }),
    restaurer: (secret = SECRET, id = ID) => appeler("GET", id, { secret }),
    effacer: (secret = SECRET, id = ID) => appeler("DELETE", id, { secret }),
    fermer: () => new Promise<void>((r) => serveur.close(() => r())),
  };
}

// Compte les lignes de chaque table : sert à vérifier ce qui est vraiment rangé (ou effacé) dans la base.
function compter(base: Base) {
  // { ...ligne } : SQLite rend un objet spécial, on le recopie en objet normal pour pouvoir le comparer
  const ligne = base
    .prepare(
      "SELECT (SELECT COUNT(*) FROM sauvegardes) AS sauvegardes, (SELECT COUNT(*) FROM lieux_sauvegardes) AS lieux, (SELECT COUNT(*) FROM contacts_sauvegardes) AS contacts"
    )
    .get() as { sauvegardes: number; lieux: number; contacts: number };
  return { ...ligne };
}

// --- Les tests -------------------------------------------------------------------------

// Le cas normal : la personne sauvegarde, puis retrouve tout sur un nouveau téléphone.
test("sauvegarde : envoyer puis restaurer rend les mêmes lieux et contacts", async () => {
  const s = await demarrer();
  const a = await s.envoyer(DONNEES);
  assert.equal(a.statut, 201); // 201 = la sauvegarde vient d'être créée
  const r = await s.restaurer();
  assert.equal(r.statut, 200);
  assert.deepEqual(r.corps, DONNEES); // exactement ce qui a été envoyé
  await s.fermer();
});

// La personne sauvegarde plusieurs fois (chaque fois qu'elle ajoute un lieu). La dernière version doit gagner,
// sans garder de restes de l'ancienne ni créer de doublons.
test("sauvegarde : envoyer une 2e fois remplace l'ancienne (rien n'est doublé)", async () => {
  const s = await demarrer();
  await s.envoyer(DONNEES);
  const a = await s.envoyer({ lieux: [], contacts: [{ nom: "Papa", telephone: "0471 00 00 00" }] });
  assert.equal(a.statut, 200); // 200 = remplacée (et non créée une 2e fois)
  const r = await s.restaurer();
  // « Maison » et « Maman » ont disparu ; Papa a reçu l'icône par défaut « coeur »
  assert.deepEqual(r.corps, { lieux: [], contacts: [{ nom: "Papa", telephone: "0471 00 00 00", icone: "coeur" }] });
  // Dans la base : 1 seule sauvegarde, 0 lieu, 1 contact
  assert.deepEqual(compter(s.base!), { sauvegardes: 1, lieux: 0, contacts: 1 });
  await s.fermer();
});

// Le test de sécurité principal : quelqu'un qui connaît l'identifiant mais pas le secret ne peut rien faire :
// ni lire, ni remplacer, ni effacer.
test("sauvegarde : un mauvais secret est refusé (401) et ne change rien", async () => {
  const s = await demarrer();
  await s.envoyer(DONNEES);
  assert.equal((await s.restaurer(AUTRE_SECRET)).statut, 401);
  assert.equal((await s.envoyer({ lieux: [], contacts: [] }, AUTRE_SECRET)).statut, 401);
  assert.equal((await s.effacer(AUTRE_SECRET)).statut, 401);
  // Après ces trois tentatives, la sauvegarde est intacte
  assert.deepEqual(compter(s.base!), { sauvegardes: 1, lieux: 1, contacts: 1 });
  await s.fermer();
});

// Un curieux qui essaie des identifiants au hasard ne doit pas pouvoir savoir lesquels existent :
// « identifiant inconnu » et « mauvais secret » donnent donc exactement la même réponse.
test("sauvegarde : identifiant inconnu et mauvais secret donnent le même message", async () => {
  const s = await demarrer();
  await s.envoyer(DONNEES);
  const inconnu = await s.restaurer(SECRET, "d4".repeat(16)); // cet identifiant n'existe pas
  const faux = await s.restaurer(AUTRE_SECRET); // cet identifiant existe, mais le secret est faux
  assert.equal(inconnu.statut, 401);
  assert.deepEqual(inconnu, faux); // pareil : statut et message
  await s.fermer();
});

// Le serveur ne fait pas confiance à ce qu'il reçoit : un secret absent ou mal écrit est refusé tout de suite.
test("sauvegarde : secret absent ou identifiant mal écrit = 400", async () => {
  const s = await demarrer();
  assert.equal((await s.appeler("GET", ID)).statut, 400); // pas de secret du tout
  assert.equal((await s.restaurer("trop-court")).statut, 400); // secret trop court
  assert.equal((await s.restaurer(SECRET, "zzz")).statut, 400); // identifiant trop court
  assert.equal((await s.restaurer(SECRET.toUpperCase())).statut, 400); // majuscules : pas le bon format
  await s.fermer();
});

// Le droit à l'effacement (RGPD) : la personne peut tout supprimer, et il ne reste aucune trace.
test("sauvegarde : effacer supprime tout (sauvegarde, lieux, contacts)", async () => {
  const s = await demarrer();
  await s.envoyer(DONNEES);
  assert.equal((await s.effacer()).statut, 204); // 204 = c'est fait
  // Les trois tables sont vides (les lieux et contacts partent avec la sauvegarde, grâce à ON DELETE CASCADE)
  assert.deepEqual(compter(s.base!), { sauvegardes: 0, lieux: 0, contacts: 0 });
  // Et la sauvegarde n'est plus récupérable
  assert.equal((await s.restaurer()).statut, 401);
  await s.fermer();
});

// Plusieurs personnes utilisent le même serveur : leurs données ne doivent jamais se mélanger.
test("sauvegarde : deux personnes ne se mélangent pas", async () => {
  const s = await demarrer();
  const id2 = "e5".repeat(16);
  await s.envoyer(DONNEES);
  await s.envoyer({ lieux: [{ ...LIEU, nom: "Travail" }], contacts: [] }, AUTRE_SECRET, id2);
  assert.equal((await s.restaurer()).corps.lieux[0].nom, "Maison"); // la personne 1 retrouve son lieu
  assert.equal((await s.restaurer(AUTRE_SECRET, id2)).corps.lieux[0].nom, "Travail"); // la personne 2 retrouve le sien
  // Le secret de la personne 1 n'ouvre pas la sauvegarde de la personne 2
  assert.equal((await s.restaurer(SECRET, id2)).statut, 401);
  await s.fermer();
});

// Si la base fuit un jour, elle ne doit pas contenir de quoi se faire passer pour quelqu'un.
// On vérifie dans la base elle-même : le secret n'y est pas, seulement son empreinte (SHA-256).
test("sauvegarde : le secret n'est jamais rangé, seulement son empreinte", async () => {
  const s = await demarrer();
  await s.envoyer(DONNEES);
  const ligne = s.base!.prepare("SELECT empreinte FROM sauvegardes WHERE id = ?").get(ID) as { empreinte: string };
  assert.notEqual(ligne.empreinte, SECRET); // ce n'est pas le secret
  assert.equal(ligne.empreinte, createHash("sha256").update(SECRET).digest("hex")); // c'est son empreinte
  await s.fermer();
});

// Les limites protègent le disque du serveur et la qualité des données.
// Pour chaque demande fausse : réponse 400, et à la fin la base est restée vide (rien n'a été écrit).
test("sauvegarde : les données fausses sont refusées (400) et rien n'est écrit", async () => {
  const s = await demarrer();
  const refus = [
    { lieux: [], contacts: [CONTACT, CONTACT, CONTACT, CONTACT] }, // 4 contacts (maximum : 3)
    { lieux: Array(51).fill(LIEU), contacts: [] }, // 51 lieux (maximum : 50)
    { lieux: [{ ...LIEU, latitude: 10 }], contacts: [] }, // position hors de la Belgique
    { lieux: [{ ...LIEU, latitude: "50.8" }], contacts: [] }, // nombre écrit en texte
    { lieux: [{ ...LIEU, nom: "   " }], contacts: [] }, // nom vide
    { lieux: [], contacts: [{ ...CONTACT, telephone: "<script>" }] }, // téléphone bizarre
    { lieux: "pas une liste", contacts: [] }, // mauvaise forme
  ];
  for (const corps of refus) assert.equal((await s.envoyer(corps)).statut, 400);
  assert.deepEqual(compter(s.base!), { sauvegardes: 0, lieux: 0, contacts: 0 });
  await s.fermer();
});

// Quelqu'un pourrait envoyer un énorme paquet pour saturer le serveur, ou du texte qui n'est pas du JSON.
// Dans les deux cas : une réponse claire, pas une panne (pas de 500).
test("sauvegarde : une demande trop grande donne 413, un texte qui n'est pas du JSON donne 400", async () => {
  const s = await demarrer();
  const gros = await s.envoyer({ lieux: [], contacts: [], rempli: "x".repeat(60 * 1024) }); // plus que la limite de 50 ko
  assert.equal(gros.statut, 413);
  const pasJson = await s.appeler("PUT", ID, { secret: SECRET, brut: "{ceci n'est pas du json" });
  assert.equal(pasJson.statut, 400);
  await s.fermer();
});

// Preuve pour le RGPD : on branche le journal du serveur, on fait des demandes, puis on relit tout ce qu'il a écrit.
// Il doit noter que les demandes ont eu lieu, mais jamais le secret ni les noms ou adresses.
test("sauvegarde : le journal n'écrit jamais le secret ni les données", async () => {
  const lignes: string[] = [];
  const ancien = console.log;
  console.log = (...a: unknown[]) => void lignes.push(a.join(" ")); // on recopie ce que le serveur écrit
  try {
    const s = await demarrer({ journal: true });
    await s.envoyer(DONNEES);
    await s.restaurer();
    await new Promise((r) => setTimeout(r, 50)); // le journal écrit quand la réponse est terminée : on attend un instant
    await s.fermer();
  } finally {
    console.log = ancien; // on remet la console normale, même si le test échoue
  }
  assert.ok(lignes.some((l) => l.includes("/v1/sauvegardes/")), "le journal écrit bien les demandes");
  for (const l of lignes) {
    assert.ok(!l.includes(SECRET), "le secret est dans le journal !");
    assert.ok(!l.includes("Maison") && !l.includes("Maman"), "des données personnelles sont dans le journal !");
  }
});

// Quelqu'un qui essaie des milliers de secrets d'affilée est freiné : au-delà de 20 demandes par minute, la suivante est refusée.
test("sauvegarde : limite de 20 demandes par minute, la 21e reçoit 429", async () => {
  const s = await demarrer();
  let dernier = 0;
  for (let i = 0; i < 21; i++) dernier = (await s.restaurer()).statut;
  assert.equal(dernier, 429);
  await s.fermer();
});

// Si le serveur ne peut pas ouvrir sa base (disque absent, par exemple), il doit continuer à servir
// les itinéraires et les adresses. Les routes de sauvegarde n'existent simplement pas (404).
test("sauvegarde : sans base, les routes n'existent pas (404) mais le serveur marche", async () => {
  const s = await demarrer({ base: undefined });
  assert.equal((await s.envoyer(DONNEES)).statut, 404);
  await s.fermer();
});