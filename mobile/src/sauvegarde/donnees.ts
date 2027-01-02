// Fait le lien entre la base du téléphone (lieux, proches) et ce qu'on envoie au serveur.
//
// - lireDonneesLocales : lit ce qu'il y a sur le téléphone, prêt à être envoyé.
// - remplacerDonneesLocales : après « retrouver mes données », remplace ce qu'il y a sur le téléphone.
//
// On réutilise les fonctions qui existent déjà (db/lieux.ts et db/contact.ts) : pas de nouveau SQL.
//
// Ce qui n'est PAS sauvegardé : les réglages (voix, position, tutoriel). Ils restent propres à chaque téléphone.
import { ajouterContact, listerContacts, supprimerContact } from "../db/contact";
import { ajouterLieu, listerLieux, supprimerLieu } from "../db/lieux";
import { ErreurSauvegarde, type DonneesSauvegarde } from "./serveur";

// Lit les lieux et les proches du téléphone, sans les numéros internes (id) : le serveur n'en a pas besoin.
export async function lireDonneesLocales(): Promise<DonneesSauvegarde> {
  const lieux = await listerLieux();
  const contacts = await listerContacts();
  return {
    lieux: lieux.map((l) => ({
      nom: l.nom,
      adresse: l.adresse,
      latitude: l.latitude,
      longitude: l.longitude,
      icone: l.icone ?? null,
    })),
    contacts: contacts.map((c) => ({
      nom: c.nom,
      telephone: c.telephone,
      icone: c.icone,
    })),
  };
}

// Combien il y a de lieux et de proches sur le téléphone (pour l'écran : « 7 lieux, 2 proches »).
export async function compterDonneesLocales(): Promise<{ lieux: number; contacts: number }> {
  const d = await lireDonneesLocales();
  return { lieux: d.lieux.length, contacts: d.contacts.length };
}

// Vérifie les données reçues AVANT de toucher au téléphone.
// Si quelque chose est bizarre, on s'arrête : la personne garde ce qu'elle a.
function verifier(d: DonneesSauvegarde): void {
  const erreur = new ErreurSauvegarde("serveur", "La sauvegarde reçue est abîmée. Vos données n'ont pas été changées.");
  for (const l of d.lieux) {
    if (typeof l.nom !== "string" || typeof l.adresse !== "string") throw erreur;
    if (typeof l.latitude !== "number" || typeof l.longitude !== "number") throw erreur;
    if (l.icone !== null && typeof l.icone !== "string") throw erreur;
  }
  for (const c of d.contacts) {
    if (typeof c.nom !== "string" || typeof c.telephone !== "string" || typeof c.icone !== "string") throw erreur;
  }
}

// Remplace les lieux et les proches du téléphone par ceux de la sauvegarde.
// Ordre : 1) on vérifie, 2) on efface l'ancien, 3) on ajoute le nouveau.
export async function remplacerDonneesLocales(d: DonneesSauvegarde): Promise<void> {
  verifier(d);

  for (const l of await listerLieux()) await supprimerLieu(l.id);
  for (const c of await listerContacts()) await supprimerContact(c.id);

  for (const l of d.lieux) await ajouterLieu(l.nom, l.adresse, l.latitude, l.longitude, l.icone);
  for (const c of d.contacts) await ajouterContact(c.nom, c.telephone, c.icone);
}