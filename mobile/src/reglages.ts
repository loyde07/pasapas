// Les réglages simples, gardés dans le téléphone (même quand on ferme l'appli).
import Storage from "expo-sqlite/kv-store";
import { useEffect, useState } from "react";

let guideVocal = true;
try {
  guideVocal = Storage.getItemSync("guideVocal") !== "non";
} catch {
  guideVocal = true;
}

const ecouteurs = new Set<(v: boolean) => void>();

export function guideVocalAllume(): boolean {
  return guideVocal;
}

export function changerGuideVocal(valeur: boolean) {
  guideVocal = valeur;
  try {
    Storage.setItemSync("guideVocal", valeur ? "oui" : "non");
  } catch {
    // on garde au moins le choix pendant que l'appli est ouverte
  }
  ecouteurs.forEach((f) => f(valeur));
}

// Pour qu'un écran se mette à jour quand on change le réglage
export function useGuideVocal(): boolean {
  const [v, setV] = useState(guideVocal);
  useEffect(() => {
    ecouteurs.add(setV);
    setV(guideVocal);
    return () => {
      ecouteurs.delete(setV);
    };
  }, []);
  return v;
}

// ───────── Petites aides pour lire / écrire un réglage ─────────
function lire(cle: string): string | null {
  try {
    return Storage.getItemSync(cle);
  } catch {
    return null;
  }
}
function ecrire(cle: string, valeur: string) {
  try {
    Storage.setItemSync(cle, valeur);
  } catch {
    // on garde au moins le choix pendant que l'appli est ouverte
  }
}

// ───────── Le tutoriel et les autorisations : déjà vus ? ─────────
// (nouveaux noms de clés : tout le monde revoit le nouveau parcours une fois)
let tutoVu = lire("tutoVu") === "oui";
let autorisationsVues = lire("autorisationsVues") === "oui";

export function tutoFait(): boolean {
  return tutoVu;
}
export function marquerTutoFait() {
  tutoVu = true;
  ecrire("tutoVu", "oui");
}
export function autorisationsFaites(): boolean {
  return autorisationsVues;
}
export function marquerAutorisationsFaites() {
  autorisationsVues = true;
  ecrire("autorisationsVues", "oui");
}

// ───────── Le consentement à l'usage de la position ─────────
// "?" = pas encore demandé, "oui" = accord donné, "non" = refusé ou retiré.
// Sans « oui », l'application n'utilise jamais la position.
export type Consentement = "?" | "oui" | "non";
let consentement: Consentement = (lire("consentPosition") as Consentement) ?? "?";
if (consentement !== "oui" && consentement !== "non") consentement = "?";

export function consentPosition(): Consentement {
  return consentement;
}
export function changerConsentPosition(v: Consentement) {
  consentement = v;
  ecrire("consentPosition", v);
}

// ───────── Volume et vitesse de la voix ─────────
export const VOLUMES = [0.4, 0.6, 0.8, 1]; // niveaux 1 à 4
export const VITESSES = [0.75, 1, 1.25]; // niveaux 1 à 3 (lente, normale, rapide)
export const NOMS_VITESSE = ["Voix lente", "Voix normale", "Voix rapide"];

function niveau(cle: string, max: number, defaut: number): number {
  const n = Number(lire(cle));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : defaut;
}
let niveauVolume = niveau("volumeNiveau", VOLUMES.length, VOLUMES.length);
// ancien réglage « lente » → niveau 1
let niveauVitesse = lire("vitesseNiveau") ? niveau("vitesseNiveau", VITESSES.length, 2) : lire("vitesseVoix") === "lente" ? 1 : 2;

export function volumeActuel(): number {
  return niveauVolume;
}
export function vitesseActuelle(): number {
  return niveauVitesse;
}
export function changerVolume(n: number) {
  niveauVolume = Math.min(VOLUMES.length, Math.max(1, n));
  ecrire("volumeNiveau", String(niveauVolume));
}
export function changerVitesse(n: number) {
  niveauVitesse = Math.min(VITESSES.length, Math.max(1, n));
  ecrire("vitesseNiveau", String(niveauVitesse));
}

// Les réglages de voix à donner à expo-speech (langue + vitesse + volume choisis)
export function optionsVoix(): { language: string; rate: number; volume: number } {
  return { language: "fr-FR", rate: VITESSES[niveauVitesse - 1], volume: VOLUMES[niveauVolume - 1] };
}