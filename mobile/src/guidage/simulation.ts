import { decoderTrace, PointGeo } from "../api/polyline";
import { distanceMetres, Mesure } from "./detection";
import type { Trajet } from "../api/itineraire";
// Générateur de nombres « au hasard » mais toujours pareil (pour des tests répétables)
function graine(n: number) {
  let a = n;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Options = {
  seed?: number;
  bruit?: number; // écart-type du bruit GPS en mètres
  attente?: number; // secondes d'attente à l'arrêt avant un véhicule
  rater?: boolean; // on reste dans le véhicule après l'arrêt
  aberrations?: number; // nombre de points GPS complètement faux
};

export type Echantillon = { mesure: Mesure; indexEtapeReelle: number; vraiePosition: PointGeo };

function decaler(p: PointGeo, mNord: number, mEst: number): PointGeo {
  return {
    latitude: p.latitude + mNord / 111320,
    longitude: p.longitude + mEst / (111320 * Math.cos((p.latitude * Math.PI) / 180)),
  };
}

// Fait « marcher » un faux voyageur le long du trajet, une mesure toutes les 5 secondes.
export function simuler(trajet: Trajet, options: Options = {}): Echantillon[] {
  const hasard = graine(options.seed ?? 1);
  const bruit = options.bruit ?? 5;
  const gauss = () => Math.sqrt(-2 * Math.log(hasard() + 1e-9)) * Math.cos(2 * Math.PI * hasard());
  const resultat: Echantillon[] = [];
  let instant = Date.UTC(2026, 11, 26, 7, 0, 0);
  const PAS = 5; // secondes

  function ajouter(vraie: PointGeo, indexEtape: number) {
    const bruite = decaler(vraie, gauss() * bruit, gauss() * bruit);
    resultat.push({
      mesure: { latitude: bruite.latitude, longitude: bruite.longitude, instant, precision: 8 },
      indexEtapeReelle: indexEtape,
      vraiePosition: vraie,
    });
    instant += PAS * 1000;
  }

  let arret = false;
  trajet.etapes.forEach((etape, index) => {
    if (arret) return;
    let points: PointGeo[] = etape.trace ? decoderTrace(etape.trace) : [];
    if (points.length < 2) {
      points = [
        { latitude: etape.depuisLat, longitude: etape.depuisLon },
        { latitude: etape.versLat, longitude: etape.versLon },
      ];
    }
    // distances cumulées le long du tracé
    const cumul: number[] = [0];
    for (let i = 1; i < points.length; i++) {
      cumul.push(cumul[i - 1] + distanceMetres(points[i - 1], points[i]));
    }
    const total = cumul[cumul.length - 1];

    function positionA(d: number): PointGeo {
      if (d <= 0) return points[0];
      if (d >= total) {
        // on dépasse la fin : on prolonge dans la même direction
        const a = points[points.length - 2];
        const b = points[points.length - 1];
        const longueur = Math.max(1, distanceMetres(a, b));
        const reste = d - total;
        const nord = ((b.latitude - a.latitude) * 111320) / longueur;
        const est =
          ((b.longitude - a.longitude) * 111320 * Math.cos((b.latitude * Math.PI) / 180)) / longueur;
        return decaler(b, nord * reste, est * reste);
      }
      let i = 1;
      while (cumul[i] < d) i++;
      const t = (d - cumul[i - 1]) / Math.max(0.001, cumul[i] - cumul[i - 1]);
      return {
        latitude: points[i - 1].latitude + (points[i].latitude - points[i - 1].latitude) * t,
        longitude: points[i - 1].longitude + (points[i].longitude - points[i - 1].longitude) * t,
      };
    }

    if (etape.type === "marche") {
      let d = 0;
      while (d < total) {
        ajouter(positionA(d), index);
        d += 1.4 * PAS;
      }
      ajouter(positionA(total), index);
    } else {
      // attente à l'arrêt
      const attente = options.attente ?? 120;
      for (let s = 0; s < attente; s += PAS) ajouter(positionA(0), index);
      // trajet dans le véhicule      // trajet dans le véhicule, avec une pause à chaque arrêt intermédiaire
      const vmax = etape.type === "train" ? 22 : 8;
      const decel = etape.type === "train" ? 500 : 150; // distance de freinage avant un arrêt
      // position de chaque arrêt intermédiaire le long du tracé
      const arretsD = etape.arrets.map((a) => {
        let meilleur = 0;
        let dMin = Infinity;
        points.forEach((p, i) => {
          const dist = distanceMetres(p, a);
          if (dist < dMin) {
            dMin = dist;
            meilleur = i;
          }
        });
        return cumul[meilleur];
      });
      let d = 0;
      let v = 1;
      let prochain = 0;
      const fin = options.rater ? total + 3000 : total;
      while (d < fin) {
        const cible = prochain < arretsD.length ? arretsD[prochain] : options.rater ? Infinity : total;
        const reste = cible - d;
        const vVoulue = reste < decel ? 1 + ((vmax - 1) * Math.max(reste, 0)) / decel : vmax;
        v = Math.min(vVoulue, v + 2 * PAS); // accélération douce
        d += v * PAS;
        if (prochain < arretsD.length && d >= cible - 3) {
          // arrêt intermédiaire : on s'arrête 30 secondes
          d = cible;
          for (let k = 0; k < 6; k++) ajouter(positionA(d), index);
          prochain += 1;
          v = 1;
          continue;
        }
        ajouter(positionA(Math.min(d, fin)), index);
      }
      if (options.rater) arret = true; // on ne descend jamais : la simulation s'arrête là
    }
  });

  // quelques mesures complètement fausses (mauvais point GPS)
  const n = options.aberrations ?? 0;
  for (let k = 0; k < n; k++) {
    const i = 3 + Math.floor(hasard() * (resultat.length - 6));
    const faux = decaler(resultat[i].vraiePosition, 400, 300);
    resultat[i].mesure.latitude = faux.latitude;
    resultat[i].mesure.longitude = faux.longitude;
  }
  return resultat;
}