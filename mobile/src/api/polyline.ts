// Transitous donne les tracés sous forme de texte compressé (« polyline », précision 6).
// Cette fonction le transforme en liste de points (latitude, longitude).
export type PointGeo = { latitude: number; longitude: number };

export function decoderTrace(texte: string, precision: number = 6): PointGeo[] {
  const facteur = Math.pow(10, precision);
  const points: PointGeo[] = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  function lireNombre(): number {
    let resultat = 0;
    let decalage = 0;
    let octet: number;
    do {
      octet = texte.charCodeAt(index++) - 63;
      resultat |= (octet & 0x1f) << decalage;
      decalage += 5;
    } while (octet >= 0x20);
    return resultat & 1 ? ~(resultat >> 1) : resultat >> 1;
  }

  while (index < texte.length) {
    lat += lireNombre();
    lon += lireNombre();
    points.push({ latitude: lat / facteur, longitude: lon / facteur });
  }
  return points;
}