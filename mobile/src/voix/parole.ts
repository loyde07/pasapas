// Tout ce que l'application dit passe par ici : le texte est d'abord « préparé » pour que la voix
// du téléphone le prononce mieux, puis lu à la vitesse et au volume choisis dans Réglages.
import * as Speech from "expo-speech";

// ── Mots que la voix prononce mal : à gauche ce qu'on écrit, à droite ce qu'on lui fait dire.
// Tu peux ajouter des lignes ici. Astuce : écris le mot « comme on le prononce ».
const MOTS: [RegExp, string][] = [
  [/\b112\b/g, "cent douze"],
  [/\bSMS\b/g, "S M S"],
  [/\bGPS\b/g, "G P S"],
  [/\bSNCB\b/g, "S N C B"],
  [/\bSTIB\b/g, "S T I B"],
  [/\bTEC\b/g, "T E C"],
  [/\bOK\b/g, "d'accord"],
  [/\bDe Lijn\b/g, "de laïne"],
  [/\bNavo\b/g, "Navo"],
];

export function pourLaVoix(texte: string): string {
  let t = texte;
  for (const [motif, remplace] of MOTS) t = t.replace(motif, remplace);
  t = t
    .replace(/(\d{1,2})\s?[h:]\s?(\d{2})/g, "$1 heures $2") // 14:35 → 14 heures 35
    .replace(/(\d+)\s?km\b/g, "$1 kilomètres")
    .replace(/(\d+)\s?m\b/g, "$1 mètres")
    .replace(/(\d+)\s?min\b/g, "$1 minutes")
    .replace(/[«»"“”]/g, "") // guillemets : la voix les lit parfois de façon étrange
    .replace(/[()]/g, ",")
    .replace(/[·—–]/g, ",")
    .replace(/…/g, ".")
    .replace(/\n+/g, ". ")
    .replace(/\s{2,}/g, " ");
  return t;
}

// Comme Speech.speak, mais avec le texte préparé.
export function speakFr(texte: string, options?: Speech.SpeechOptions) {
  Speech.speak(pourLaVoix(texte), options);
}