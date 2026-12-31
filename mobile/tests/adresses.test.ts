import assert from "node:assert/strict";
import { chercherAdresses, variantesSansFin } from "../src/api/adresses";

// Une fausse Nominatim : elle compte les appels et répond selon la zone demandée.
const moi = { latitude: 50.8645, longitude: 4.2915 }; // Berchem-Sainte-Agathe
let appels: string[] = [];

function faux(reponses: any[][]) {
  appels = [];
  let i = 0;
  (globalThis as any).fetch = async (url: string) => {
    appels.push(url);
    const r = reponses[Math.min(i, reponses.length - 1)];
    i++;
    return { ok: true, json: async () => r };
  };
}

function lieu(nom: string, lat: number, lon: number) {
  return { lat: String(lat), lon: String(lon), display_name: `${nom}, Rue X, Commune, Bruxelles` };
}

async function lancer() {
  // L'appli ne parle qu'à notre serveur : on lui donne une fausse adresse de serveur
  process.env.EXPO_PUBLIC_SERVEUR_URL = "http://serveur.test";

  // 1) Assez de lieux tout près : un seul appel, classés du plus proche au plus loin
  faux([
    [
      lieu("Carrefour loin", 50.9, 4.35),
      lieu("Carrefour proche", 50.866, 4.293),
      lieu("Carrefour moyen", 50.88, 4.31),
      lieu("Carrefour moyen 2", 50.885, 4.32),
    ],
  ]);
  let r = await chercherAdresses("carrefour", moi);
  assert.equal(appels.length, 1);
  assert.ok(appels[0].startsWith("http://serveur.test/v1/adresses?"));
  assert.ok(appels[0].includes("rayon="));
  assert.equal(r.length, 4);
  assert.ok(r[0].libelle.startsWith("Carrefour proche"));
  for (let i = 1; i < r.length; i++) assert.ok((r[i].distanceKm ?? 0) >= (r[i - 1].distanceKm ?? 0));

  // 2) Pas assez tout près : on élargit la zone
  faux([[lieu("Seul", 50.866, 4.293)], [lieu("Seul", 50.866, 4.293), lieu("A", 50.88, 4.3), lieu("B", 50.9, 4.35)]]);
  r = await chercherAdresses("quelque chose", moi);
  assert.equal(appels.length, 2);
  assert.equal(r.length, 3);

  // 3) Rien dans les environs : recherche partout en Belgique (sans zone)
  faux([[], [], [], [lieu("Gare de Liège", 50.62, 5.567)]]);
  r = await chercherAdresses("gare de liège", moi);
  assert.equal(appels.length, 4);
  assert.ok(!appels[3].includes("rayon="));
  assert.equal(r.length, 1);

  // 4) Au maximum 5 lieux proposés, et le même lieu n'apparaît pas deux fois
  faux([
    [
      lieu("A", 50.866, 4.293),
      lieu("A", 50.866, 4.293),
      lieu("B", 50.867, 4.294),
      lieu("C", 50.868, 4.295),
      lieu("D", 50.869, 4.296),
      lieu("E", 50.87, 4.297),
      lieu("F", 50.871, 4.298),
    ],
  ]);
  r = await chercherAdresses("test", moi);
  assert.equal(r.length, 5);
  assert.equal(r.filter((x) => x.libelle.startsWith("A,")).length, 1);

  // 5) Sans position : une recherche simple, 5 résultats au plus
  faux([[lieu("A", 50.8, 4.3)]]);
  r = await chercherAdresses("a");
  assert.equal(r.length, 1);
  assert.equal(r[0].distanceKm, null);

  // 6) Faute d'orthographe : Nominatim ne trouve rien, la recherche tolérante prend le relais
  {
    appels = [];
    (globalThis as any).fetch = async (url: string) => {
      appels.push(url);
      if (url.includes("/v1/adresses/approchees")) {
        return {
          ok: true,
          json: async () => ({
            features: [
              {
                geometry: { coordinates: [4.2999, 50.8671] },
                properties: { name: "Rue Capouillet", city: "Saint-Gilles", countrycode: "BE" },
              },
              {
                geometry: { coordinates: [4.2951, 50.8660] },
                properties: { street: "Rue Capouillet", housenumber: "12", city: "Saint-Gilles", countrycode: "BE" },
              },
              {
                geometry: { coordinates: [2.35, 48.85] },
                properties: { name: "Rue Capouillet", city: "Paris", countrycode: "FR" },
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => [] };
    };
    r = await chercherAdresses("rue capouillez", moi);
    assert.equal(r.length, 2); // le résultat français est écarté
    assert.ok(r[0].distanceKm! <= r[1].distanceKm!);
    assert.equal(r[0].libelle, "Rue Capouillet 12, Saint-Gilles");
    const photon = appels.filter((u) => u.includes("/v1/adresses/approchees"));
    assert.equal(photon.length, 1);
    assert.ok(photon[0].startsWith("http://serveur.test/")); // jamais directement chez Photon
    assert.ok(photon[0].includes("lat=50.86450")); // position arrondie à 5 décimales
  }

  // 6b) Faute dans un lieu loin de chez soi : « liège guillemet » doit trouver « Liège-Guillemins »
  {
    assert.deepEqual(variantesSansFin("liège guillemet"), ["liège guillem", "liège guille"]);
    assert.deepEqual(variantesSansFin("gare"), []);
    appels = [];
    (globalThis as any).fetch = async (url: string) => {
      appels.push(url);
      if (url.includes("/v1/adresses/approchees")) {
        const q = new URL(url).searchParams.get("q");
        if (q !== "liège guillem") return { ok: true, json: async () => ({ features: [] }) };
        return {
          ok: true,
          json: async () => ({
            features: [
              {
                geometry: { coordinates: [5.5667, 50.6244] },
                properties: { name: "Gare de Liège-Guillemins", city: "Liège", countrycode: "BE" },
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => [] };
    };
    r = await chercherAdresses("liège guillemet", moi);
    assert.equal(r.length, 1);
    assert.equal(r[0].libelle, "Gare de Liège-Guillemins, Liège");
    assert.equal(appels.filter((u) => u.includes("/v1/adresses/approchees")).length, 2);
  }

  // 7) Photon en panne : pas de plantage, simplement aucun résultat
  {
    (globalThis as any).fetch = async (url: string) => {
      if (url.includes("/v1/adresses/approchees")) throw new Error("réseau");
      return { ok: true, json: async () => [] };
    };
    r = await chercherAdresses("zzzz", moi);
    assert.equal(r.length, 0);
  }

  // 8) Jamais d'appel direct aux services : toutes les adresses demandées sont celles de notre serveur
  {
    appels = [];
    faux([[lieu("A", 50.8, 4.3)]]);
    await chercherAdresses("a", moi);
    assert.ok(appels.length > 0);
    assert.ok(appels.every((u) => u.startsWith("http://serveur.test/")));
    assert.ok(appels.every((u) => !u.includes("nominatim.openstreetmap.org") && !u.includes("photon.komoot.io")));
  }

  // 9) Serveur non réglé : une erreur claire, et aucune demande ne part
  {
    delete process.env.EXPO_PUBLIC_SERVEUR_URL;
    faux([[lieu("A", 50.8, 4.3)]]);
    await assert.rejects(() => chercherAdresses("a", moi), /serveur n'est pas réglé/i);
    assert.equal(appels.length, 0);
    process.env.EXPO_PUBLIC_SERVEUR_URL = "http://serveur.test";
  }

  console.log("TESTS DE RECHERCHE D'ADRESSES : OK");
}

lancer();