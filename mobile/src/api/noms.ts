// Pour savoir si deux noms de lieux sont « les mêmes » :
// on ignore les majuscules, les accents et les espaces en trop.
export function nomSimple(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function memeNom(a: string, b: string): boolean {
  const x = nomSimple(a);
  return x !== "" && x === nomSimple(b);
}

const CHIFFRES: Record<string, string> = {
  un: "1", une: "1", deux: "2", trois: "3", quatre: "4", cinq: "5", six: "6", sept: "7",
  huit: "8", neuf: "9", dix: "10", onze: "11", douze: "12", treize: "13", quatorze: "14",
  quinze: "15", seize: "16", "dix-sept": "17", "dix-huit": "18", "dix-neuf": "19", vingt: "20",
};

// Nettoie ce que la personne a dit (ou écrit) avant de chercher l'adresse :
// « rue de la gare numéro 12 Verviers » → « rue de la gare 12 Verviers ».
export function nettoyerRecherche(texte: string): string {
  let t = texte.trim().replace(/\s+/g, " ");
  // « numéro », « numero », « n° », « no » suivis d'un chiffre ou d'un nombre en lettres
  const mots = Object.keys(CHIFFRES).sort((a, b) => b.length - a.length).join("|");
  t = t.replace(
    new RegExp("\\b(?:num[ée]ro|n°|nº|n\\s?°|no)\\s+(" + mots + ")\\b", "gi"),
    (_m, mot: string) => CHIFFRES[mot.toLowerCase()]
  );
  t = t.replace(/\b(?:num[ée]ro|n°|nº|n\s?°|no)\.?\s*(?=\d)/gi, "");
  // « numéro » tout seul, sans rien après : on l'enlève
  t = t.replace(/\bnum[ée]ro\b/gi, "");
  return t.replace(/\s+/g, " ").trim();
}