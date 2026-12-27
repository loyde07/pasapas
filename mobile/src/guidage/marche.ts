import type { Etape } from "../api/itineraire";
import { decoderTrace, PointGeo } from "../api/polyline";

// ---------------------------------------------------------------
// Guidage à pied : à partir du tracé de la marche et de la position,
// on calcule : où l'on en est sur le chemin, le prochain virage,
// la direction à prendre, et si l'on s'est écarté du chemin.
// Comme detection.ts, ce fichier ne dépend ni de l'écran ni du téléphone.
// ---------------------------------------------------------------

export type Virage = {
  distanceDepart: number; // mètres depuis le début de la marche
  sens: "gauche" | "droite" | "demi-tour";
  force: "leger" | "normal" | "fort";
  angle: number; // degrés, positif = vers la droite
  rue: string; // nom de la rue après le virage (peut être vide)
};

export type Parcours = {
  points: PointGeo[];
  x: number[]; // position en mètres (est), par rapport au premier point
  y: number[]; // position en mètres (nord)
  cumul: number[]; // distance depuis le début, à chaque point
  total: number;
  virages: Virage[];
  rues: { distanceDepart: number; nom: string }[];
};

export const REGLAGES_MARCHE = {
  precisionMax: 100, // une mesure moins précise est ignorée
  fenetreVirage: 25, // on compare la direction 25 m avant et 25 m après
  angleVirage: 20, // en dessous de 20°, ce n'est pas un virage
  angleLeger: 55,
  angleDemiTour: 135,
  ignorerDebut: 10, // pas de virage dans les 10 premiers mètres
  ignorerFin: 40, // ni dans les 40 derniers
  annonce: 60, // « dans 50 mètres, tourne… » à moins de 60 m
  maintenant: 15, // « tourne maintenant » à moins de 15 m
  virageDepasse: 8, // un virage est « passé » 8 m après
  devant: 20, // on vise un point situé 20 m devant
  ecartHors: 40, // plus de 40 m du chemin : on s'écarte
  ecartRetour: 25, // moins de 25 m : on est revenu
  confirmations: 2,
  ecartMaxProgres: 100, // un point à plus de 100 m du chemin ne fait pas avancer
  vitesseMaxPieton: 2.2, // m/s
  sautBase: 8, // mètres de marge
};

const M_PAR_DEGRE = 111320;

function versMetres(p: PointGeo, origine: PointGeo) {
  return {
    x: (p.longitude - origine.longitude) * Math.cos((origine.latitude * Math.PI) / 180) * M_PAR_DEGRE,
    y: (p.latitude - origine.latitude) * M_PAR_DEGRE,
  };
}

// Direction en degrés (0 = nord, 90 = est), de (x1,y1) vers (x2,y2)
function capEntre(x1: number, y1: number, x2: number, y2: number): number {
  const deg = (Math.atan2(x2 - x1, y2 - y1) * 180) / Math.PI;
  return (deg + 360) % 360;
}

// Ramène un angle entre -180 et +180
export function angleRelatif(deg: number): number {
  let a = ((deg % 360) + 360) % 360;
  if (a > 180) a -= 360;
  return a;
}

export function creerParcours(etape: Etape): Parcours {
  let brut: PointGeo[] = etape.trace ? decoderTrace(etape.trace) : [];
  if (brut.length < 2) {
    brut = [
      { latitude: etape.depuisLat, longitude: etape.depuisLon },
      { latitude: etape.versLat, longitude: etape.versLon },
    ];
  }
  const origine = brut[0];
  const points: PointGeo[] = [];
  const x: number[] = [];
  const y: number[] = [];
  const cumul: number[] = [];
  brut.forEach((p) => {
    const m = versMetres(p, origine);
    const n = points.length;
    if (n > 0) {
      const d = Math.hypot(m.x - x[n - 1], m.y - y[n - 1]);
      if (d < 0.5) return; // même point
      cumul.push(cumul[n - 1] + d);
    } else {
      cumul.push(0);
    }
    points.push(p);
    x.push(m.x);
    y.push(m.y);
  });
  const total = cumul[cumul.length - 1];
  const parcours: Parcours = { points, x, y, cumul, total, virages: [], rues: [] };

  // Les noms de rues : chaque « pas » de Transitous commence à un endroit du chemin
  const rues: { distanceDepart: number; nom: string }[] = [];
  etape.pas.forEach((pas) => {
    if (pas.rue && pas.latitude !== null && pas.longitude !== null) {
      const proj = projeter(parcours, { latitude: pas.latitude, longitude: pas.longitude }, 0);
      rues.push({ distanceDepart: proj.progres, nom: pas.rue });
    }
  });
  rues.sort((a, b) => a.distanceDepart - b.distanceDepart);
  parcours.rues = rues;

  parcours.virages = trouverVirages(parcours);
  return parcours;
}

export function rueA(p: Parcours, distance: number): string {
  let nom = "";
  for (const r of p.rues) {
    if (r.distanceDepart <= distance + 10) nom = r.nom;
  }
  return nom;
}

// Cherche les endroits où le chemin tourne.
function trouverVirages(p: Parcours): Virage[] {
  const R = REGLAGES_MARCHE;
  const n = p.points.length;
  const candidats: { i: number; angle: number }[] = [];
  for (let i = 1; i < n - 1; i++) {
    // un point situé ~25 m avant et ~25 m après
    let a = i;
    while (a > 0 && p.cumul[i] - p.cumul[a] < R.fenetreVirage) a--;
    let b = i;
    while (b < n - 1 && p.cumul[b] - p.cumul[i] < R.fenetreVirage) b++;
    if (a === i || b === i) continue;
    const avant = capEntre(p.x[a], p.y[a], p.x[i], p.y[i]);
    const apres = capEntre(p.x[i], p.y[i], p.x[b], p.y[b]);
    const angle = angleRelatif(apres - avant);
    if (Math.abs(angle) >= R.angleVirage) candidats.push({ i, angle });
  }
  // Plusieurs points d'un même virage : on garde le plus marqué
  const virages: Virage[] = [];
  let groupe: { i: number; angle: number }[] = [];
  const fermer = () => {
    if (groupe.length === 0) return;
    const meilleur = groupe.reduce((m, c) => (Math.abs(c.angle) > Math.abs(m.angle) ? c : m));
    const d = p.cumul[meilleur.i];
    if (d >= R.ignorerDebut && d <= p.total - R.ignorerFin) {
      const abs = Math.abs(meilleur.angle);
      virages.push({
        distanceDepart: d,
        sens: abs >= R.angleDemiTour ? "demi-tour" : meilleur.angle > 0 ? "droite" : "gauche",
        force: abs >= R.angleDemiTour ? "fort" : abs >= R.angleLeger ? "normal" : "leger",
        angle: meilleur.angle,
        rue: rueA(p, d + 5),
      });
    }
    groupe = [];
  };
  candidats.forEach((c) => {
    const dernier = groupe[groupe.length - 1];
    if (dernier && p.cumul[c.i] - p.cumul[dernier.i] > 25) fermer();
    groupe.push(c);
  });
  fermer();
  return virages;
}

export type Projection = { progres: number; ecart: number; cap: number };

// Trouve le point du chemin le plus proche de la position.
// « apartirDe » : on ne regarde pas le chemin déjà fait depuis longtemps.
export function projeter(p: Parcours, pos: PointGeo, apartirDe: number): Projection {
  const m = versMetres(pos, p.points[0]);
  let meilleur: Projection = { progres: 0, ecart: Infinity, cap: 0 };
  for (let i = 0; i < p.points.length - 1; i++) {
    if (p.cumul[i + 1] < apartirDe) continue;
    const dx = p.x[i + 1] - p.x[i];
    const dy = p.y[i + 1] - p.y[i];
    const longueur2 = dx * dx + dy * dy;
    let t = longueur2 === 0 ? 0 : ((m.x - p.x[i]) * dx + (m.y - p.y[i]) * dy) / longueur2;
    t = Math.max(0, Math.min(1, t));
    const px = p.x[i] + t * dx;
    const py = p.y[i] + t * dy;
    const ecart = Math.hypot(m.x - px, m.y - py);
    if (ecart < meilleur.ecart) {
      meilleur = {
        progres: p.cumul[i] + t * Math.sqrt(longueur2),
        ecart,
        cap: capEntre(p.x[i], p.y[i], p.x[i + 1], p.y[i + 1]),
      };
    }
  }
  return meilleur;
}

// Le point du chemin situé à « distance » mètres du début.
export function pointA(p: Parcours, distance: number): { x: number; y: number } {
  const d = Math.max(0, Math.min(p.total, distance));
  for (let i = 0; i < p.points.length - 1; i++) {
    if (d <= p.cumul[i + 1]) {
      const l = p.cumul[i + 1] - p.cumul[i];
      const t = l === 0 ? 0 : (d - p.cumul[i]) / l;
      return { x: p.x[i] + t * (p.x[i + 1] - p.x[i]), y: p.y[i] + t * (p.y[i + 1] - p.y[i]) };
    }
  }
  const n = p.points.length - 1;
  return { x: p.x[n], y: p.y[n] };
}

export type MesureMarche = {
  latitude: number;
  longitude: number;
  precision?: number | null;
  instant?: number; // millisecondes (facultatif)
};

export type EtatMarche = {
  progres: number; // mètres déjà faits sur le chemin
  ecart: number; // distance au chemin, en mètres
  horsChemin: boolean;
  horsConfirmations: number;
  cap: number | null; // direction à suivre (degrés, 0 = nord), vers un point 20 m devant
  dernierInstant: number | null;
};

export function etatMarcheInitial(): EtatMarche {
  return { progres: 0, ecart: 0, horsChemin: false, horsConfirmations: 0, cap: null, dernierInstant: null };
}

export function suivreMarche(p: Parcours, etat: EtatMarche, mesure: MesureMarche): EtatMarche {
  const R = REGLAGES_MARCHE;
  if (mesure.precision !== undefined && mesure.precision !== null && mesure.precision > R.precisionMax) {
    return etat;
  }
  const proj = projeter(p, mesure, Math.max(0, etat.progres - 30));
  // Un piéton avance d'au plus ~2 m/s : on refuse les sauts impossibles (mauvais point GPS).
  const secondes =
    mesure.instant !== undefined && etat.dernierInstant !== null
      ? Math.max(1, (mesure.instant - etat.dernierInstant) / 1000)
      : 5;
  const saut = R.sautBase + R.vitesseMaxPieton * secondes;
  const progres =
    proj.ecart > R.ecartMaxProgres
      ? etat.progres
      : Math.min(Math.max(etat.progres, proj.progres), etat.progres + saut);

  let horsChemin = etat.horsChemin;
  let horsConfirmations = etat.horsConfirmations;
  if (horsChemin) {
    if (proj.ecart < R.ecartRetour) {
      horsChemin = false;
      horsConfirmations = 0;
    }
  } else if (proj.ecart > R.ecartHors) {
    horsConfirmations += 1;
    if (horsConfirmations >= R.confirmations) horsChemin = true;
  } else {
    horsConfirmations = 0;
  }

  // La direction à suivre : vers un point du chemin situé un peu devant
  const m = versMetres(mesure, p.points[0]);
  const cible = pointA(p, progres + R.devant);
  const distanceCible = Math.hypot(cible.x - m.x, cible.y - m.y);
  const cap = distanceCible < 2 ? etat.cap : capEntre(m.x, m.y, cible.x, cible.y);

  const dernierInstant = mesure.instant !== undefined ? mesure.instant : etat.dernierInstant;
  return { progres, ecart: proj.ecart, horsChemin, horsConfirmations, cap, dernierInstant };
}

export type TypeGuide = "droit" | "annonce" | "maintenant" | "hors";

export type Guide = {
  type: TypeGuide;
  virage: Virage | null;
  distanceVirage: number | null;
  distanceFin: number;
  rue: string;
};

// Ce qu'il faut dire et montrer à ce moment de la marche.
export function guider(p: Parcours, etat: EtatMarche): Guide {
  const R = REGLAGES_MARCHE;
  const virage =
    p.virages.find((v) => v.distanceDepart > etat.progres - R.virageDepasse) ?? null;
  const distanceVirage = virage ? virage.distanceDepart - etat.progres : null;
  const distanceFin = Math.max(0, p.total - etat.progres);
  let type: TypeGuide = "droit";
  if (etat.horsChemin) type = "hors";
  else if (distanceVirage !== null && distanceVirage <= R.maintenant) type = "maintenant";
  else if (distanceVirage !== null && distanceVirage <= R.annonce) type = "annonce";
  return { type, virage, distanceVirage, distanceFin, rue: rueA(p, etat.progres) };
}