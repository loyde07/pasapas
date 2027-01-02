// Le serveur Navo : une passerelle.
// Le téléphone ne parle plus directement à Transitous, Nominatim et Photon.
// Il parle à ce serveur, qui parle aux autres à sa place.
//
// Pourquoi ?
//  - Respecter les règles des services (1 demande par seconde pour Nominatim, identification, cache).
//  - Protéger la vie privée : les services voient l'adresse du serveur, pas celle de la personne.
//  - Garder un seul endroit à surveiller, à limiter et à mettre à jour.
//
// Ce que le serveur ne fait PAS : le guidage reste sur le téléphone (il doit marcher sans Internet).

import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { creerAmont, ErreurAmont, type Amont, type OptionsAmont } from "./amont.js";
import type { Base } from "./base.js";
import { creerRoutesSauvegarde } from "./sauvegarde.js";
import {
  ErreurDemande,
  lireHeure,
  lireLatLon,
  lirePaire,
  lirePositionFacultative,
  lireRayon,
  lireRecherche,
} from "./validation.js";

export type OptionsApp = {
  amont?: Amont;
  optionsAmont?: OptionsAmont;
  // Nombre de demandes permises par minute et par appareil
  limiteParMinute?: number;
  // Derrière un hébergeur (Render, Caddy…), il faut lui faire confiance pour connaître la vraie adresse
  faireConfianceProxy?: boolean | number;
  // Écrire une ligne par demande (sans la question posée)
  journal?: boolean;
  // La base des sauvegardes. Sans base, les routes de sauvegarde n'existent pas.
  base?: Base;
};

// Durées de conservation des réponses
const DUREE_TRAJETS_MS = 30 * 1000; // les horaires bougent : court
const DUREE_ADRESSES_MS = 10 * 60 * 1000; // une rue ne bouge pas : plus long
const BELGIQUE = "2.5,49.45,6.45,51.55"; // ouest, sud, est, nord
const SAUVEGARDES_PAR_MINUTE = 20; // une sauvegarde se fait rarement : limite plus stricte que le reste

export function creerApp(options: OptionsApp = {}) {
  const amont = options.amont ?? creerAmont(options.optionsAmont);
  const app = express();

  app.disable("x-powered-by");
  if (options.faireConfianceProxy !== undefined) {
    app.set("trust proxy", options.faireConfianceProxy);
  }
  app.use(helmet());

  // Journal : méthode, chemin, code, durée. JAMAIS la question (elle contient la position et les lieux cherchés).
  if (options.journal !== false) {
    app.use((req, res, next) => {
      const debut = Date.now();
      res.on("finish", () => {
        console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - debut}ms`);
      });
      next();
    });
  }

  // Les réponses dépendent de la position de la personne : on interdit de les garder ailleurs.
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // Limite : protège les services des autres et notre facture contre les abus
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit: options.limiteParMinute ?? 120,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { erreur: "Trop de demandes. Attendez une minute." },
      // /sante doit toujours répondre : l'hébergeur s'en sert pour vérifier que le serveur vit
      skip: (req) => req.path === "/sante",
    })
  );

  // Pour vérifier que le serveur est vivant
  app.get("/sante", (_req, res) => {
    res.json({ ok: true });
  });

  // Les itinéraires (Transitous).
  // Exemple : /v1/trajets?depart=50.8466,4.3528&arrivee=50.6683,4.6125&heure=2027-01-04T08:30:00Z
  app.get("/v1/trajets", async (req, res) => {
    const depart = lirePaire(req.query.depart, "depart");
    const arrivee = lirePaire(req.query.arrivee, "arrivee");
    const heure = lireHeure(req.query.heure);

    let url =
      "https://api.transitous.org/api/v5/plan" +
      `?fromPlace=${depart.latitude},${depart.longitude}` +
      `&toPlace=${arrivee.latitude},${arrivee.longitude}` +
      "&numItineraries=3&language=fr&maxDirectTime=3000";
    if (heure) url += "&time=" + encodeURIComponent(heure);

    res.json(await amont.obtenir(url, DUREE_TRAJETS_MS));
  });

  // La recherche d'une adresse ou d'un lieu (Nominatim).
  // Avec lat, lon et rayon : on cherche seulement dans la zone autour de la personne.
  app.get("/v1/adresses", async (req, res) => {
    const q = lireRecherche(req.query.q);
    const position = lirePositionFacultative(req.query);
    const rayon = lireRayon(req.query.rayon);
    if (rayon !== undefined && !position) {
      throw new ErreurDemande("rayon demande aussi lat et lon.");
    }

    let url =
      "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=be&q=" + encodeURIComponent(q);
    if (position && rayon !== undefined) {
      // En Belgique, 1 degré de longitude est environ 1,6 fois plus court que 1 degré de latitude
      const dLon = rayon * 1.6;
      const gauche = position.longitude - dLon;
      const droite = position.longitude + dLon;
      const haut = position.latitude + rayon;
      const bas = position.latitude - rayon;
      // bounded=1 : seulement dans la zone. limit=40 : le téléphone garde les plus proches.
      url += `&viewbox=${gauche},${haut},${droite},${bas}&bounded=1&limit=40`;
    } else {
      url += "&limit=5";
    }

    res.json(await amont.obtenir(url, DUREE_ADRESSES_MS, { "Accept-Language": "fr" }));
  });

  // Retrouver l'adresse d'un endroit à partir de sa position (Nominatim, recherche inversée).
  app.get("/v1/adresses/inverse", async (req, res) => {
    const p = lireLatLon(req.query);
    const url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1" +
      `&lat=${p.latitude}&lon=${p.longitude}`;
    res.json(await amont.obtenir(url, DUREE_ADRESSES_MS, { "Accept-Language": "fr" }));
  });

  // La recherche qui pardonne les fautes (Photon) : « rue Capouillez » trouve « rue Capouillet ».
  app.get("/v1/adresses/approchees", async (req, res) => {
    const q = lireRecherche(req.query.q);
    const position = lirePositionFacultative(req.query);

    let url =
      "https://photon.komoot.io/api/?limit=10&lang=fr&bbox=" + BELGIQUE + "&q=" + encodeURIComponent(q);
    if (position) url += `&lat=${position.latitude}&lon=${position.longitude}`;

    res.json(await amont.obtenir(url, DUREE_ADRESSES_MS));
  });

  // La sauvegarde facultative (envoyer, restaurer, effacer), seulement si une base est fournie.
  if (options.base) {
    app.use(
      "/v1/sauvegardes",
      rateLimit({
        windowMs: 60 * 1000,
        limit: SAUVEGARDES_PAR_MINUTE,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: { erreur: "Trop de demandes. Attendez une minute." },
      })
    );
    app.use(creerRoutesSauvegarde(options.base));
  }

  // Adresse inconnue
  app.use((_req, res) => {
    res.status(404).json({ erreur: "Cette adresse n'existe pas sur le serveur." });
  });

  // Toutes les erreurs passent ici : un message simple, jamais de détails techniques.
  app.use((erreur: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (erreur instanceof ErreurDemande) {
      res.status(erreur.statut).json({ erreur: erreur.message });
      return;
    }
    if (erreur instanceof ErreurAmont) {
      res.status(erreur.statut).json({ erreur: erreur.message });
      return;
    }
    console.error("Erreur inattendue :", erreur instanceof Error ? erreur.name : "inconnue");
    res.status(500).json({ erreur: "Le serveur a un problème. Réessayez plus tard." });
  });

  return app;
}