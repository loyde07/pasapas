export type ImageLieu = {
  id: string;
  emoji: string;
  nom: string;
};

export const IMAGES_LIEUX: ImageLieu[] = [
  { id: "maison", emoji: "🏠", nom: "Maison" },
  { id: "medecin", emoji: "🩺", nom: "Médecin" },
  { id: "magasin", emoji: "🛒", nom: "Magasin" },
  { id: "famille", emoji: "👨‍👩‍👧", nom: "Famille" },
  { id: "travail", emoji: "💼", nom: "Travail" },
  { id: "autre", emoji: "⭐", nom: "Autre lieu" },
];

export function trouverImage(id: string | null): ImageLieu | undefined {
  return IMAGES_LIEUX.find((i) => i.id === id);
}