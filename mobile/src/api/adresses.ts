export type Position = {
  latitude: number;
  longitude: number;
};

export type Resultat = {
  libelle: string;
  latitude: number;
  longitude: number;
};

function distanceKm(a: Position, b: Position): number {
  const rayon = 6371;
  const versRadians = (x: number) => (x * Math.PI) / 180;
  const dLat = versRadians(b.latitude - a.latitude);
  const dLon = versRadians(b.longitude - a.longitude);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(versRadians(a.latitude)) *
      Math.cos(versRadians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * rayon * Math.asin(Math.sqrt(x));
}

export async function chercherAdresses(
  texte: string,
  position?: Position
): Promise<Resultat[]> {
  let url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=be&q=" +
    encodeURIComponent(texte);

  if (position) {
    const gauche = position.longitude - 0.3;
    const droite = position.longitude + 0.3;
    const haut = position.latitude + 0.3;
    const bas = position.latitude - 0.3;
    url += `&viewbox=${gauche},${haut},${droite},${bas}`;
  }

  const reponse = await fetch(url, {
    headers: {
      "User-Agent": "TFE-assistance-transports/0.1",
      "Accept-Language": "fr",
    },
  });

  if (!reponse.ok) {
    throw new Error("Nominatim : erreur " + reponse.status);
  }

  const donnees: any[] = await reponse.json();

  let resultats: Resultat[] = donnees.map((d) => ({
    libelle: String(d.display_name).split(", ").slice(0, 3).join(", "),
    latitude: parseFloat(d.lat),
    longitude: parseFloat(d.lon),
  }));

  if (position) {
    resultats.sort((r1, r2) => distanceKm(position, r1) - distanceKm(position, r2));
  }

  return resultats.slice(0, 3);
}