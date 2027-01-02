// Ce qu'il y a DANS le QR code de la sauvegarde.
//
// Le QR contient l'identifiant et le secret, sous la forme :
//   navo:1:<identifiant>:<secret>
// - « navo » : pour reconnaître que c'est un code Navo (et pas le QR d'une pizzeria).
// - « 1 » : le numéro de version du format. Si on change le format un jour, on mettra 2.
//
// ATTENTION : ce QR contient le secret. Qui le photographie peut retrouver la sauvegarde.
// L'écran doit le dire clairement à la personne.
//
// Ce fichier ne dépend d'aucun module du téléphone : on peut le tester avec Node.
import type { Identite } from "./identite";

const DEBUT = "navo:1:";

// Fabrique le texte à mettre dans le QR.
export function texteDuQr(identite: Identite): string {
  return DEBUT + identite.identifiant + ":" + identite.secret;
}

// Relit le texte d'un QR. Renvoie null si ce n'est pas un code Navo.
// Attention : on vérifie seulement la FORME générale. La longueur et les caractères
// sont vérifiés ensuite par identiteValide() (dans identite.ts).
export function identiteDepuisQr(texte: string): Identite | null {
  if (!texte.startsWith(DEBUT)) return null;
  const parties = texte.slice(DEBUT.length).split(":");
  if (parties.length !== 2) return null;
  return { identifiant: parties[0], secret: parties[1] };
}