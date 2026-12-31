// Pour tester un trajet à une autre heure que « maintenant ».
// Laisse undefined pour utiliser l'heure actuelle.
// Exemple : new Date("2026-12-26T07:00:00Z") = demain 8 h 00 (heure belge)
export const HEURE_TEST: Date | undefined = undefined;

// Adresse du serveur Navo (la passerelle vers Transitous, Nominatim et Photon).
// L'appli ne parle JAMAIS directement à ces services : elle parle seulement à ce serveur.
// On donne l'adresse au lancement ou à la fabrication de l'APK :
//   EXPO_PUBLIC_SERVEUR_URL=https://… (voir server/README.md)
// Si elle manque, l'appli n'envoie rien nulle part : elle affiche une erreur.
export function urlServeur(): string {
  const brut = process.env.EXPO_PUBLIC_SERVEUR_URL;
  const url = brut ? brut.trim().replace(/\/+$/, "") : "";
  if (url === "") {
    throw new Error("Le serveur n'est pas réglé (EXPO_PUBLIC_SERVEUR_URL manque).");
  }
  return url;
}

// Les positions envoyées au serveur sont arrondies à 5 décimales (environ 1 mètre) :
// c'est assez précis pour un itinéraire, et on envoie le minimum de données.
export function coordonnee(n: number): string {
  return n.toFixed(5);
}