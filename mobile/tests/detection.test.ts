import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { convertirReponse } from "../src/api/itineraire";
import {
  avancer,
  creerPhases,
  distanceMetres,
  etatInitial,
  refuserSuggestion,
  valider,
  Etat,
} from "../src/guidage/detection";
import { simuler, Options } from "../src/guidage/simulation";

const donnees = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "verviers-liege.json"), "utf8")
);
const trajets = convertirReponse(donnees);
const direct = trajets[0]; // marche, IC 531, marche
const avecBus = trajets[1]; // marche, bus 708, marche, IC 531, marche
const omnibus = trajets[2]; // marche, S41 (7 arrêts intermédiaires), marche

type Reponses = { refuserLaPremiereSuggestion?: boolean };

// Joue un trajet : la personne répond « oui » aux questions (ticket, « tu es dans le véhicule ? »).
function jouer(trajet: typeof direct, options: Options, reponses: Reponses = {}) {
  const phases = creerPhases(trajet);
  const echantillons = simuler(trajet, options);
  let etat: Etat = etatInitial();
  const journal: { phase: string; i: number }[] = [];
  const alertes: string[] = [];
  const passages: { i: number; arret: number }[] = []; // arrêts intermédiaires passés
  let derniereAlerte = "aucune";
  let suggestions = 0;
  let refus = 0;
  echantillons.forEach((e, i) => {
    const avant = etat.indexPhase;
    const arretsAvant = etat.arretsPasses;
    etat = avancer(phases, trajet, etat, e.mesure);
    if (etat.arretsPasses > arretsAvant) passages.push({ i, arret: etat.arretsPasses });
    // La personne répond
    let reponduEncore = true;
    while (reponduEncore) {
      reponduEncore = false;
      const type = phases[etat.indexPhase].type;
      if (type === "ticket") {
        etat = valider(phases, etat);
        reponduEncore = true;
      } else if (type === "attendre" && etat.suggestion === "monte") {
        suggestions += 1;
        if (reponses.refuserLaPremiereSuggestion && refus === 0) {
          refus += 1;
          etat = refuserSuggestion(etat);
        } else {
          etat = valider(phases, etat);
          reponduEncore = true;
        }
      }
    }
    if (etat.indexPhase !== avant) {
      for (let p = avant + 1; p <= etat.indexPhase; p++) journal.push({ phase: phases[p].type, i });
    }
    if (etat.alerte !== derniereAlerte) {
      if (etat.alerte !== "aucune") alertes.push(etat.alerte);
      derniereAlerte = etat.alerte;
    }
  });
  return { phases, echantillons, etat, journal, alertes, passages, suggestions };
}

function sequence(r: ReturnType<typeof jouer>) {
  return r.journal.map((j) => j.phase).join(" > ");
}

// Utilitaire : position réelle au moment d'un changement de phase
function distanceReelle(r: ReturnType<typeof jouer>, i: number, trajet: typeof direct, versFin: boolean, indexEtape: number) {
  const e = trajet.etapes[indexEtape];
  const cible = versFin ? { latitude: e.versLat, longitude: e.versLon } : { latitude: e.depuisLat, longitude: e.depuisLon };
  return distanceMetres(r.echantillons[i].vraiePosition, cible);
}

// 1. Trajet direct : marche, train, marche
{
  const r = jouer(direct, {});
  console.log("1 direct :", sequence(r), "| mesures:", r.echantillons.length);
  assert.equal(sequence(r), "ticket > attendre > rouler > marcher > termine");
}

// 2. Trajet direct : chaque changement arrive au bon endroit
{
  const r = jouer(direct, {});
  const [tic, att, rou, mar, fin] = r.journal;
  assert.ok(distanceReelle(r, tic.i, direct, false, 1) <= 60, "le ticket est demandé à l'arrêt");
  assert.ok(distanceReelle(r, rou.i, direct, false, 1) >= 40, "on roule quand on s'est éloigné de la gare");
  assert.equal(r.echantillons[rou.i].indexEtapeReelle, 1);
  assert.ok(att.i <= rou.i);
  assert.ok(distanceReelle(r, mar.i, direct, true, 1) <= 100, "on repart à pied près de l'arrêt d'arrivée");
  // la destination n'est qu'à 25 m de l'arrêt d'arrivée : « terminé » peut arriver tout de suite
  assert.ok(distanceReelle(r, fin.i, direct, true, 2) <= 60, "terminé près de la destination");
  assert.equal(r.alertes.join(","), "prepare,descends");
  console.log("2 ok : changements aux bons endroits, alertes", r.alertes.join(" puis "));
}

// 3. Quand arrive l'alerte « prépare-toi » et « descends » ? (calculé en temps, pas seulement en mètres)
{
  const r = jouer(direct, {});
  const phases = creerPhases(direct);
  let etat = etatInitial();
  let iPrepare = -1, iDescends = -1;
  r.echantillons.forEach((e, i) => {
    etat = avancer(phases, direct, etat, e.mesure);
    const type = phases[etat.indexPhase].type;
    if (type === "ticket" || (type === "attendre" && etat.suggestion === "monte")) etat = valider(phases, etat);
    if (etat.alerte === "prepare" && iPrepare < 0) iPrepare = i;
    if (etat.alerte === "descends" && iDescends < 0) iDescends = i;
  });
  const dP = distanceReelle(r, iPrepare, direct, true, 1);
  const dD = distanceReelle(r, iDescends, direct, true, 1);
  // Un train va à environ 22 m/s : 2 minutes avant = environ 2600 m, 30 secondes avant = environ 660 m
  const secondesPrepare = (r.echantillons.length - iPrepare) * 5;
  console.log(`3 ok : « prépare-toi » à ${Math.round(dP)} m, « descends » à ${Math.round(dD)} m de l'arrêt`);
  assert.ok(dP > 1800 && dP < 3500, "prépare-toi environ 2 minutes avant en train : " + dP);
  assert.ok(dD > 400 && dD < 900, "descends environ 30 secondes avant en train : " + dD);
  assert.ok(secondesPrepare > 60);
}

// 4. Bus puis train : marche, bus, marche, train, marche
{
  const r = jouer(avecBus, {});
  console.log("4 :", sequence(r));
  assert.equal(
    sequence(r),
    "ticket > attendre > rouler > marcher > ticket > attendre > rouler > marcher > termine"
  );
  console.log("4 ok : bus puis train, avec un ticket demandé pour chaque véhicule");
}

// 5. Mauvais points GPS (400 m d'erreur) et bruit plus fort
{
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const r = jouer(direct, { seed, bruit: 12, aberrations: 4 });
    assert.equal(sequence(r), "ticket > attendre > rouler > marcher > termine", "graine " + seed + " : " + sequence(r));
    assert.ok(!r.alertes.includes("manque"), "pas de fausse alerte, graine " + seed);
    assert.equal(r.alertes.join(","), "prepare,descends", "alertes graine " + seed + " : " + r.alertes.join(","));
  }
  console.log("5 ok : 8 essais avec bruit fort et 4 points GPS faux, aucune erreur ni fausse alerte");
}

// 6. Attente longue et GPS qui bouge sur place : on ne doit pas croire que le véhicule roule
{
  const r = jouer(direct, { attente: 600, bruit: 10, seed: 3 });
  assert.equal(sequence(r), "ticket > attendre > rouler > marcher > termine");
  assert.equal(r.suggestions, 1, "une seule question « tu es dans le véhicule ? »");
  const rou = r.journal[2];
  assert.equal(r.echantillons[rou.i].indexEtapeReelle, 1);
  // la question ne doit pas arriver pendant l'attente (les 600 premières secondes de l'étape 1)
  const debutEtape1 = r.echantillons.findIndex((e) => e.indexEtapeReelle === 1);
  assert.ok(rou.i >= debutEtape1 + 600 / 5 - 2, "pas de faux départ pendant l'attente");
  console.log("6 ok : 10 minutes d'attente sans fausse question");
}

// 7. Arrêt manqué : on reste dans le train
{
  const r = jouer(direct, { rater: true });
  console.log("7 :", sequence(r), "| alertes:", r.alertes.join(","));
  assert.equal(sequence(r), "ticket > attendre > rouler");
  assert.ok(r.alertes.includes("manque"));
  console.log("7 ok : arrêt manqué détecté");
}

// 8. Train omnibus S41 : 7 arrêts intermédiaires, on les voit passer un à un
{
  const r = jouer(omnibus, {});
  const arrets = omnibus.etapes[1].arrets;
  console.log("8 :", sequence(r), "| arrêts passés:", r.passages.length, "/", arrets.length, "| alertes:", r.alertes.join(","));
  assert.equal(sequence(r), "ticket > attendre > rouler > marcher > termine");
  assert.equal(arrets.length, 7);
  assert.equal(r.passages.length, 7, "les 7 arrêts sont comptés, ni plus ni moins");
  r.passages.forEach((p) => {
    const arret = arrets[p.arret - 1];
    const d = distanceMetres(r.echantillons[p.i].vraiePosition, arret);
    assert.ok(d <= 300, "l'arrêt " + arret.nom + " est compté quand on est près de lui (" + Math.round(d) + " m)");
  });
  // « prépare-toi » dès qu'on a passé le dernier arrêt intermédiaire (Angleur) : le prochain est le bon
  const phases = creerPhases(omnibus);
  let etat = etatInitial();
  let iPrepare = -1;
  r.echantillons.forEach((e, i) => {
    etat = avancer(phases, omnibus, etat, e.mesure);
    const type = phases[etat.indexPhase].type;
    if (type === "ticket" || (type === "attendre" && etat.suggestion === "monte")) etat = valider(phases, etat);
    if (etat.alerte === "prepare" && iPrepare < 0) iPrepare = i;
  });
  assert.ok(iPrepare > r.passages[6].i - 3, "prépare-toi après le dernier arrêt intermédiaire");
  assert.ok(iPrepare <= r.passages[6].i + 4, "prépare-toi tout de suite après lui");
  assert.equal(r.alertes.join(","), "prepare,descends");
  console.log("8 ok : 7 arrêts comptés, « prépare-toi » juste après Angleur, puis « descends »");
}

// 9. La personne dit « non » à « tu es dans le véhicule ? » : on se tait, puis on repose la question
{
  const r = jouer(direct, { attente: 20 }, { refuserLaPremiereSuggestion: true });
  console.log("9 :", sequence(r), "| questions posées:", r.suggestions);
  assert.equal(sequence(r), "ticket > attendre > rouler > marcher > termine");
  assert.equal(r.suggestions, 2, "après « non », la question est reposée plus tard");
  console.log("9 ok : après un « non », la question revient plus tard");
}

console.log("TOUS LES TESTS PASSENT");