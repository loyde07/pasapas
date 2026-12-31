import { dureeParlee, heureParlee } from "./heure";
import { estAPiedSeulement, type Etape, type Trajet } from "./itineraire";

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
  if (estAPiedSeulement(t)) {
    return "Tu peux y aller à pied. Le trajet dure " + dureeParlee(t.dureeMin) + ".";
  }
  const changements =
    t.correspondances === 0
      ? "Sans changement."
      : t.correspondances === 1
      ? "Un changement."
      : t.correspondances + " changements.";
  // US-308 : on dit aussi quel véhicule prendre (ligne et direction)
  const vehicules = t.etapes.filter((e) => e.type !== "marche");
  const lesVehicules = vehicules
    .map((e, i) => leVehicule(e) + (e.direction && i === 0 ? ", direction " + e.direction : ""))
    .join(", puis ");
  return (
    "Départ à " + heureParlee(t.departIso) + ". " +
    "Arrivée à " + heureParlee(t.arriveeIso) + ". " +
    "Le trajet dure " + dureeParlee(t.dureeMin) + ". " +
    (lesVehicules !== "" ? "Vous prenez " + lesVehicules + ". " : "") +
    changements
  );
}

// Combien de minutes entre l'arrivée de l'étape précédente et le départ de ce véhicule ?
function minutesAvant(t: Trajet, index: number): number | null {
  if (index === 0) return null;
  const ms = Date.parse(t.etapes[index].departIso) - Date.parse(t.etapes[index - 1].arriveeIso);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.round(ms / 60000));
}

// Ce que l'on montre dans le détail d'un trajet : les étapes, et les changements entre deux véhicules.
export type Element =
  | { genre: "etape"; etape: Etape; attenteMin: number | null }
  | { genre: "changement"; minutes: number; lieu: string };

export function elementsDuTrajet(t: Trajet): Element[] {
  const liste: Element[] = [];
  let vehiculeVu = false;
  t.etapes.forEach((e, i) => {
    if (e.type === "marche") {
      liste.push({ genre: "etape", etape: e, attenteMin: null });
      return;
    }
    const attente = minutesAvant(t, i);
    if (vehiculeVu) {
      liste.push({ genre: "changement", minutes: attente ?? 0, lieu: e.depuisNom });
      liste.push({ genre: "etape", etape: e, attenteMin: null });
    } else {
      liste.push({ genre: "etape", etape: e, attenteMin: attente });
    }
    vehiculeVu = true;
  });
  return liste;
}

export function phraseChangement(minutes: number, lieu: string): string {
  if (minutes < 1) {
    return (
      "Attention, tu changes de véhicule à " + lieu + ". Le prochain part tout de suite. Fais vite."
    );
  }
  if (minutes < 3) {
    return (
      "Attention, tu changes de véhicule à " + lieu + ". C'est court : seulement " +
      dureeParlee(Math.max(1, minutes)) + " pour changer. Fais vite."
    );
  }
  return "Tu changes de véhicule à " + lieu + ". Tu attends " + dureeParlee(minutes) + ".";
}

export function phraseEtape(e: Etape, nomDestination: string): string {
  if (e.type === "marche") {
    return "Tu marches " + dureeParlee(e.dureeMin) + " jusqu'à " + nomArrivee(e, nomDestination) + ".";
  }
  const direction = e.direction ? ", direction " + e.direction : "";
  const ou =
    e.type === "train" ? "en gare de " + e.depuisNom : "à l'arrêt " + e.depuisNom;
  const arrets =
    e.arrets.length === 0
      ? ""
      : e.arrets.length === 1
      ? "Il y a un arrêt avant le tien. "
      : "Il y a " + e.arrets.length + " arrêts avant le tien. ";
  return (
    "Prends " + leVehicule(e) + direction +
    ", à " + heureParlee(e.departIso) + ", " + ou + ". " +
    arrets +
    "Descends à " + e.versNom + ", à " + heureParlee(e.arriveeIso) + "."
  );
}

export function phraseElement(el: Element, nomDestination: string): string {
  if (el.genre === "changement") return phraseChangement(el.minutes, el.lieu);
  const attente =
    el.attenteMin !== null && el.attenteMin >= 1
      ? "Tu attends " + dureeParlee(el.attenteMin) + " avant de partir. "
      : "";
  return attente + phraseEtape(el.etape, nomDestination);
}

export function phraseDetail(t: Trajet, nomDestination: string): string {
  return (
    phraseResume(t) + " " +
    elementsDuTrajet(t).map((el) => phraseElement(el, nomDestination)).join(" ")
  );
}