import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { texteDuree, texteHeure, heureParlee } from "../src/api/heure";
import { convertirReponse, estAPiedSeulement, transportsDuTrajet } from "../src/api/itineraire";
import { elementsDuTrajet, phraseDetail, phraseResume } from "../src/api/phrases";
import { adresseParlee, libelleAdresse } from "../src/api/adresses";
import { memeNom, nettoyerRecherche } from "../src/api/noms";

const donnees = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "verviers-liege.json"), "utf8")
);
const trajets = convertirReponse(donnees);

// La réponse de Transitous contient 3 trajets
assert.equal(trajets.length, 3);

// Heure belge : 07:28 UTC = 08:28 en hiver
assert.equal(texteHeure(trajets[0].departIso), "08:28");
assert.equal(texteHeure("2026-07-01T07:28:00Z"), "09:28"); // été
assert.equal(texteHeure("2026-03-29T00:30:00Z"), "01:30"); // juste avant le passage à l'heure d'été
assert.equal(texteHeure("2026-03-29T01:30:00Z"), "03:30"); // juste après
assert.equal(texteHeure("2026-10-25T00:30:00Z"), "02:30"); // encore l'été
assert.equal(texteHeure("2026-10-25T01:30:00Z"), "02:30"); // retour à l'heure d'hiver
assert.equal(heureParlee("2026-12-25T23:00:00Z"), "minuit");

// Durées
assert.equal(texteDuree(29), "29 min");
assert.equal(texteDuree(65), "1 h 05");

// Le premier trajet : marche, IC 531, marche
const t = trajets[0];
assert.deepEqual(t.etapes.map((e) => e.type), ["marche", "train", "marche"]);
assert.equal(t.etapes[1].ligne, "IC 531");
assert.equal(t.etapes[1].reseau, "SNCB");
assert.equal(t.correspondances, 0);
assert.deepEqual(transportsDuTrajet(t), [{ type: "train", reseau: "SNCB" }]);

// Le deuxième trajet : bus TEC puis train SNCB
assert.deepEqual(transportsDuTrajet(trajets[1]), [
  { type: "bus", reseau: "TEC" },
  { type: "train", reseau: "SNCB" },
]);

// Phrases lues à voix haute
assert.ok(phraseResume(t).includes("Le trajet dure 29 minutes"));
assert.ok(phraseDetail(t, "Gare de Liège").includes("Prends le train IC 531, direction Ostende"));

// Le troisième trajet : train omnibus S41 avec ses arrêts intermédiaires
const s41 = trajets[2].etapes[1];
assert.equal(s41.ligne, "S41");
assert.equal(s41.arrets.length, 7);
assert.equal(s41.arrets[0].nom, "Pepinster");
assert.equal(s41.arrets[6].nom, "Angleur");
assert.equal(trajets[1].etapes[1].arrets.length, 1); // bus 708 : un arrêt intermédiaire
assert.equal(t.etapes[1].arrets.length, 0); // IC 531 : direct

// Trajet à pied seulement (champ « direct » de Transitous)
{
  const marcheBrute = donnees.itineraries[0].legs[0]; // 10 minutes à pied
  const direct = { duration: 600, startTime: marcheBrute.startTime, endTime: marcheBrute.endTime, transfers: 0, legs: [marcheBrute] };
  const seul = convertirReponse({ direct: [direct], itineraries: [] });
  assert.equal(seul.length, 1, "un trajet à pied suffit");
  assert.ok(estAPiedSeulement(seul[0]));
  assert.equal(seul[0].etapes[0].type, "marche");
  const avecTransport = convertirReponse({ direct: [direct], itineraries: donnees.itineraries });
  assert.equal(avecTransport.length, 4);
  assert.ok(estAPiedSeulement(avecTransport[0]), "une marche courte (10 min) passe en premier");
  const longue = { ...direct, duration: 2400 };
  const apres = convertirReponse({ direct: [longue], itineraries: donnees.itineraries });
  assert.ok(estAPiedSeulement(apres[3]), "une marche longue (40 min) passe en dernier");
  assert.ok(!estAPiedSeulement(apres[0]));
  assert.equal(convertirReponse({ direct: [], itineraries: [] }).length, 0);
  assert.equal(convertirReponse({}).length, 0);
  assert.ok(phraseResume(seul[0]).includes("à pied"));
}

// Le détail d'un trajet : étapes et changements
{
  const el = elementsDuTrajet(trajets[1]); // marche, bus 708, marche, (changement), IC 531, marche
  assert.deepEqual(
    el.map((x) => (x.genre === "etape" ? x.etape.type : "changement")),
    ["marche", "bus", "marche", "changement", "train", "marche"]
  );
  const ch = el.find((x) => x.genre === "changement");
  assert.ok(ch && ch.genre === "changement" && ch.minutes >= 0 && ch.minutes < 10);
  assert.equal(elementsDuTrajet(trajets[0]).filter((x) => x.genre === "changement").length, 0);
  const texte = phraseDetail(trajets[1], "Gare de Liège");
  assert.ok(texte.includes("tu changes de véhicule"));
  assert.ok(phraseDetail(trajets[2], "Gare de Liège").includes("7 arrêts avant le tien"));
}

// Adresses : lecture de la réponse de Nominatim et phrase à dire
{
  const rep = { address: { road: "Rue Xhavée", house_number: "12", postcode: "4800", town: "Verviers" }, display_name: "x" };
  assert.equal(libelleAdresse(rep), "Rue Xhavée 12, 4800 Verviers");
  assert.equal(libelleAdresse({ address: { road: "Rue Xhavée", city: "Verviers" } }), "Rue Xhavée, Verviers");
  assert.equal(libelleAdresse({ display_name: "Parc, Verviers, Liège, Belgique" }), "Parc, Verviers, Liège");
  assert.equal(libelleAdresse(null), null);
  assert.equal(adresseParlee("Rue Xhavée 12, 4800 Verviers"), "Rue Xhavée 12, Verviers");
}

// Noms de lieux : majuscules, accents et espaces ne comptent pas
{
  assert.equal(memeNom("Maison", "maison"), true);
  assert.equal(memeNom("  Médecin ", "medecin"), true);
  assert.equal(memeNom("Maison", "Maison de maman"), false);
  assert.equal(memeNom("", ""), false);
}

// Adresses dites à voix haute : « numéro » et nombres en lettres
{
  assert.equal(nettoyerRecherche("rue de la gare numéro 12 Verviers"), "rue de la gare 12 Verviers");
  assert.equal(nettoyerRecherche("rue de la gare numéro 1"), "rue de la gare 1");
  assert.equal(nettoyerRecherche("Rue de la Gare Numéro Un Verviers"), "Rue de la Gare 1 Verviers");
  assert.equal(nettoyerRecherche("avenue Louise n° 7, Bruxelles"), "avenue Louise 7, Bruxelles");
  assert.equal(nettoyerRecherche("rue du moulin no 15"), "rue du moulin 15");
  assert.equal(nettoyerRecherche("numéro dix-sept rue Neuve"), "17 rue Neuve");
  assert.equal(nettoyerRecherche("rue de la gare 12"), "rue de la gare 12");
  assert.equal(nettoyerRecherche("Carrefour Ganshoren"), "Carrefour Ganshoren");
  assert.equal(nettoyerRecherche("Notre-Dame de Nomain"), "Notre-Dame de Nomain");
}

console.log("Tests de conversion : tout est bon");