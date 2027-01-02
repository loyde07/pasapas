// Parle au serveur Navo pour la sauvegarde : envoyer, retrouver, effacer.
//
// Ce fichier ne touche PAS à la base du téléphone et ne gère PAS l'écran.
// Il sait seulement envoyer une demande au serveur et traduire les réponses en messages simples.
// (Le côté serveur est dans server/src/sauvegarde.ts.)
//
// Le secret part dans l'en-tête « x-secret », jamais dans l'adresse.
import { urlServeur } from "../config";
import type { Identite } from "./identite";

// Ce qu'on envoie et ce qu'on reçoit. Même forme que sur le serveur (donnees-sauvegarde.ts).
export type LieuSauvegarde = {
  nom: string;
  adresse: string;
  latitude: number;
  longitude: number;
  icone: string | null;
};

export type ContactSauvegarde = {
  nom: string;
  telephone: string;
  icone: string;
};

export type DonneesSauvegarde = {
  lieux: LieuSauvegarde[];
  contacts: ContactSauvegarde[];
};

// Les sortes de problèmes possibles. L'écran choisira quoi dire et quoi faire selon le code.
export type CodeErreur =
  | "indisponible" // le serveur n'est pas réglé dans l'appli, ou il n'offre pas la sauvegarde
  | "reseau" // pas d'internet, ou le serveur ne répond pas à temps
  | "refuse" // identifiant ou secret incorrect (401)
  | "trop_grand" // trop de données (413 ou 400)
  | "trop_de_demandes" // trop d'essais d'un coup (429)
  | "complet" // le service est plein (503)
  | "serveur"; // autre problème

// Une erreur avec un message simple, qu'on peut lire à voix haute.
export class ErreurSauvegarde extends Error {
  code: CodeErreur;
  constructor(code: CodeErreur, message: string) {
    super(message);
    this.code = code;
  }
}

// Le serveur gratuit s'endort quand personne ne l'utilise : il peut mettre une minute à se réveiller.
// On attend donc assez longtemps avant d'abandonner.
const DELAI_MAX_MS = 60000;

// Envoie la demande et renvoie la réponse. Traduit les problèmes en ErreurSauvegarde.
async function appeler(methode: "PUT" | "GET" | "DELETE", identite: Identite, corps?: DonneesSauvegarde): Promise<Response> {
  let base: string;
  try {
    base = urlServeur();
  } catch {
    throw new ErreurSauvegarde("indisponible", "La sauvegarde n'est pas disponible pour le moment.");
  }

  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), DELAI_MAX_MS);
  let reponse: Response;
  try {
    reponse = await fetch(base + "/v1/sauvegardes/" + identite.identifiant, {
      method: methode,
      headers: {
        "x-secret": identite.secret,
        ...(corps ? { "content-type": "application/json" } : {}),
      },
      body: corps ? JSON.stringify(corps) : undefined,
      signal: controle.signal,
    });
  } catch {
    throw new ErreurSauvegarde("reseau", "Pas de connexion. Vérifiez internet et réessayez.");
  } finally {
    clearTimeout(minuteur);
  }

  if (reponse.ok) return reponse;

  // Les réponses d'erreur, une par une
  if (reponse.status === 401) {
    throw new ErreurSauvegarde("refuse", "Cette sauvegarde est introuvable ou le code est incorrect.");
  }
  if (reponse.status === 413 || reponse.status === 400) {
    throw new ErreurSauvegarde("trop_grand", "Vos données ne peuvent pas être sauvegardées.");
  }
  if (reponse.status === 429) {
    throw new ErreurSauvegarde("trop_de_demandes", "Trop d'essais. Attendez une minute et réessayez.");
  }
  if (reponse.status === 503) {
    throw new ErreurSauvegarde("complet", "Le service de sauvegarde est complet. Réessayez plus tard.");
  }
  if (reponse.status === 404) {
    // Le serveur répond « 404 » si la sauvegarde n'est pas activée chez lui.
    throw new ErreurSauvegarde("indisponible", "La sauvegarde n'est pas disponible pour le moment.");
  }
  throw new ErreurSauvegarde("serveur", "Un problème est survenu. Réessayez plus tard.");
}

// Envoie la sauvegarde. Si elle existe déjà, elle est remplacée (pas de doublons).
export async function envoyerSauvegarde(identite: Identite, donnees: DonneesSauvegarde): Promise<void> {
  await appeler("PUT", identite, donnees);
}

// Retrouve la sauvegarde. On vérifie la forme de la réponse avant de la rendre.
export async function recupererSauvegarde(identite: Identite): Promise<DonneesSauvegarde> {
  const reponse = await appeler("GET", identite);
  let json: unknown;
  try {
    json = await reponse.json();
  } catch {
    throw new ErreurSauvegarde("serveur", "Un problème est survenu. Réessayez plus tard.");
  }
  const d = json as Partial<DonneesSauvegarde> | null;
  if (!d || !Array.isArray(d.lieux) || !Array.isArray(d.contacts)) {
    throw new ErreurSauvegarde("serveur", "Un problème est survenu. Réessayez plus tard.");
  }
  return { lieux: d.lieux, contacts: d.contacts };
}

// Efface la sauvegarde sur le serveur (droit à l'effacement).
export async function effacerSauvegarde(identite: Identite): Promise<void> {
  await appeler("DELETE", identite);
}