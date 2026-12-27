import type { Trajet } from "../api/itineraire";

// Garde en mémoire le trajet que la personne a choisi, pour le passer d'un écran à l'autre.
// (La mémoire est vidée quand on ferme l'application.)
let trajet: Trajet | null = null;
let destination = "";

export function choisirTrajet(t: Trajet, nomDestination: string): void {
  trajet = t;
  destination = nomDestination;
}

export function trajetChoisi(): { trajet: Trajet; nomDestination: string } | null {
  if (trajet === null) return null;
  return { trajet, nomDestination: destination };
}