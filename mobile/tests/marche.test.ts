import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { convertirReponse } from "../src/api/itineraire";
import {
  angleRelatif,
  creerParcours,
  etatMarcheInitial,
  guider,
  suivreMarche,
  EtatMarche,
  Guide,
} from "../src/guidage/marche";
import { simuler } from "../src/guidage/simulation";

const donnees = JSON.parse(
  fs.readFileSync(path.join(__dirname, "fixtures", "verviers-liege.json"), "utf8")
);
const trajets = convertirReponse(donnees);
const direct = trajets[0];
const marche = direct.etapes[0]; // 693 m à pied : maison vers la gare de Verviers
const parcours = creerParcours(marche);

// 1. Le parcours
{
  console.log("1 : longueur", Math.round(parcours.total), "m,", parcours.virages.length, "virages");
  parcours.virages.forEach((v) =>
    console.log("   à", Math.round(v.distanceDepart), "m :", v.sens, v.force, Math.round(v.angle) + "°", v.rue ? v.rue : "")
  );
  assert.ok(parcours.total > 600 && parcours.total < 800, "longueur proche de 693 m");
  assert.ok(parcours.virages.length >= 2 && parcours.virages.length <= 14, "un nombre raisonnable de virages");
  for (let i = 1; i < parcours.virages.length; i++) {
    assert.ok(parcours.virages[i].distanceDepart > parcours.virages[i - 1].distanceDepart);
  }
  assert.ok(parcours.rues.length >= 2, "des noms de rues");
  console.log("1 ok");
}

// 2. Un marcheur suit le chemin avec du bruit : annonces avant chaque virage, jamais « hors du chemin »
{
  for (const seed of [1, 2, 3, 4, 5]) {
    const echantillons = simuler(direct, { seed, bruit: 8, aberrations: 3 }).filter(
      (e) => e.indexEtapeReelle === 0
    );
    let etat: EtatMarche = etatMarcheInitial();
    const annonces = new Map<number, number>(); // virage -> distance à la première annonce
    const maintenant = new Map<number, number>();
    let hors = 0;
    let dernierProgres = 0;
    echantillons.forEach((e) => {
      etat = suivreMarche(parcours, etat, e.mesure);
      assert.ok(etat.progres >= dernierProgres, "le progrès ne recule jamais");
      dernierProgres = etat.progres;
      const g: Guide = guider(parcours, etat);
      if (g.type === "hors") hors++;
      if (g.virage) {
        const k = parcours.virages.indexOf(g.virage);
        if (g.type === "annonce" && !annonces.has(k)) annonces.set(k, g.distanceVirage!);
        if (g.type === "maintenant" && !maintenant.has(k)) maintenant.set(k, g.distanceVirage!);
      }
    });
    assert.equal(hors, 0, "graine " + seed + " : pas de fausse alerte « tu t'éloignes »");
    assert.ok(etat.progres > parcours.total - 40, "graine " + seed + " : arrivé au bout (" + Math.round(etat.progres) + ")");
    parcours.virages.forEach((v, k) => {
      const a = annonces.get(k);
      const m = maintenant.get(k);
      assert.ok(a !== undefined, "graine " + seed + " : annonce du virage " + k);
      assert.ok(a! >= 20, "annoncé assez tôt : " + a);
      assert.ok(m !== undefined, "graine " + seed + " : « maintenant » pour le virage " + k);
    });
  }
  console.log("2 ok : 5 marches bruitées, chaque virage est annoncé puis « maintenant », aucune fausse alerte");
}

// 3. La flèche : elle pointe dans le sens où l'on marche
{
  const echantillons = simuler(direct, { seed: 2, bruit: 3 }).filter((e) => e.indexEtapeReelle === 0);
  let etat: EtatMarche = etatMarcheInitial();
  let precedent = echantillons[0].vraiePosition;
  let bons = 0, total = 0;
  echantillons.forEach((e, i) => {
    etat = suivreMarche(parcours, etat, e.mesure);
    if (i > 0 && etat.cap !== null) {
      const dx = (e.vraiePosition.longitude - precedent.longitude) * Math.cos((47 * Math.PI) / 180);
      const dy = e.vraiePosition.latitude - precedent.latitude;
      if (Math.hypot(dx, dy) * 111320 > 3) {
        const capMarche = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
        total++;
        if (Math.abs(angleRelatif(etat.cap - capMarche)) < 40) bons++;
      }
    }
    precedent = e.vraiePosition;
  });
  console.log("3 :", bons, "/", total, "flèches dans le bon sens");
  assert.ok(bons / total > 0.8, "la flèche indique la bonne direction");
  console.log("3 ok : la flèche indique la bonne direction");
}

// 4. On s'écarte du chemin : alerte, puis retour
{
  const depart = parcours.points[0];
  const echantillons = simuler(direct, { seed: 1, bruit: 3 }).filter((e) => e.indexEtapeReelle === 0);
  let etat: EtatMarche = etatMarcheInitial();
  // 20 premières mesures sur le chemin
  echantillons.slice(0, 20).forEach((e) => (etat = suivreMarche(parcours, etat, e.mesure)));
  assert.equal(etat.horsChemin, false);
  const base = echantillons[19].vraiePosition;
  // on se décale de 80 m vers le côté, 3 mesures de suite
  const decale = { latitude: base.latitude + 80 / 111320, longitude: base.longitude + 80 / (111320 * Math.cos((depart.latitude * Math.PI) / 180)) };
  etat = suivreMarche(parcours, etat, decale);
  assert.equal(etat.horsChemin, false, "une seule mesure ne suffit pas");
  etat = suivreMarche(parcours, etat, decale);
  assert.equal(etat.horsChemin, true, "après deux mesures : on s'écarte");
  assert.equal(guider(parcours, etat).type, "hors");
  // une mesure imprécise (200 m) est ignorée
  const apres = suivreMarche(parcours, etat, { ...base, precision: 200 });
  assert.equal(apres, etat);
  // on revient
  etat = suivreMarche(parcours, etat, echantillons[21].vraiePosition);
  assert.equal(etat.horsChemin, false, "de retour sur le chemin");
  console.log("4 ok : écart détecté après 2 mesures, retour détecté");
}

// 5. Cas simples
{
  assert.equal(Math.round(angleRelatif(350 - 10)), -20);
  assert.equal(Math.round(angleRelatif(10 - 350)), 20);
  assert.equal(Math.round(angleRelatif(180)), 180);
  // marche sans tracé : ligne droite, aucun virage
  const droite = creerParcours({ ...marche, trace: null, pas: [] });
  assert.equal(droite.virages.length, 0);
  assert.ok(droite.total > 100);
  console.log("5 ok : angles et marche sans tracé");
}

console.log("TESTS DE MARCHE : OK");