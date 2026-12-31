// Vérifie ce que le téléphone envoie. On ne fait jamais confiance à ce qui arrive :
// tout ce qui est bizarre est refusé avec un message clair.

export class ErreurDemande extends Error {
  statut = 400;
}

// Zone où l'application est utilisée : la Belgique, avec un peu de marge.
const LAT_MIN = 48.5;
const LAT_MAX = 52.5;
const LON_MIN = 1.5;
const LON_MAX = 7.5;

function texteSimple(valeur: unknown, nom: string): string {
  if (typeof valeur !== "string") {
    throw new ErreurDemande("Il manque : " + nom + ".");
  }
  return valeur;
}

function nombre(valeur: unknown, nom: string): number {
  const t = texteSimple(valeur, nom).trim();
  // Seulement des chiffres, un signe et un point : rien d'autre
  if (!/^-?\d{1,3}(\.\d{1,15})?$/.test(t)) {
    throw new ErreurDemande(nom + " n'est pas un nombre valide.");
  }
  return Number(t);
}

export type Position = { latitude: number; longitude: number };

function dansLaZone(p: Position, nom: string): Position {
  if (p.latitude < LAT_MIN || p.latitude > LAT_MAX || p.longitude < LON_MIN || p.longitude > LON_MAX) {
    throw new ErreurDemande(nom + " est en dehors de la zone couverte (Belgique).");
  }
  return p;
}

export function lireLatLon(requete: Record<string, unknown>, nomLat = "lat", nomLon = "lon"): Position {
  return dansLaZone(
    { latitude: nombre(requete[nomLat], nomLat), longitude: nombre(requete[nomLon], nomLon) },
    "La position"
  );
}

// Position facultative : absente = undefined, mais si elle est là, elle doit être juste.
export function lirePositionFacultative(requete: Record<string, unknown>): Position | undefined {
  if (requete.lat === undefined && requete.lon === undefined) return undefined;
  return lireLatLon(requete);
}

// « 50.8466,4.3528 »
export function lirePaire(valeur: unknown, nom: string): Position {
  const t = texteSimple(valeur, nom);
  const morceaux = t.split(",");
  if (morceaux.length !== 2) {
    throw new ErreurDemande(nom + " doit être écrit « latitude,longitude ».");
  }
  return dansLaZone(
    { latitude: nombre(morceaux[0], nom), longitude: nombre(morceaux[1], nom) },
    nom
  );
}

export function lireRecherche(valeur: unknown): string {
  const t = texteSimple(valeur, "q").trim();
  if (t.length < 2) throw new ErreurDemande("Le texte cherché est trop court.");
  if (t.length > 200) throw new ErreurDemande("Le texte cherché est trop long.");
  return t;
}

// Le rayon de recherche, en degrés de latitude (1 degré ≈ 111 km). Maximum : environ 110 km.
export function lireRayon(valeur: unknown): number | undefined {
  if (valeur === undefined) return undefined;
  const t = texteSimple(valeur, "rayon").trim();
  if (!/^\d(\.\d{1,3})?$/.test(t)) throw new ErreurDemande("rayon n'est pas valide.");
  const n = Number(t);
  if (n <= 0 || n > 1) throw new ErreurDemande("rayon doit être entre 0 et 1.");
  return n;
}

// L'heure demandée : on la garde seulement si c'est une vraie date, pas trop loin de maintenant.
export function lireHeure(valeur: unknown): string | undefined {
  if (valeur === undefined) return undefined;
  const t = texteSimple(valeur, "heure").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(t)) {
    throw new ErreurDemande("heure doit être écrite comme 2027-01-04T08:30:00Z.");
  }
  const ms = Date.parse(t);
  if (Number.isNaN(ms)) throw new ErreurDemande("heure n'est pas une vraie date.");
  const jour = 24 * 3600 * 1000;
  const ecart = ms - Date.now();
  if (ecart < -jour || ecart > 60 * jour) {
    throw new ErreurDemande("heure est trop loin de maintenant.");
  }
  return new Date(ms).toISOString();
}