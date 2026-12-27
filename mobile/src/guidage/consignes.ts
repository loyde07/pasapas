import { dureeParlee, heureParlee } from "../api/heure";
import type { Etape, TypeEtape } from "../api/itineraire";
import type { Etat, Phase } from "./detection";
import type { Guide } from "./marche";

// Ce que l'écran montre (emoji + titre court) et ce que la voix dit (phrase complète).
export type Consigne = { emoji: string; titre: string; parole: string };

export const VEHICULES: Record<TypeEtape, { emoji: string; nom: string }> = {
  marche: { emoji: "🚶", nom: "à pied" },
  bus: { emoji: "🚌", nom: "le bus" },
  tram: { emoji: "🚋", nom: "le tram" },
  metro: { emoji: "🚇", nom: "le métro" },
  train: { emoji: "🚆", nom: "le train" },
  autre: { emoji: "🚐", nom: "le véhicule" },
};

export function lieuArrivee(e: Etape, nomDestination: string): string {
  return e.versNom === "END" ? nomDestination : e.versNom;
}

// Le véhicule en toutes lettres : « le bus 708 », « le train IC 531 ».
export function nomVehicule(e: Etape): string {
  return VEHICULES[e.type].nom + (e.ligne ? " " + e.ligne : "");
}

// Si la personne n'a pas son ticket : que faire ?
export function aideTicket(e: Etape): { titre: string; parole: string } {
  if (e.type === "train") {
    return {
      titre: "Achète-le avant de monter",
      parole:
        "Pas de problème. Pour le train, achète ton ticket avant de monter. " +
        "Va à l'automate ou au guichet de la gare. Quand tu as ton ticket, appuie sur le bouton vert.",
    };
  }
  return {
    titre: "Demande de l'aide",
    parole:
      "Pas de problème. Il te faut un ticket avant de monter. " +
      "Demande de l'aide pour en acheter un. Quand tu as ton ticket, appuie sur le bouton vert.",
  };
}

export function consigne(
  phase: Phase,
  etapes: Etape[],
  etat: Etat,
  nomDestination: string
): Consigne {
  if (phase.type === "termine") {
    return {
      emoji: "🎉",
      titre: "Tu es arrivé !",
      parole: "Bravo ! Tu es arrivé à " + nomDestination + ".",
    };
  }

  const e = etapes[phase.indexEtape];
  const v = VEHICULES[e.type];
  const arrivee = lieuArrivee(e, nomDestination);
  const vehicule = nomVehicule(e);

  if (phase.type === "marcher") {
    return {
      emoji: v.emoji,
      titre: "Marche vers " + arrivee,
      parole: "Marche jusqu'à " + arrivee + ". Tu en as pour " + dureeParlee(e.dureeMin) + ".",
    };
  }

  if (phase.type === "ticket") {
    return {
      emoji: "🎫",
      titre: "Ticket pour " + vehicule + " ?",
      parole: "Avant de monter. Tu as ton ticket pour " + vehicule + " ?",
    };
  }

  if (phase.type === "attendre") {
    if (etat.suggestion === "monte") {
      return {
        emoji: v.emoji,
        titre: "Tu es dans " + vehicule + " ?",
        parole: "Tu es dans " + vehicule + " ? Réponds oui ou non.",
      };
    }
    const direction = e.direction ? ", direction " + e.direction : "";
    const ou = e.type === "train" ? "en gare de " + e.depuisNom : "à l'arrêt " + e.depuisNom;
    return {
      emoji: v.emoji,
      titre: "Attends " + vehicule,
      parole:
        "Attends " + vehicule + direction + ". Il part à " + heureParlee(e.departIso) + ", " + ou +
        ". Quand tu es monté, appuie sur le bouton vert.",
    };
  }

  // phase « rouler »
  const prochain =
    etat.arretsPasses < e.arrets.length ? e.arrets[etat.arretsPasses].nom : arrivee;
  const prochainEstLeTien = etat.arretsPasses >= e.arrets.length;

  if (etat.alerte === "manque") {
    return {
      emoji: "❗",
      titre: "Arrêt dépassé",
      parole: "Tu as dépassé ton arrêt. Reste calme. Tu peux appuyer sur le bouton d'aide.",
    };
  }
  if (etat.alerte === "descends") {
    return {
      emoji: "⬇️",
      titre: "Descends !",
      parole: "Descends maintenant ! Tu es à " + arrivee + ".",
    };
  }
  if (etat.alerte === "prepare") {
    return {
      emoji: "🔔",
      titre: "Prépare-toi",
      parole:
        e.arrets.length > 0
          ? "Prépare-toi. Le prochain arrêt est le tien : " + arrivee + "."
          : "Prépare-toi. Tu descends bientôt à " + arrivee + ".",
    };
  }
  return {
    emoji: v.emoji,
    titre: "Tu es dans " + vehicule,
    parole: prochainEstLeTien
      ? "Tu es dans " + vehicule + ". Tu descends à " + arrivee + "."
      : "Tu es dans " + vehicule + ". Prochain arrêt : " + prochain + ". Tu descends à " + arrivee + ".",
  };
}


// Une distance facile à dire : « 50 mètres », « 1,2 kilomètres ».
export function distanceParlee(m: number): string {
  if (m >= 1000) return (m / 1000).toFixed(1).replace(".", ",") + " kilomètres";
  const arrondi = Math.max(5, Math.round(m / 5) * 5);
  return arrondi + " mètres";
}

// La même, en court pour l'écran : « 50 m », « 1,2 km ».
export function distanceCourte(m: number): string {
  if (m >= 1000) return (m / 1000).toFixed(1).replace(".", ",") + " km";
  return Math.max(5, Math.round(m / 5) * 5) + " m";
}

export type ConsigneMarche = {
  emoji: string; // l'image du prochain virage (⬆️ si tout droit)
  titre: string;
  parole: string; // ne change que lorsque la consigne change (pas à chaque mètre)
  alerte: boolean; // fond orange
};

// Guidage à pied : ce que l'on montre et ce que l'on dit.
export function consigneMarche(g: Guide, nomArrivee: string): ConsigneMarche {
  if (g.type === "hors") {
    return {
      emoji: "⚠️",
      titre: "Tu t'éloignes",
      parole: "Tu t'éloignes du chemin. Suis la flèche pour revenir.",
      alerte: true,
    };
  }
  const v = g.virage;
  if (v && (g.type === "annonce" || g.type === "maintenant")) {
    const cote = v.sens === "gauche" ? "à gauche" : "à droite";
    const emoji = v.sens === "demi-tour" ? "↩️" : v.sens === "gauche" ? "⬅️" : "➡️";
    const action =
      v.sens === "demi-tour"
        ? "fais demi-tour"
        : v.force === "leger"
        ? "tourne un peu " + cote
        : "tourne " + cote;
    const rue = v.rue ? ", dans " + v.rue : "";
    if (g.type === "maintenant") {
      return {
        emoji,
        titre: v.sens === "demi-tour" ? "Demi-tour" : "Tourne " + cote,
        parole: action.charAt(0).toUpperCase() + action.slice(1) + " maintenant" + rue + ".",
        alerte: false,
      };
    }
    return {
      emoji,
      titre: v.sens === "demi-tour" ? "Bientôt demi-tour" : "Bientôt " + cote,
      parole: "Dans 50 mètres, " + action + rue + ".",
      alerte: false,
    };
  }
  return {
    emoji: "⬆️",
    titre: g.rue ? "Tout droit, " + g.rue : "Tout droit",
    parole: "Continue tout droit" + (g.rue ? ", " + g.rue : "") + ", jusqu'à " + nomArrivee + ".",
    alerte: false,
  };
}