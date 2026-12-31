// « Amont » = les services des autres (Transitous, Nominatim, Photon).
// Ce fichier s'occupe de leur parler poliment :
//  - un cache (la même question ne part pas deux fois),
//  - une file d'attente (Nominatim accepte 1 demande par seconde, pas plus),
//  - un délai maximum (on n'attend pas sans fin),
//  - un nom clair dans l'en-tête User-Agent (c'est exigé par Nominatim).

export type Fetcher = typeof fetch;

// Une erreur qu'on peut montrer au téléphone avec le bon code HTTP.
export class ErreurAmont extends Error {
  constructor(
    public statut: number,
    message: string
  ) {
    super(message);
  }
}

export type OptionsAmont = {
  fetcher?: Fetcher;
  // Adresse de contact écrite dans le User-Agent (politique de Nominatim)
  contact?: string;
  // Temps d'attente maximum pour une réponse (millisecondes)
  delaiMaxMs?: number;
  // Temps minimum entre deux demandes vers un même service (millisecondes)
  espacement?: Record<string, number>;
  // Au-delà de cette attente dans la file, on refuse (millisecondes)
  attenteMaxFileMs?: number;
  // Nombre maximum de réponses gardées en mémoire
  tailleCache?: number;
};

const ESPACEMENT_PAR_DEFAUT: Record<string, number> = {
  "nominatim.openstreetmap.org": 1100, // règle officielle : 1 par seconde
  "photon.komoot.io": 300,
  "api.transitous.org": 0,
};

type Entree = { expire: number; valeur: unknown };

export function creerAmont(options: OptionsAmont = {}) {
  const fetcher = options.fetcher ?? fetch;
  const delaiMaxMs = options.delaiMaxMs ?? 8000;
  const espacement = { ...ESPACEMENT_PAR_DEFAUT, ...options.espacement };
  const attenteMaxFileMs = options.attenteMaxFileMs ?? 15000;
  const tailleCache = options.tailleCache ?? 500;
  const userAgent =
    "Navo-passerelle/1.0 (TFE EPHEC, aide au transport pour personnes en difficulté de lecture" +
    (options.contact ? "; contact: " + options.contact : "") +
    ")";

  const cache = new Map<string, Entree>();
  const enCours = new Map<string, Promise<unknown>>();
  // Pour chaque service : à quel moment la prochaine demande peut partir
  const prochainLibre = new Map<string, number>();

  function lireCache(cle: string): unknown | undefined {
    const e = cache.get(cle);
    if (!e) return undefined;
    if (e.expire < Date.now()) {
      cache.delete(cle);
      return undefined;
    }
    return e.valeur;
  }

  function ecrireCache(cle: string, valeur: unknown, ttlMs: number) {
    if (cache.size >= tailleCache) {
      // On enlève la plus ancienne entrée (une Map garde l'ordre d'arrivée)
      const premiere = cache.keys().next().value;
      if (premiere !== undefined) cache.delete(premiere);
    }
    cache.set(cle, { expire: Date.now() + ttlMs, valeur });
  }

  // Réserve une place dans la file du service. Le calcul est fait d'un coup,
  // donc deux demandes en même temps ne partent jamais ensemble.
  async function attendreSonTour(hote: string) {
    const espace = espacement[hote] ?? 0;
    if (espace === 0) return;
    const maintenant = Date.now();
    const debut = Math.max(maintenant, prochainLibre.get(hote) ?? 0);
    if (debut - maintenant > attenteMaxFileMs) {
      throw new ErreurAmont(503, "Trop de demandes en ce moment. Réessayez dans un instant.");
    }
    prochainLibre.set(hote, debut + espace);
    if (debut > maintenant) {
      await new Promise((r) => setTimeout(r, debut - maintenant));
    }
  }

  async function appeler(url: string, enTetes: Record<string, string>): Promise<unknown> {
    const hote = new URL(url).hostname;
    await attendreSonTour(hote);

    const stop = new AbortController();
    const minuteur = setTimeout(() => stop.abort(), delaiMaxMs);
    try {
      const reponse = await fetcher(url, {
        headers: { "User-Agent": userAgent, ...enTetes },
        signal: stop.signal,
      });
      if (!reponse.ok) {
        throw new ErreurAmont(502, "Le service demandé a répondu avec une erreur (" + reponse.status + ").");
      }
      try {
        return await reponse.json();
      } catch {
        throw new ErreurAmont(502, "Le service demandé a envoyé une réponse illisible.");
      }
    } catch (e) {
      if (e instanceof ErreurAmont) throw e;
      if (e instanceof Error && e.name === "AbortError") {
        throw new ErreurAmont(504, "Le service demandé ne répond pas.");
      }
      throw new ErreurAmont(502, "Impossible de joindre le service demandé.");
    } finally {
      clearTimeout(minuteur);
    }
  }

  // Demande une adresse web. Si on la connaît déjà (et qu'elle est récente), on la rend tout de suite.
  async function obtenir(
    url: string,
    ttlMs: number,
    enTetes: Record<string, string> = {}
  ): Promise<unknown> {
    const connu = lireCache(url);
    if (connu !== undefined) return connu;

    // Même question déjà en route : on attend la même réponse
    const dejaEnRoute = enCours.get(url);
    if (dejaEnRoute) return dejaEnRoute;

    const promesse = appeler(url, enTetes)
      .then((valeur) => {
        ecrireCache(url, valeur, ttlMs);
        return valeur;
      })
      .finally(() => enCours.delete(url));
    enCours.set(url, promesse);
    return promesse;
  }

  return { obtenir, tailleCache: () => cache.size };
}

export type Amont = ReturnType<typeof creerAmont>;