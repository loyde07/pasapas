// Tests du serveur. Les vrais services (Transitous, Nominatim, Photon) sont remplacés par un faux :
// les tests marchent sans Internet et ne dérangent personne.

import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { creerApp, type OptionsApp } from "../src/app.js";
import { creerAmont, type Fetcher } from "../src/amont.js";

type Appel = { url: string; headers: Record<string, string> };

function fauxServices(reponse: (url: string) => { statut?: number; corps?: unknown; bloque?: boolean }) {
  const appels: Appel[] = [];
  const fetcher: Fetcher = async (entree, init) => {
    const url = String(entree);
    appels.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const r = reponse(url);
    if (r.bloque) {
      // Ne répond jamais, sauf si on l'arrête (délai dépassé)
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const e = new Error("abort");
          e.name = "AbortError";
          reject(e);
        });
      });
    }
    return new Response(JSON.stringify(r.corps ?? {}), {
      status: r.statut ?? 200,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetcher, appels };
}

async function demarrer(
  fetcher: Fetcher,
  options: OptionsApp = {},
  optionsAmont: Parameters<typeof creerAmont>[0] = {}
) {
  const amont = creerAmont({ fetcher, espacement: { "nominatim.openstreetmap.org": 0, "photon.komoot.io": 0 }, ...optionsAmont });
  const app = creerApp({ amont, journal: false, ...options });
  const serveur = app.listen(0, "127.0.0.1");
  await new Promise((r) => serveur.once("listening", r));
  const port = (serveur.address() as AddressInfo).port;
  return {
    appeler: (chemin: string) => fetch("http://127.0.0.1:" + port + chemin),
    fermer: () => new Promise<void>((r) => serveur.close(() => r())),
  };
}

test("/sante répond ok", async () => {
  const { fetcher } = fauxServices(() => ({}));
  const s = await demarrer(fetcher);
  const r = await s.appeler("/sante");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  await s.fermer();
});

test("les en-têtes de sécurité sont là et la position n'est pas gardée en cache", async () => {
  const { fetcher } = fauxServices(() => ({}));
  const s = await demarrer(fetcher);
  const r = await s.appeler("/sante");
  assert.equal(r.headers.get("x-powered-by"), null);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.ok(r.headers.get("x-content-type-options"));
  await s.fermer();
});

test("trajets : construit la bonne demande pour Transitous et rend sa réponse", async () => {
  const { fetcher, appels } = fauxServices(() => ({ corps: { itineraries: [1, 2] } }));
  const s = await demarrer(fetcher);
  const heure = new Date(Date.now() + 3600 * 1000).toISOString();
  const r = await s.appeler(
    "/v1/trajets?depart=50.8466,4.3528&arrivee=50.6683,4.6125&heure=" + encodeURIComponent(heure)
  );
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { itineraries: [1, 2] });
  assert.equal(appels.length, 1);
  const u = new URL(appels[0].url);
  assert.equal(u.hostname, "api.transitous.org");
  assert.equal(u.pathname, "/api/v5/plan");
  assert.equal(u.searchParams.get("fromPlace"), "50.8466,4.3528");
  assert.equal(u.searchParams.get("toPlace"), "50.6683,4.6125");
  assert.equal(u.searchParams.get("numItineraries"), "3");
  assert.equal(u.searchParams.get("time"), heure);
  assert.match(appels[0].headers["User-Agent"], /^Navo-passerelle/);
  await s.fermer();
});

test("trajets : refuse les demandes fausses", async () => {
  const { fetcher, appels } = fauxServices(() => ({}));
  const s = await demarrer(fetcher);
  const mauvaises = [
    "/v1/trajets",
    "/v1/trajets?depart=abc&arrivee=50.6,4.6",
    "/v1/trajets?depart=50.8,4.3&arrivee=50.6",
    "/v1/trajets?depart=35.0,4.3&arrivee=50.6,4.6", // hors de la Belgique
    "/v1/trajets?depart=50.8,4.3&arrivee=50.6,4.6&heure=hier",
    "/v1/trajets?depart=50.8,4.3&arrivee=50.6,4.6&heure=2020-01-01T00:00:00Z", // trop ancien
    "/v1/trajets?depart=50.8,4.3;rm&arrivee=50.6,4.6",
  ];
  for (const m of mauvaises) {
    const r = await s.appeler(m);
    assert.equal(r.status, 400, m);
    const corps: any = await r.json();
    assert.equal(typeof corps.erreur, "string");
  }
  assert.equal(appels.length, 0, "aucune demande ne doit partir vers les services");
  await s.fermer();
});

test("adresses : avec position et rayon, cherche dans une zone", async () => {
  const { fetcher, appels } = fauxServices(() => ({ corps: [{ lat: "50.8", lon: "4.3", display_name: "x" }] }));
  const s = await demarrer(fetcher);
  const r = await s.appeler("/v1/adresses?q=gare%20du%20midi&lat=50.8&lon=4.3&rayon=0.06");
  assert.equal(r.status, 200);
  const u = new URL(appels[0].url);
  assert.equal(u.hostname, "nominatim.openstreetmap.org");
  assert.equal(u.searchParams.get("q"), "gare du midi");
  assert.equal(u.searchParams.get("countrycodes"), "be");
  assert.equal(u.searchParams.get("bounded"), "1");
  assert.equal(u.searchParams.get("limit"), "40");
  const [gauche, haut, droite, bas] = u.searchParams.get("viewbox")!.split(",").map(Number);
  assert.ok(Math.abs(gauche - (4.3 - 0.096)) < 1e-6);
  assert.ok(Math.abs(droite - (4.3 + 0.096)) < 1e-6);
  assert.ok(Math.abs(haut - 50.86) < 1e-6);
  assert.ok(Math.abs(bas - 50.74) < 1e-6);
  assert.equal(appels[0].headers["Accept-Language"], "fr");
  await s.fermer();
});

test("adresses : sans position, 5 résultats dans toute la Belgique", async () => {
  const { fetcher, appels } = fauxServices(() => ({ corps: [] }));
  const s = await demarrer(fetcher);
  await s.appeler("/v1/adresses?q=Verviers");
  const u = new URL(appels[0].url);
  assert.equal(u.searchParams.get("limit"), "5");
  assert.equal(u.searchParams.get("viewbox"), null);
  await s.fermer();
});

test("adresses : refuse un rayon sans position, un texte trop court ou trop long, une position seule", async () => {
  const { fetcher, appels } = fauxServices(() => ({}));
  const s = await demarrer(fetcher);
  for (const m of [
    "/v1/adresses?q=Verviers&rayon=0.2",
    "/v1/adresses?q=a",
    "/v1/adresses?q=" + "a".repeat(201),
    "/v1/adresses?q=Verviers&lat=50.8",
    "/v1/adresses?q=Verviers&lat=50.8&lon=4.3&rayon=5",
    "/v1/adresses?q=Verviers&lat=50.8&lon=4.3&rayon=-1",
  ]) {
    assert.equal((await s.appeler(m)).status, 400, m);
  }
  assert.equal(appels.length, 0);
  await s.fermer();
});

test("adresses inverse et approchées", async () => {
  const { fetcher, appels } = fauxServices((url) =>
    url.includes("photon") ? { corps: { features: [] } } : { corps: { display_name: "Rue X" } }
  );
  const s = await demarrer(fetcher);
  const inverse = await s.appeler("/v1/adresses/inverse?lat=50.6&lon=5.5");
  assert.deepEqual(await inverse.json(), { display_name: "Rue X" });
  const photon = await s.appeler("/v1/adresses/approchees?q=Capouillez&lat=50.8&lon=4.3");
  assert.deepEqual(await photon.json(), { features: [] });
  const u = new URL(appels[1].url);
  assert.equal(u.hostname, "photon.komoot.io");
  assert.equal(u.searchParams.get("bbox"), "2.5,49.45,6.45,51.55");
  assert.equal(u.searchParams.get("lat"), "50.8");
  await s.fermer();
});

test("cache : deux fois la même question = une seule demande aux services", async () => {
  const { fetcher, appels } = fauxServices(() => ({ corps: [1] }));
  const s = await demarrer(fetcher);
  await s.appeler("/v1/adresses?q=Verviers");
  await s.appeler("/v1/adresses?q=Verviers");
  assert.equal(appels.length, 1);
  await s.appeler("/v1/adresses?q=Liège");
  assert.equal(appels.length, 2);
  await s.fermer();
});

test("deux questions identiques en même temps = une seule demande", async () => {
  const { fetcher, appels } = fauxServices(() => ({ corps: [1] }));
  const s = await demarrer(fetcher);
  await Promise.all([s.appeler("/v1/adresses?q=Namur"), s.appeler("/v1/adresses?q=Namur")]);
  assert.equal(appels.length, 1);
  await s.fermer();
});

test("un service en erreur donne 502 avec un message simple", async () => {
  const { fetcher } = fauxServices(() => ({ statut: 500, corps: { trace: "secret interne" } }));
  const s = await demarrer(fetcher);
  const r = await s.appeler("/v1/adresses?q=Verviers");
  assert.equal(r.status, 502);
  const texte = await r.text();
  assert.ok(!texte.includes("secret interne"));
  assert.ok(texte.includes("erreur"));
  await s.fermer();
});

test("un service qui ne répond pas donne 504 après le délai", async () => {
  const { fetcher } = fauxServices(() => ({ bloque: true }));
  const s = await demarrer(fetcher, {}, { delaiMaxMs: 80 });
  const debut = Date.now();
  const r = await s.appeler("/v1/adresses?q=Verviers");
  assert.equal(r.status, 504);
  assert.ok(Date.now() - debut < 2000);
  await s.fermer();
});

test("file d'attente : deux demandes différentes vers Nominatim sont espacées", async () => {
  const { fetcher, appels } = fauxServices(() => ({ corps: [] }));
  const temps: number[] = [];
  const fetcherMesure: Fetcher = (u, i) => {
    temps.push(Date.now());
    return fetcher(u, i);
  };
  const s = await demarrer(fetcherMesure, {}, { espacement: { "nominatim.openstreetmap.org": 200 } });
  await Promise.all([s.appeler("/v1/adresses?q=Mons"), s.appeler("/v1/adresses?q=Tournai")]);
  assert.equal(appels.length, 2);
  assert.ok(temps[1] - temps[0] >= 180, "écart : " + (temps[1] - temps[0]));
  await s.fermer();
});

test("file d'attente trop longue : le serveur refuse poliment (503)", async () => {
  const { fetcher } = fauxServices(() => ({ corps: [] }));
  const s = await demarrer(
    fetcher,
    {},
    { espacement: { "nominatim.openstreetmap.org": 1000 }, attenteMaxFileMs: 1500 }
  );
  const reponses = await Promise.all(
    ["a1", "a2", "a3", "a4"].map((q) => s.appeler("/v1/adresses?q=" + q + "x"))
  );
  const statuts = reponses.map((r) => r.status).sort();
  assert.ok(statuts.includes(503), statuts.join(","));
  await s.fermer();
});

test("limite de demandes par minute : la suivante reçoit 429, mais /sante répond toujours", async () => {
  const { fetcher } = fauxServices(() => ({ corps: [] }));
  const s = await demarrer(fetcher, { limiteParMinute: 3 });
  for (let i = 0; i < 3; i++) {
    assert.equal((await s.appeler("/v1/adresses?q=Mons" + i)).status, 200);
  }
  assert.equal((await s.appeler("/v1/adresses?q=Mons9")).status, 429);
  assert.equal((await s.appeler("/sante")).status, 200);
  await s.fermer();
});

test("le journal ne contient jamais la question (position, lieux cherchés)", async () => {
  const lignes: string[] = [];
  const ancien = console.log;
  console.log = (...a: unknown[]) => lignes.push(a.join(" "));
  try {
    const { fetcher } = fauxServices(() => ({ corps: [] }));
    const s = await demarrer(fetcher, { journal: true });
    await s.appeler("/v1/adresses?q=chez%20le%20docteur%20Dupont&lat=50.8466&lon=4.3528");
    await s.appeler("/v1/trajets?depart=50.8466,4.3528&arrivee=50.6683,4.6125");
    await s.fermer();
  } finally {
    console.log = ancien;
  }
  const tout = lignes.join("\n");
  assert.match(tout, /GET \/v1\/adresses 200/);
  assert.ok(!tout.includes("Dupont"));
  assert.ok(!tout.includes("50.8466"));
  assert.ok(!tout.includes("4.3528"));
});

test("adresse inconnue : 404 en JSON", async () => {
  const { fetcher } = fauxServices(() => ({}));
  const s = await demarrer(fetcher);
  const r = await s.appeler("/nimporte-quoi");
  assert.equal(r.status, 404);
  assert.equal(typeof ((await r.json()) as any).erreur, "string");
  await s.fermer();
});