import { nettoyerRecherche } from "./noms";

export type Position = {
  latitude: number;
  longitude: number;
};

export type Resultat = {
  libelle: string;
  latitude: number;
  longitude: number;
  distanceKm: number | null;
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

export function texteDistance(km: number | null): string {
  if (km === null) return "";
  if (km < 1) {
    return "à " + Math.max(50, Math.round((km * 1000) / 50) * 50) + " mètres";
  }
  const arrondi = km < 10 ? km.toFixed(1).replace(".", ",") : String(Math.round(km));
  return "à " + arrondi + " kilomètres";
}

// Combien de lieux on propose au maximum.
const NOMBRE_PROPOSE = 5;

// On cherche d'abord tout près (≈ 7 km), puis plus loin (≈ 22 km), puis encore plus loin (≈ 67 km).
// Ce sont des degrés de latitude : 1 degré ≈ 111 km.
const RAYONS_DEGRES = [0.06, 0.2, 0.6];

async function demanderNominatim(
  texte: string,
  position?: Position,
  rayon?: number
): Promise<any[]> {
  let url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=be&q=" +
    encodeURIComponent(texte);

  if (position && rayon !== undefined) {
    // En Belgique, 1 degré de longitude est plus court que 1 degré de latitude (environ 1,6 fois)
    const dLon = rayon * 1.6;
    const gauche = position.longitude - dLon;
    const droite = position.longitude + dLon;
    const haut = position.latitude + rayon;
    const bas = position.latitude - rayon;
    // bounded=1 : on ne garde QUE ce qui est dans la zone. limit=40 : on en prend beaucoup,
    // puis on garde les plus proches nous-mêmes.
    url += `&viewbox=${gauche},${haut},${droite},${bas}&bounded=1&limit=40`;
  } else {
    url += "&limit=" + NOMBRE_PROPOSE;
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
  return reponse.json();
}

function convertirResultats(donnees: any[], position?: Position): Resultat[] {
  const resultats: Resultat[] = [];
  for (const d of donnees) {
    const lieu = { latitude: parseFloat(d.lat), longitude: parseFloat(d.lon) };
    const libelle = String(d.display_name).split(", ").slice(0, 3).join(", ");
    // Même texte et presque au même endroit : on ne le propose qu'une fois
    const doublon = resultats.some(
      (r) =>
        r.libelle === libelle &&
        distanceKm(lieu, { latitude: r.latitude, longitude: r.longitude }) < 0.1
    );
    if (doublon) continue;
    resultats.push({
      libelle,
      latitude: lieu.latitude,
      longitude: lieu.longitude,
      distanceKm: position ? distanceKm(position, lieu) : null,
    });
  }
  if (position) {
    resultats.sort((r1, r2) => (r1.distanceKm ?? 0) - (r2.distanceKm ?? 0));
  }
  return resultats;
}

// Recherche « tolérante aux fautes » (Photon, fait pour OpenStreetMap).
// Elle sert quand la recherche normale ne trouve rien : « rue Capouillez » trouve « rue Capouillet ».
// Zone de la Belgique : ouest, sud, est, nord
const BELGIQUE = "2.5,49.45,6.45,51.55";

function libelleDePhoton(p: any): string {
  const rue = p.street ? p.street + (p.housenumber ? " " + p.housenumber : "") : null;
  const ville = p.city ?? p.town ?? p.locality ?? p.district ?? p.county ?? null;
  const parties: string[] = [];
  for (const x of [p.name, rue, ville]) {
    if (x && !parties.includes(x)) parties.push(x);
  }
  return parties.join(", ");
}

// Les fautes arrivent surtout à la fin du dernier mot (« guillemet » au lieu de « Guillemins »).
// Photon accepte un mot incomplet : on essaie donc aussi sans les 2 ou 3 dernières lettres.
export function variantesSansFin(texte: string): string[] {
  const mots = texte.trim().split(" ");
  const dernier = mots.pop() ?? "";
  const variantes: string[] = [];
  for (const coupe of [2, 3]) {
    if (dernier.length - coupe >= 4) {
      variantes.push([...mots, dernier.slice(0, dernier.length - coupe)].join(" "));
    }
  }
  return variantes;
}

async function demanderPhoton(texte: string, position?: Position): Promise<Resultat[]> {
  let url =
    "https://photon.komoot.io/api/?limit=10&lang=fr&bbox=" + BELGIQUE + "&q=" + encodeURIComponent(texte);
  // La position sert à préférer les lieux proches, mais on cherche dans toute la Belgique
  if (position) url += `&lat=${position.latitude}&lon=${position.longitude}`;

  const reponse = await fetch(url, { headers: { "User-Agent": "TFE-assistance-transports/0.1" } });
  if (!reponse.ok) return [];
  const donnees: any = await reponse.json();
  const lignes: any[] = Array.isArray(donnees?.features) ? donnees.features : [];

  const brut = lignes
    .filter((f) => f?.properties?.countrycode === undefined || f.properties.countrycode === "BE")
    .map((f) => ({
      lat: String(f.geometry.coordinates[1]),
      lon: String(f.geometry.coordinates[0]),
      display_name: libelleDePhoton(f.properties),
    }))
    .filter((d) => d.display_name !== "");
  return convertirResultats(brut, position);
}

async function chercherAvecFautes(texte: string, position?: Position): Promise<Resultat[]> {
  for (const essai of [texte, ...variantesSansFin(texte)]) {
    const liste = await demanderPhoton(essai, position);
    if (liste.length > 0) return liste;
  }
  return [];
}

// Cherche un lieu ou une adresse. Les résultats sont classés du plus proche au plus loin.
export async function chercherAdresses(
  texte: string,
  position?: Position
): Promise<Resultat[]> {
  texte = nettoyerRecherche(texte);
  if (!position) {
    const liste = convertirResultats(await demanderNominatim(texte), undefined);
    if (liste.length > 0) return liste.slice(0, NOMBRE_PROPOSE);
    return (await chercherAvecFautes(texte, undefined)).slice(0, NOMBRE_PROPOSE);
  }

  // On élargit la zone petit à petit jusqu'à avoir assez de lieux
  let trouves: Resultat[] = [];
  for (const rayon of RAYONS_DEGRES) {
    const liste = convertirResultats(await demanderNominatim(texte, position, rayon), position);
    if (liste.length > 0) trouves = liste;
    if (liste.length >= 3) break;
  }

  // Rien dans les environs (par exemple une adresse dans une autre ville) : recherche partout en Belgique
  if (trouves.length === 0) {
    trouves = convertirResultats(await demanderNominatim(texte), position);
  }

  // Toujours rien : peut-être une faute d'orthographe (« Capouillez » au lieu de « Capouillet »)
  if (trouves.length === 0) {
    try {
      trouves = await chercherAvecFautes(texte, position);
    } catch {
      trouves = [];
    }
  }

  return trouves.slice(0, NOMBRE_PROPOSE);
}

// Texte enregistré quand on ne connaît pas encore l'adresse d'un lieu.
export const ADRESSE_INCONNUE = "Position enregistrée sur place";

// Transforme la réponse de Nominatim (recherche inversée) en une adresse courte :
// « Rue Xhavée 12, 4800 Verviers ».
export function libelleAdresse(d: any): string | null {
  if (!d) return null;
  const a = d.address;
  if (a && a.road) {
    const rue = a.road + (a.house_number ? " " + a.house_number : "");
    const ville = a.city ?? a.town ?? a.village ?? a.municipality ?? "";
    const fin = [a.postcode, ville].filter((x) => x).join(" ");
    return fin ? rue + ", " + fin : rue;
  }
  if (d.display_name) return String(d.display_name).split(", ").slice(0, 3).join(", ");
  return null;
}

// Retrouve l'adresse d'un endroit à partir de sa position. Renvoie null si impossible.
export async function adresseDepuisPosition(p: Position): Promise<string | null> {
  try {
    const url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1" +
      `&lat=${p.latitude}&lon=${p.longitude}`;
    const reponse = await fetch(url, {
      headers: {
        "User-Agent": "TFE-assistance-transports/0.1",
        "Accept-Language": "fr",
      },
    });
    if (!reponse.ok) return null;
    return libelleAdresse(await reponse.json());
  } catch {
    return null;
  }
}

// L'adresse comme on la dit à voix haute : sans le code postal (« 4800 » se lirait quatre mille huit cents).
export function adresseParlee(adresse: string): string {
  return adresse.replace(/\b\d{4}\s+/g, "");
}