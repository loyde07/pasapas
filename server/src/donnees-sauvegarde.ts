// Vérifie les lieux et les contacts envoyés par le téléphone pour une sauvegarde.
// Même principe que validation.ts : on ne fait jamais confiance à ce qui arrive.
// Les limites protègent le disque du serveur (personne ne peut y ranger des milliers de lignes).

import { ErreurDemande } from "./validation.js";

export const MAX_LIEUX = 50;
export const MAX_CONTACTS = 3; // comme dans l'application

export type Lieu = {
  nom: string;
  adresse: string;
  latitude: number;
  longitude: number;
  icone: string | null;
};

export type Contact = {
  nom: string;
  telephone: string;
  icone: string;
};

export type Donnees = { lieux: Lieu[]; contacts: Contact[] };

// Même zone que validation.ts : la Belgique, avec un peu de marge
const LAT_MIN = 48.5;
const LAT_MAX = 52.5;
const LON_MIN = 1.5;
const LON_MAX = 7.5;

function objet(valeur: unknown, nom: string): Record<string, unknown> {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) {
    throw new ErreurDemande(nom + " n'est pas valide.");
  }
  return valeur as Record<string, unknown>;
}

function texte(valeur: unknown, nom: string, max: number): string {
  if (typeof valeur !== "string") throw new ErreurDemande("Il manque : " + nom + ".");
  const t = valeur.trim();
  if (t.length === 0) throw new ErreurDemande(nom + " est vide.");
  if (t.length > max) throw new ErreurDemande(nom + " est trop long.");
  return t;
}

function nombreDans(valeur: unknown, nom: string, min: number, max: number): number {
  if (typeof valeur !== "number" || !Number.isFinite(valeur) || valeur < min || valeur > max) {
    throw new ErreurDemande(nom + " n'est pas valide (zone couverte : Belgique).");
  }
  return valeur;
}

// Une icône : un nom (« coeur », « maison ») ou un ancien emoji déjà enregistré (« 🏠 »).
// On accepte un court texte, sans caractères de contrôle ni < >.
function icone(valeur: unknown): string | null {
  if (valeur === undefined || valeur === null) return null;
  if (typeof valeur !== "string" || !/^[^\u0000-\u001f\u007f<>]{1,30}$/u.test(valeur)) {
    throw new ErreurDemande("Une icône n'est pas valide.");
  }
  return valeur;
}

function lireLieu(valeur: unknown): Lieu {
  const l = objet(valeur, "Un lieu");
  return {
    nom: texte(l.nom, "le nom du lieu", 100),
    adresse: texte(l.adresse, "l'adresse du lieu", 300),
    latitude: nombreDans(l.latitude, "la latitude", LAT_MIN, LAT_MAX),
    longitude: nombreDans(l.longitude, "la longitude", LON_MIN, LON_MAX),
    icone: icone(l.icone),
  };
}

function lireContact(valeur: unknown): Contact {
  const c = objet(valeur, "Un contact");
  const telephone = texte(c.telephone, "le téléphone du contact", 20);
  // Chiffres, +, espaces, points, tirets, parenthèses, barres : rien d'autre
  if (!/^[0-9+ ./()-]{3,20}$/.test(telephone)) {
    throw new ErreurDemande("Un numéro de téléphone n'est pas valide.");
  }
  return {
    nom: texte(c.nom, "le nom du contact", 100),
    telephone,
    icone: icone(c.icone) ?? "coeur",
  };
}

function liste(valeur: unknown, nom: string, max: number): unknown[] {
  if (!Array.isArray(valeur)) throw new ErreurDemande(nom + " doit être une liste.");
  if (valeur.length > max) throw new ErreurDemande(nom + " : maximum " + max + ".");
  return valeur;
}

// Le corps de la demande : { lieux: [...], contacts: [...] }
export function lireDonnees(corps: unknown): Donnees {
  const c = objet(corps, "La demande");
  return {
    lieux: liste(c.lieux, "lieux", MAX_LIEUX).map(lireLieu),
    contacts: liste(c.contacts, "contacts", MAX_CONTACTS).map(lireContact),
  };
}