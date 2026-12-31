import type { Position } from "./adresses";
import { decoderTrace } from "./polyline";
import { urlServeur, coordonnee } from "../config";

export type TypeEtape = "marche" | "bus" | "tram" | "metro" | "train" | "autre";

export type PasMarche = {
  rue: string;
  distanceM: number;
  direction: string;
  latitude: number | null; // où ce pas commence
  longitude: number | null;
};

// Un arrêt entre le départ et l'arrivée d'un véhicule (ex. Pepinster entre Verviers et Liège).
export type Arret = {
  nom: string;
  latitude: number;
  longitude: number;
  arriveeIso: string | null;
  departIso: string | null;
};

export type Etape = {
  type: TypeEtape;
  departIso: string;
  arriveeIso: string;
  dureeMin: number;
  depuisNom: string;
  versNom: string;
  depuisLat: number;
  depuisLon: number;
  versLat: number;
  versLon: number;
  distanceM: number | null;
  reseau: string | null;
  ligne: string | null;
  direction: string | null;
  nbArrets: number | null;
  arrets: Arret[];
  pas: PasMarche[];
  trace: string | null;
};

export type Trajet = {
  departIso: string;
  arriveeIso: string;
  dureeMin: number;
  correspondances: number;
  etapes: Etape[];
};

function typeDuMode(mode: string): TypeEtape {
  if (mode === "WALK") return "marche";
  if (mode === "BUS" || mode === "COACH") return "bus";
  if (mode === "TRAM") return "tram";
  if (mode === "SUBWAY" || mode === "METRO") return "metro";
  if (mode.includes("RAIL") || mode === "SUBURBAN" || mode === "LONG_DISTANCE") {
    return "train";
  }
  return "autre";
}

// Les arrêts s'écrivent parfois en MAJUSCULES (« GARE DU NORD », « VERVIERS Théâtre »).
// On met une majuscule au début de chaque mot : « Gare du Nord », « Verviers Théâtre ».
const PETITS_MOTS = ["DU", "DE", "LA", "LE", "DES", "ET", "AU", "AUX", "EN"];

function joliMot(mot: string): string {
  if (mot.length < 2 || mot !== mot.toUpperCase() || !/[A-ZÀ-Ö]/.test(mot)) {
    return mot;
  }
  if (PETITS_MOTS.includes(mot)) return mot.toLowerCase();
  if (mot.length === 2) return mot; // « IC », « RER »… restent comme ça
  return mot[0] + mot.slice(1).toLowerCase();
}

function joliNom(nom: string): string {
  return nom
    .split(" ")
    .map((mot) => mot.split("-").map(joliMot).join("-"))
    .join(" ");
}

// START et END sont les points de départ et d'arrivée donnés à Transitous :
// on les garde tels quels pour les remplacer plus tard par les vrais noms.
function nomLieu(nom: string): string {
  return nom === "START" || nom === "END" ? nom : joliNom(nom);
}

// Transitous donne l'exploitant dans agencyId : « NMBS/SNCB », « STIB/MIVB », « tec »…
function nomReseau(leg: any): string | null {
  const brut = String(leg.agencyId ?? leg.agencyName ?? "");
  const minuscules = brut.toLowerCase();
  if (minuscules === "") return null;
  if (minuscules.includes("sncb") || minuscules.includes("nmbs")) return "SNCB";
  if (minuscules.includes("stib") || minuscules.includes("mivb")) return "STIB";
  if (minuscules.includes("tec")) return "TEC";
  if (minuscules.includes("lijn")) return "De Lijn";
  return String(leg.agencyName ?? brut);
}

function convertirArrets(liste: any): Arret[] {
  if (!Array.isArray(liste)) return [];
  return liste
    .filter((a: any) => a && a.name && a.lat !== undefined && a.lon !== undefined)
    .map((a: any) => ({
      nom: joliNom(String(a.name)),
      latitude: Number(a.lat),
      longitude: Number(a.lon),
      arriveeIso: a.arrival ?? null,
      departIso: a.departure ?? null,
    }));
}

function convertirEtape(leg: any): Etape {
  const type = typeDuMode(String(leg.mode));
    const pas: PasMarche[] = (leg.steps ?? []).map((s: any) => {
    const debut = s.polyline?.points
      ? decoderTrace(String(s.polyline.points), Number(s.polyline.precision ?? 6))[0]
      : undefined;
    return {
      rue: String(s.streetName ?? ""),
      distanceM: Math.round(Number(s.distance ?? 0)),
      direction: String(s.relativeDirection ?? ""),
      latitude: debut ? debut.latitude : null,
      longitude: debut ? debut.longitude : null,
    };
  });
  return {
    type,
    departIso: leg.startTime,
    arriveeIso: leg.endTime,
    dureeMin: Math.max(1, Math.round(Number(leg.duration) / 60)),
    depuisNom: nomLieu(String(leg.from.name)),
    versNom: nomLieu(String(leg.to.name)),
    depuisLat: Number(leg.from.lat),
    depuisLon: Number(leg.from.lon),
    versLat: Number(leg.to.lat),
    versLon: Number(leg.to.lon),
    distanceM: leg.distance !== undefined ? Math.round(Number(leg.distance)) : null,
    reseau: type === "marche" ? null : nomReseau(leg),
    ligne: type === "marche" ? null : String(leg.displayName ?? leg.routeShortName ?? ""),
    direction: leg.headsign ? joliNom(String(leg.headsign)) : null,
    nbArrets: type === "marche" ? null : (leg.intermediateStops ?? []).length + 1,
    arrets: type === "marche" ? [] : convertirArrets(leg.intermediateStops),
    pas,
    trace: leg.legGeometry?.points ?? null,
  };
}

// Transforme la réponse de Transitous en une liste de trajets simples.
function convertirItineraire(it: any): Trajet {
  return {
    departIso: it.startTime,
    arriveeIso: it.endTime,
    dureeMin: Math.max(1, Math.round(Number(it.duration) / 60)),
    correspondances: Number(it.transfers ?? 0),
    etapes: (it.legs as any[]).map(convertirEtape),
  };
}

// Un trajet entièrement à pied (aucun véhicule) ?
export function estAPiedSeulement(t: Trajet): boolean {
  return t.etapes.every((e) => e.type === "marche");
}

// Transforme la réponse de Transitous en une liste de trajets simples.
// Transitous range les trajets « à pied seulement » à part (champ « direct »).
// On les garde aussi : un trajet à pied court passe en premier, un long passe en dernier.
export function convertirReponse(donnees: any): Trajet[] {
  const transports: Trajet[] = ((donnees?.itineraries ?? []) as any[]).map(convertirItineraire);
  const aPied: Trajet[] = ((donnees?.direct ?? []) as any[])
    .filter((it) => Array.isArray(it?.legs) && it.legs.length > 0)
    .map(convertirItineraire)
    .filter(estAPiedSeulement)
    .slice(0, 1);
  if (aPied.length === 0) return transports;
  const marche = aPied[0];
  const court = marche.dureeMin <= 20;
  return court || transports.length === 0 ? [marche, ...transports] : [...transports, marche];
}
// Les transports différents d'un trajet, dans l'ordre : train SNCB, tram STIB…
export type Transport = { type: TypeEtape; reseau: string | null };
export function transportsDuTrajet(t: Trajet): Transport[] {
  const liste: Transport[] = [];
  for (const e of t.etapes) {
    if (e.type === "marche") continue;
    const existe = liste.some((x) => x.type === e.type && x.reseau === e.reseau);
    if (!existe) liste.push({ type: e.type, reseau: e.reseau });
  }
  return liste;
}

export async function chercherTrajets(
  depart: Position,
  arrivee: Position,
  quand?: Date
): Promise<Trajet[]> {
  // On demande à notre serveur, qui demande à Transitous
  let url =
    urlServeur() +
    `/v1/trajets?depart=${coordonnee(depart.latitude)},${coordonnee(depart.longitude)}` +
    `&arrivee=${coordonnee(arrivee.latitude)},${coordonnee(arrivee.longitude)}`;
  if (quand) url += "&heure=" + encodeURIComponent(quand.toISOString());

  const reponse = await fetch(url);
  if (!reponse.ok) {
    throw new Error("Serveur : erreur " + reponse.status);
  }
  return convertirReponse(await reponse.json());
}