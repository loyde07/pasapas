import type { TypeEtape } from "../api/itineraire";

// Les dessins de l'application viennent tous de la même bibliothèque (Material Icons).
// Ici : le pictogramme de chaque sorte d'étape, et la traduction des anciens emojis du guidage.

export function symboleEtape(type: TypeEtape): string {
  if (type === "marche") return "directions-walk";
  if (type === "bus") return "directions-bus";
  if (type === "tram") return "tram";
  if (type === "metro") return "subway";
  if (type === "train") return "train";
  return "airport-shuttle";
}

const DEPUIS_EMOJI: Record<string, string> = {
  "🚶": "directions-walk",
  "🚌": "directions-bus",
  "🚋": "tram",
  "🚇": "subway",
  "🚆": "train",
  "🚐": "airport-shuttle",
  "🎉": "celebration",
  "🎫": "confirmation-number",
  "❗": "error",
  "⬇️": "arrow-downward",
  "🔔": "notifications-active",
  "⚠️": "warning",
  "⬆️": "arrow-upward",
  "⬅️": "turn-left",
  "➡️": "turn-right",
  "↩️": "u-turn-left",
};

export function symboleDepuisEmoji(emoji: string): string {
  return DEPUIS_EMOJI[emoji] ?? "info";
}

// Les images proposées pour reconnaître un proche (on garde aussi les anciens emojis déjà enregistrés).
export const IMAGES_PROCHES: { id: string; symbole: string; nom: string; fond: string; trait: string }[] = [
  { id: "femme", symbole: "woman", nom: "Femme", fond: "#FBE1F2", trait: "#B83B8A" },
  { id: "homme", symbole: "man", nom: "Homme", fond: "#DCF1FA", trait: "#2F86AE" },
  { id: "grand-mere", symbole: "elderly-woman", nom: "Grand-mère", fond: "#E4EEF8", trait: "#3F7DBF" },
  { id: "grand-pere", symbole: "elderly", nom: "Grand-père", fond: "#DDF4F1", trait: "#1F8A80" },
  { id: "fille", symbole: "girl", nom: "Fille", fond: "#FFE3D8", trait: "#D8643A" },
  { id: "garcon", symbole: "boy", nom: "Garçon", fond: "#FFF0CF", trait: "#B7791F" },
  { id: "soignant", symbole: "medical-services", nom: "Soignant", fond: "#DFF3D9", trait: "#2F8A58" },
  { id: "maison", symbole: "home", nom: "Maison", fond: "#FFE3D8", trait: "#D8643A" },
  { id: "association", symbole: "business", nom: "Association", fond: "#E4EEF8", trait: "#3F7DBF" },
  { id: "coeur", symbole: "favorite", nom: "Proche", fond: "#FBE1F2", trait: "#B83B8A" },
];

const ANCIENS: Record<string, string> = {
  "👩": "femme", "👨": "homme", "👵": "grand-mere", "👴": "grand-pere", "👧": "fille",
  "👦": "garcon", "🧑‍⚕️": "soignant", "🏠": "maison", "🏢": "association", "❤️": "coeur",
};

export function imageDuProche(icone: string) {
  const id = ANCIENS[icone] ?? icone;
  return IMAGES_PROCHES.find((i) => i.id === id) ?? IMAGES_PROCHES[IMAGES_PROCHES.length - 1];
}