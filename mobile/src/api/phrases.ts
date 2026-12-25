import { dureeParlee, heureParlee } from "./heure";
import type { Etape, Trajet } from "./itineraire";

function nomArrivee(e: Etape, nomDestination: string): string {
  return e.versNom === "END" ? nomDestination : e.versNom;
}

function leVehicule(e: Etape): string {
  const ligne = e.ligne ?? "";
  if (e.type === "bus") return "le bus " + ligne;
  if (e.type === "train") return "le train " + ligne;
  if (e.type === "tram") return "le tram " + ligne;
  if (e.type === "metro") return "le métro " + ligne;
  return "le véhicule " + ligne;
}

export function phraseResume(t: Trajet): string {
  const changements =
    t.correspondances === 0
      ? "Sans changement."
      : t.correspondances === 1
      ? "Un changement."
      : t.correspondances + " changements.";
  return (
    "Départ à " + heureParlee(t.departIso) + ". " +
    "Arrivée à " + heureParlee(t.arriveeIso) + ". " +
    "Le trajet dure " + dureeParlee(t.dureeMin) + ". " +
    changements
  );
}

export function phraseEtape(e: Etape, nomDestination: string): string {
  if (e.type === "marche") {
    return "Tu marches " + dureeParlee(e.dureeMin) + " jusqu'à " + nomArrivee(e, nomDestination) + ".";
  }
  const direction = e.direction ? ", direction " + e.direction : "";
  const ou =
    e.type === "train" ? "en gare de " + e.depuisNom : "à l'arrêt " + e.depuisNom;
  return (
    "Prends " + leVehicule(e) + direction +
    ", à " + heureParlee(e.departIso) + ", " + ou + ". " +
    "Descends à " + e.versNom + ", à " + heureParlee(e.arriveeIso) + "."
  );
}

export function phraseDetail(t: Trajet, nomDestination: string): string {
  return (
    phraseResume(t) + " " +
    t.etapes.map((e) => phraseEtape(e, nomDestination)).join(" ")
  );
}