// Identité de la sauvegarde : un identifiant et un secret, tirés au hasard.
//
// À quoi ça sert ?
// - L'identifiant dit au serveur « c'est ma sauvegarde » (comme le numéro d'une boîte).
// - Le secret prouve que c'est bien moi (comme la clé de la boîte).
// Il n'y a ni nom, ni e-mail, ni mot de passe à retenir.
//
// Où c'est rangé ?
// Dans le coffre du téléphone (expo-secure-store). Le coffre est chiffré par Android.
// Le secret n'est JAMAIS écrit dans la base SQLite, ni dans un journal, ni envoyé ailleurs
// que dans l'en-tête « x-secret » de nos demandes au serveur.
//
// Les formats sont les mêmes que sur le serveur (server/src/secret.ts) :
// - identifiant = 32 caractères hexadécimaux (128 bits)
// - secret      = 64 caractères hexadécimaux (256 bits)
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

export type Identite = {
  identifiant: string;
  secret: string;
};

// Les noms des deux cases du coffre (lettres, chiffres et _ seulement).
const CLE_IDENTIFIANT = "navo_identifiant";
const CLE_SECRET = "navo_secret";

const FORMAT_IDENTIFIANT = /^[0-9a-f]{32}$/;
const FORMAT_SECRET = /^[0-9a-f]{64}$/;

// Transforme des octets en texte hexadécimal. Exemple : [255, 1] devient "ff01".
function versHex(octets: Uint8Array): string {
  return Array.from(octets, (o) => o.toString(16).padStart(2, "0")).join("");
}

// Vrai si l'identifiant et le secret ont la bonne forme.
export function identiteValide(identifiant: string, secret: string): boolean {
  return FORMAT_IDENTIFIANT.test(identifiant) && FORMAT_SECRET.test(secret);
}

// Lit l'identité rangée dans le coffre. Renvoie null s'il n'y en a pas
// (ou si ce qu'il y a est abîmé : dans ce cas on fait comme s'il n'y avait rien).
export async function lireIdentite(): Promise<Identite | null> {
  const identifiant = await SecureStore.getItemAsync(CLE_IDENTIFIANT);
  const secret = await SecureStore.getItemAsync(CLE_SECRET);
  if (identifiant === null || secret === null) return null;
  if (!identiteValide(identifiant, secret)) return null;
  return { identifiant, secret };
}

// Range une identité dans le coffre.
// Sert aussi à « retrouver mes données » : on y met l'identité lue dans le QR code.
export async function enregistrerIdentite(identite: Identite): Promise<void> {
  if (!identiteValide(identite.identifiant, identite.secret)) {
    throw new Error("Identité invalide.");
  }
  await SecureStore.setItemAsync(CLE_IDENTIFIANT, identite.identifiant);
  await SecureStore.setItemAsync(CLE_SECRET, identite.secret);
}

// Donne l'identité de ce téléphone. Si elle n'existe pas encore, on la fabrique.
// À appeler seulement APRÈS que la personne a dit oui à la sauvegarde (consentement).
export async function obtenirOuCreerIdentite(): Promise<Identite> {
  const existante = await lireIdentite();
  if (existante !== null) return existante;

  // getRandomBytes donne de vrais octets aléatoires du système (pas Math.random).
  const identite: Identite = {
    identifiant: versHex(Crypto.getRandomBytes(16)), // 16 octets = 32 caractères
    secret: versHex(Crypto.getRandomBytes(32)), // 32 octets = 64 caractères
  };
  await enregistrerIdentite(identite);
  return identite;
}

// Efface l'identité de ce téléphone (après avoir supprimé la sauvegarde sur le serveur).
export async function oublierIdentite(): Promise<void> {
  await SecureStore.deleteItemAsync(CLE_IDENTIFIANT);
  await SecureStore.deleteItemAsync(CLE_SECRET);
}