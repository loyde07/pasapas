import * as SQLite from "expo-sqlite";

export type Contact = { id: number; nom: string; telephone: string; icone: string };

export const MAX_CONTACTS = 3;

// Les images proposées pour reconnaître une personne sans savoir lire.
// (Ce sont des noms de dessins ; les anciens contacts enregistrés avec un emoji restent lisibles.)
export const ICONES = ["femme", "homme", "grand-mere", "grand-pere", "fille", "garcon", "soignant", "maison", "association", "coeur"];

// Ouvre la base et crée la table si elle n'existe pas encore.
async function ouvrirBase() {
  const db = await SQLite.openDatabaseAsync("pasapas.db");
  await db.execAsync(
    "CREATE TABLE IF NOT EXISTS contacts_confiance (" +
      "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
      "nom TEXT NOT NULL, " +
      "telephone TEXT NOT NULL, " +
      "icone TEXT NOT NULL DEFAULT 'coeur');"
  );
  // Pour les anciennes tables sans image : on ajoute la colonne (sinon l'erreur est ignorée).
  try {
    await db.execAsync("ALTER TABLE contacts_confiance ADD COLUMN icone TEXT NOT NULL DEFAULT 'coeur'");
  } catch {
    // la colonne existe déjà : rien à faire
  }
  return db;
}

// On garde seulement les chiffres et le « + » du début.
export function nettoyerNumero(texte: string): string {
  const garde = texte.replace(/[^\d+]/g, "");
  return garde.startsWith("+") ? "+" + garde.slice(1).replace(/\+/g, "") : garde.replace(/\+/g, "");
}

export function numeroValide(texte: string): boolean {
  return nettoyerNumero(texte).replace("+", "").length >= 8;
}

export async function listerContacts(): Promise<Contact[]> {
  const db = await ouvrirBase();
  return db.getAllAsync<Contact>(
    "SELECT id, nom, telephone, icone FROM contacts_confiance ORDER BY id"
  );
}

// Renvoie false si on a déjà 3 personnes.
export async function ajouterContact(
  nom: string,
  telephone: string,
  icone: string
): Promise<boolean> {
  const db = await ouvrirBase();
  const ligne = await db.getFirstAsync<{ total: number }>(
    "SELECT COUNT(*) AS total FROM contacts_confiance"
  );
  if ((ligne?.total ?? 0) >= MAX_CONTACTS) return false;
  await db.runAsync(
    "INSERT INTO contacts_confiance (nom, telephone, icone) VALUES (?, ?, ?)",
    nom.trim(),
    nettoyerNumero(telephone),
    icone
  );
  return true;
}

export async function modifierContact(
  id: number,
  nom: string,
  telephone: string,
  icone: string
): Promise<void> {
  const db = await ouvrirBase();
  await db.runAsync(
    "UPDATE contacts_confiance SET nom = ?, telephone = ?, icone = ? WHERE id = ?",
    nom.trim(),
    nettoyerNumero(telephone),
    icone,
    id
  );
}

export async function supprimerContact(id: number): Promise<void> {
  const db = await ouvrirBase();
  await db.runAsync("DELETE FROM contacts_confiance WHERE id = ?", id);
}

// Un numéro dit à voix haute : « zéro quatre sept zéro 12 34 56 » → « 0470123456 ».
const CHIFFRES_DITS: Record<string, string> = {
  zero: "0", zéro: "0", un: "1", une: "1", deux: "2", trois: "3", quatre: "4",
  cinq: "5", six: "6", sept: "7", huit: "8", neuf: "9", plus: "+",
};
export function numeroParle(texte: string): string {
  const morceaux = texte
    .toLowerCase()
    .replace(/[,.;]/g, " ")
    .split(/\s+/)
    .map((m) => CHIFFRES_DITS[m] ?? m);
  return nettoyerNumero(morceaux.join(""));
}

// Pour lire un numéro chiffre par chiffre à la voix : « 0470 » → « 0 4 7 0 ».
export function numeroLu(numero: string): string {
  return numero.replace("+", "plus ").split("").join(" ").replace(/\s+/g, " ").trim();
}