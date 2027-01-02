// Le secret de la personne : on ne le garde JAMAIS. On garde seulement son empreinte.
//
// Comment ça marche :
//  - Le téléphone invente un identifiant (32 caractères) et un secret (64 caractères), au hasard.
//  - Quand il sauvegarde, il envoie les deux. Le serveur calcule l'EMPREINTE du secret et range l'empreinte.
//  - Quand il restaure, il renvoie le secret. Le serveur recalcule l'empreinte et compare.
//  - Une empreinte ne permet pas de retrouver le secret : si la base fuit, personne ne peut se faire passer pour la personne.

import { createHash, timingSafeEqual } from "node:crypto";
import { ErreurDemande } from "./validation.js";

// 32 caractères 0-9 a-f (128 bits au hasard)
export function lireIdentifiant(valeur: unknown): string {
  if (typeof valeur !== "string" || !/^[0-9a-f]{32}$/.test(valeur)) {
    throw new ErreurDemande("L'identifiant de sauvegarde n'est pas valide.");
  }
  return valeur;
}

// 64 caractères 0-9 a-f (256 bits au hasard)
export function lireSecret(valeur: unknown): string {
  if (typeof valeur !== "string" || !/^[0-9a-f]{64}$/.test(valeur)) {
    throw new ErreurDemande("Le secret de sauvegarde n'est pas valide.");
  }
  return valeur;
}

// L'empreinte (SHA-256) : 64 caractères. Le même secret donne toujours la même empreinte.
export function calculerEmpreinte(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

// Compare le secret reçu avec l'empreinte rangée.
// timingSafeEqual prend toujours le même temps : impossible de deviner l'empreinte en mesurant le temps de réponse.
export function secretCorrespond(secret: string, empreinteRangee: string): boolean {
  const a = Buffer.from(calculerEmpreinte(secret), "hex");
  const b = Buffer.from(empreinteRangee, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}