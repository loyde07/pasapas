// Les dessins qu'on peut associer à un lieu.
// « symbole » = le nom du pictogramme (bibliothèque Material Icons).
// « fond » et « trait » = les deux couleurs pastel du lieu (la carte et le dessin).
export type ImageLieu = {
  id: string;
  emoji: string;
  symbole: string;
  nom: string;
  fond: string;
  trait: string;
};

export const IMAGES_LIEUX: ImageLieu[] = [
  { id: "maison", emoji: "🏠", symbole: "home", nom: "Maison", fond: "#FFE3D8", trait: "#D8643A" },
  { id: "medecin", emoji: "🩺", symbole: "medical-services", nom: "Médecin", fond: "#DFF3D9", trait: "#2F8A58" },
  { id: "travail", emoji: "💼", symbole: "work", nom: "Travail", fond: "#DCF1FA", trait: "#2F86AE" },
  { id: "magasin", emoji: "🛒", symbole: "shopping-bag", nom: "Magasin", fond: "#FFF0CF", trait: "#B7791F" },
  { id: "hopital", emoji: "🏥", symbole: "local-hospital", nom: "Hôpital", fond: "#FBE1F2", trait: "#B83B8A" },
  { id: "ecole", emoji: "🏫", symbole: "school", nom: "École", fond: "#E4EEF8", trait: "#3F7DBF" },
  { id: "pharmacie", emoji: "💊", symbole: "medication", nom: "Pharmacie", fond: "#DDF4F1", trait: "#1F8A80" },
  { id: "famille", emoji: "👨‍👩‍👧", symbole: "group", nom: "Famille", fond: "#FBE1F2", trait: "#B83B8A" },
  { id: "gare", emoji: "🚆", symbole: "train", nom: "Gare", fond: "#E4EEF8", trait: "#3F7DBF" },
  { id: "banque", emoji: "🏦", symbole: "account-balance", nom: "Banque", fond: "#DFF3D9", trait: "#2F8A58" },
  { id: "poste", emoji: "📮", symbole: "local-post-office", nom: "Poste", fond: "#FFE3D8", trait: "#D8643A" },
  { id: "restaurant", emoji: "🍽️", symbole: "restaurant", nom: "Restaurant", fond: "#FFF0CF", trait: "#B7791F" },
  { id: "parc", emoji: "🌳", symbole: "park", nom: "Parc", fond: "#DFF3D9", trait: "#2F8A58" },
  { id: "coiffeur", emoji: "💈", symbole: "content-cut", nom: "Coiffeur", fond: "#FBE1F2", trait: "#B83B8A" },
  { id: "autre", emoji: "⭐", symbole: "location-on", nom: "Autre lieu", fond: "#EDF1F6", trait: "#5F6B80" },
];

export function trouverImage(id: string | null): ImageLieu | undefined {
  return IMAGES_LIEUX.find((i) => i.id === id);
}

// Le pictogramme d'un lieu (un point sur la carte si le lieu n'a pas de dessin)
export function symboleDuLieu(id: string | null): string {
  return trouverImage(id)?.symbole ?? "location-on";
}

// Les deux couleurs d'un lieu (gris-violet si le lieu n'a pas de dessin)
export function couleursDuLieu(id: string | null): { fond: string; trait: string } {
  const i = trouverImage(id) ?? IMAGES_LIEUX[IMAGES_LIEUX.length - 1];
  return { fond: i.fond, trait: i.trait };
}