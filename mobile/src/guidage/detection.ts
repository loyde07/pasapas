import type { Etape, Trajet } from "../api/itineraire";

// ---------------------------------------------------------------
// Détection d'étape : à partir des positions du téléphone, on décide
// où la personne en est dans son trajet (marcher, ticket, attendre, rouler…).
// Ce fichier ne dépend ni de l'écran ni du téléphone : on peut le tester seul.
// ---------------------------------------------------------------

export type Mesure = {
  latitude: number;
  longitude: number;
  instant: number; // millisecondes depuis 1970
  precision?: number | null; // en mètres
  vitesse?: number | null; // en mètres par seconde (si le GPS la donne)
};

// marcher : on marche vers l'arrêt ou la destination
// ticket  : on demande « tu as ton ticket ? » (la personne répond)
// attendre : on attend le véhicule (la personne confirme qu'elle est montée)
// rouler  : on est dans le véhicule
export type TypePhase = "marcher" | "ticket" | "attendre" | "rouler" | "termine";

export type Phase = {
  type: TypePhase;
  indexEtape: number; // numéro de l'étape du trajet (-1 pour « termine »)
};

export type Alerte = "aucune" | "prepare" | "descends" | "manque";

export type Etat = {
  indexPhase: number;
  confirmations: number; // nombre de mesures de suite qui disent « on passe à la suite »
  alerte: Alerte;
  alerteEnAttente: Alerte; // alerte qui demande encore une confirmation
  alerteConfirmations: number;
  suggestion: "monte" | null; // « on dirait que tu es dans le véhicule : confirme ? »
  ignoreJusqua: number; // après un « non », on se tait jusqu'à cet instant
  arretsPasses: number; // arrêts intermédiaires déjà passés pendant « rouler »
  distanceMiniArret: number | null; // plus petite distance vue vers le prochain arrêt
  distanceCible: number | null; // distance jusqu'au but de la phase, en mètres
  distanceMini: number | null; // la plus petite distance vue pendant « rouler »
  derniere: Mesure | null;
  vitesse: number | null; // vitesse retenue, en m/s
  vitesseMoy: number | null; // vitesse « lissée », pour estimer le temps restant
};

// Réglages (en mètres, secondes et mètres par seconde)
export const REGLAGES = {
  precisionMax: 100, // on ignore une mesure moins précise que ça
  arriveeMarche: 40, // « je suis arrivé » à moins de 40 m de la cible
  vitesseVehicule: 3.5, // au-dessus : on roule (12 km/h)
  vitesseMax: 60, // au-dessus : mesure impossible (216 km/h), on l'ignore
  eloignement: 40, // il faut aussi s'être éloigné de 40 m de l'arrêt
  vitesseArret: 2.5, // en dessous : on est à l'arrêt ou à pied
  distancePrepare: 500, // « prépare-toi » au plus tard à 500 m de l'arrêt
  secondesPrepare: 120, // … ou 2 minutes avant, si on va vite
  distanceDescends: 150, // « descends » au plus tard à 150 m
  secondesDescends: 30, // … ou 30 secondes avant, si on va vite
  distanceArrivee: 100, // « arrivé à l'arrêt » à moins de 100 m (et lent)
  confirmationsNecessaires: 2,
  retourManque: 250, // on s'éloigne de 250 m après être passé près : arrêt manqué
  arretPasse: 60, // un arrêt intermédiaire est « passé » à moins de 60 m
  arretProche: 250, // … ou quand on s'en éloigne après être passé à moins de 250 m
  silenceApresNon: 120000, // après « non », on ne repose pas la question pendant 2 minutes
};

const RAYON_TERRE = 6371000;

function enRadians(degres: number): number {
  return (degres * Math.PI) / 180;
}

export function distanceMetres(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const dLat = enRadians(b.latitude - a.latitude);
  const dLon = enRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(enRadians(a.latitude)) * Math.cos(enRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * RAYON_TERRE * Math.asin(Math.sqrt(h));
}

// Transforme un trajet en une suite de phases.
// Exemple : marche, train, marche  →  marcher, ticket, attendre, rouler, marcher, termine
export function creerPhases(trajet: Trajet): Phase[] {
  const phases: Phase[] = [];
  trajet.etapes.forEach((etape, index) => {
    if (etape.type === "marche") {
      phases.push({ type: "marcher", indexEtape: index });
    } else {
      phases.push({ type: "ticket", indexEtape: index });
      phases.push({ type: "attendre", indexEtape: index });
      phases.push({ type: "rouler", indexEtape: index });
    }
  });
  phases.push({ type: "termine", indexEtape: -1 });
  return phases;
}

export function etatInitial(): Etat {
  return {
    indexPhase: 0,
    confirmations: 0,
    alerte: "aucune",
    alerteEnAttente: "aucune",
    alerteConfirmations: 0,
    suggestion: null,
    ignoreJusqua: 0,
    arretsPasses: 0,
    distanceMiniArret: null,
    distanceCible: null,
    distanceMini: null,
    derniere: null,
    vitesse: null,
    vitesseMoy: null,
  };
}

// Vitesse en m/s : celle du GPS si elle existe, sinon calculée entre deux mesures.
// Une vitesse impossible (point GPS complètement faux) est ignorée.
function calculerVitesse(precedente: Mesure | null, mesure: Mesure): number | null {
  let v: number | null = null;
  if (mesure.vitesse !== undefined && mesure.vitesse !== null && mesure.vitesse >= 0) {
    v = mesure.vitesse;
  } else if (precedente) {
    const secondes = (mesure.instant - precedente.instant) / 1000;
    if (secondes > 0) v = distanceMetres(precedente, mesure) / secondes;
  }
  if (v !== null && v > REGLAGES.vitesseMax) return null;
  return v;
}

const RANG: Record<Alerte, number> = { aucune: 0, prepare: 1, descends: 2, manque: 3 };

// Passe à la phase suivante, sans toucher à la vitesse ni à la dernière mesure.
function phaseSuivante(etat: Etat): Etat {
  return {
    ...etat,
    indexPhase: etat.indexPhase + 1,
    confirmations: 0,
    alerte: "aucune",
    alerteEnAttente: "aucune",
    alerteConfirmations: 0,
    suggestion: null,
    arretsPasses: 0,
    distanceMiniArret: null,
    distanceCible: null,
    distanceMini: null,
  };
}

// La personne a répondu (« j'ai mon ticket », « je suis dans le bus » ou « oui »).
// Ne fait rien pendant les autres phases.
export function valider(phases: Phase[], etat: Etat): Etat {
  const phase = phases[etat.indexPhase];
  if (!phase || (phase.type !== "ticket" && phase.type !== "attendre")) return etat;
  return phaseSuivante(etat);
}

// La personne a répondu « non » à « tu es dans le véhicule ? ».
export function refuserSuggestion(etat: Etat): Etat {
  return {
    ...etat,
    suggestion: null,
    confirmations: 0,
    ignoreJusqua: (etat.derniere?.instant ?? 0) + REGLAGES.silenceApresNon,
  };
}

// Fait avancer l'état avec une nouvelle mesure. Ne modifie jamais l'ancien état.
export function avancer(
  phases: Phase[],
  trajet: Trajet,
  etat: Etat,
  mesure: Mesure
): Etat {
  const phase = phases[etat.indexPhase];
  if (!phase || phase.type === "termine") return etat;

  // 1. Mesure trop imprécise : on l'ignore
  if (
    mesure.precision !== undefined &&
    mesure.precision !== null &&
    mesure.precision > REGLAGES.precisionMax
  ) {
    return etat;
  }

  const vitesse = calculerVitesse(etat.derniere, mesure);
  const vitesseMoy =
    vitesse === null
      ? etat.vitesseMoy
      : etat.vitesseMoy === null
      ? vitesse
      : 0.7 * etat.vitesseMoy + 0.3 * vitesse;

  // 2. Pendant la question du ticket, on ne fait que suivre la position :
  //    c'est la personne qui répond.
  if (phase.type === "ticket") {
    return { ...etat, derniere: mesure, vitesse, vitesseMoy };
  }

  const etape: Etape = trajet.etapes[phase.indexEtape];
  let distance: number | null = null;
  let conditionRemplie = false;

  if (phase.type === "marcher") {
    // But : arriver à la fin de cette marche
    distance = distanceMetres(mesure, { latitude: etape.versLat, longitude: etape.versLon });
    conditionRemplie = distance <= REGLAGES.arriveeMarche;
  } else if (phase.type === "attendre") {
    // On attend le véhicule. Si le téléphone roule vite et s'éloigne de l'arrêt,
    // on ne change pas de phase tout seul : on propose « tu es dans le véhicule ? ».
    distance = distanceMetres(mesure, { latitude: etape.depuisLat, longitude: etape.depuisLon });
    const silence = mesure.instant < etat.ignoreJusqua;
    conditionRemplie =
      !silence &&
      vitesse !== null &&
      vitesse >= REGLAGES.vitesseVehicule &&
      distance >= REGLAGES.eloignement;
    const confirmations = conditionRemplie ? etat.confirmations + 1 : 0;
    const suggestion =
      etat.suggestion ??
      (confirmations >= REGLAGES.confirmationsNecessaires ? ("monte" as const) : null);
    return {
      ...etat,
      confirmations,
      suggestion,
      distanceCible: distance,
      derniere: mesure,
      vitesse,
      vitesseMoy,
    };
  }

  let alerte = etat.alerte;
  let alerteEnAttente = etat.alerteEnAttente;
  let alerteConfirmations = etat.alerteConfirmations;
  let distanceMini = etat.distanceMini;
  let arretsPasses = etat.arretsPasses;
  let distanceMiniArret = etat.distanceMiniArret;

  if (phase.type === "rouler") {
    // On suit la distance jusqu'à l'arrêt où descendre
    distance = distanceMetres(mesure, { latitude: etape.versLat, longitude: etape.versLon });
    distanceMini = distanceMini === null ? distance : Math.min(distanceMini, distance);

    // Arrêts intermédiaires : on compte ceux qu'on a passés
    if (arretsPasses < etape.arrets.length) {
      const dArret = distanceMetres(mesure, etape.arrets[arretsPasses]);
      distanceMiniArret = distanceMiniArret === null ? dArret : Math.min(distanceMiniArret, dArret);
      const passe =
        dArret <= REGLAGES.arretPasse ||
        (distanceMiniArret <= REGLAGES.arretProche && dArret > distanceMiniArret + REGLAGES.arretPasse);
      if (passe) {
        arretsPasses += 1;
        distanceMiniArret = null;
      }
    }

    // Quelle alerte voudrait-on maintenant ?
    const v = vitesseMoy ?? 0;
    const seuilPrepare = Math.max(REGLAGES.distancePrepare, v * REGLAGES.secondesPrepare);
    const seuilDescends = Math.max(REGLAGES.distanceDescends, v * REGLAGES.secondesDescends);
    const prochainEstLeTien = etape.arrets.length > 0 && arretsPasses >= etape.arrets.length;

    let voulue: Alerte = "aucune";
    if (distanceMini <= REGLAGES.distanceDescends && distance > distanceMini + REGLAGES.retourManque) {
      voulue = "manque";
    } else if (distance <= seuilDescends) {
      voulue = "descends";
    } else if (prochainEstLeTien || distance <= seuilPrepare) {
      voulue = "prepare";
    }

    // Une alerte ne monte qu'après deux mesures de suite (un point GPS faux ne suffit pas).
    if (RANG[voulue] > RANG[alerte]) {
      if (alerteEnAttente === voulue) {
        alerteConfirmations += 1;
      } else {
        alerteEnAttente = voulue;
        alerteConfirmations = 1;
      }
      if (alerteConfirmations >= REGLAGES.confirmationsNecessaires) {
        alerte = voulue;
        alerteEnAttente = "aucune";
        alerteConfirmations = 0;
      }
    } else {
      alerteEnAttente = "aucune";
      alerteConfirmations = 0;
    }

    // Arrivé à l'arrêt : soit lent et près (100 m), soit tout près (40 m), même si le
    // GPS « tremble » et donne une vitesse trop haute.
    conditionRemplie =
      distance <= REGLAGES.arriveeMarche ||
      (distance <= REGLAGES.distanceArrivee &&
        vitesse !== null &&
        vitesse <= REGLAGES.vitesseArret);
  }

  const confirmations = conditionRemplie ? etat.confirmations + 1 : 0;
  const nouvelEtat: Etat = {
    ...etat,
    confirmations,
    alerte,
    alerteEnAttente,
    alerteConfirmations,
    arretsPasses,
    distanceMiniArret,
    distanceCible: distance,
    distanceMini,
    derniere: mesure,
    vitesse,
    vitesseMoy,
  };
  if (confirmations >= REGLAGES.confirmationsNecessaires) {
    return phaseSuivante(nouvelEtat);
  }
  return nouvelEtat;
}