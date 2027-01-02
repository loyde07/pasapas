// Dessine un QR code à l'écran avec de simples rectangles (pas de bibliothèque de dessin).
//
// La bibliothèque « qrcode » calcule la grille : une grille de carrés noirs et blancs.
// Ici, on dessine seulement les carrés noirs. Pour garder peu de rectangles,
// on regroupe les carrés noirs qui se suivent sur une même ligne en un seul rectangle.
import { useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import * as QRCode from "qrcode";

// Marge blanche autour du QR (4 carrés) : sans elle, certains lecteurs n'arrivent pas à le lire.
const MARGE = 4;

type Rectangle = { ligne: number; debut: number; longueur: number };

function calculer(texte: string): { taille: number; rectangles: Rectangle[] } {
  // « M » = le QR reste lisible même s'il est un peu abîmé ou sale
  const qr = QRCode.create(texte, { errorCorrectionLevel: "M" });
  const taille = qr.modules.size;
  const rectangles: Rectangle[] = [];
  for (let ligne = 0; ligne < taille; ligne++) {
    let debut = -1;
    for (let col = 0; col <= taille; col++) {
      const noir = col < taille && qr.modules.get(ligne, col) === 1;
      if (noir && debut === -1) debut = col;
      if (!noir && debut !== -1) {
        rectangles.push({ ligne, debut, longueur: col - debut });
        debut = -1;
      }
    }
  }
  return { taille, rectangles };
}

export function AfficheQr(props: { texte: string }) {
  const { width } = useWindowDimensions();
  const { taille, rectangles } = useMemo(() => calculer(props.texte), [props.texte]);

  // Un carré fait un nombre entier de pixels : le dessin reste net.
  const carre = Math.max(2, Math.floor(Math.min(width - 32, 340) / (taille + 2 * MARGE)));
  const cote = carre * (taille + 2 * MARGE);

  return (
    <View
      accessible
      accessibilityLabel="Code QR de votre sauvegarde"
      style={{ width: cote, height: cote, backgroundColor: "#FFFFFF", alignSelf: "center" }}
    >
      {rectangles.map((r, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            left: (MARGE + r.debut) * carre,
            top: (MARGE + r.ligne) * carre,
            width: r.longueur * carre,
            height: carre,
            backgroundColor: "#000000",
          }}
        />
      ))}
    </View>
  );
}