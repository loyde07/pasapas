// Lit un QR code avec la caméra (sur le NOUVEAU téléphone, pour « retrouver mes données »).
//
// Ce composant fait seulement trois choses :
// 1) demander l'autorisation d'utiliser la caméra (si elle n'est pas encore donnée),
// 2) montrer la caméra dans un carré,
// 3) dire à l'écran quel texte il a lu (props.onLu). C'est l'écran qui décide quoi en faire.
//
// Aucune image n'est enregistrée ni envoyée : la caméra sert seulement à lire le code.
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRef } from "react";
import { Linking, Text, View } from "react-native";
import { GrosBouton } from "../composants/Ui";
import { COULEURS } from "../theme";

export function ScanQr(props: { onLu: (texte: string) => void; onAnnuler: () => void }) {
  const [permission, demander] = useCameraPermissions();
  // Pour ne pas traiter dix fois le même code : la caméra le voit plusieurs fois par seconde.
  const occupe = useRef(false);

  function quandLu(texte: string) {
    if (occupe.current) return;
    occupe.current = true;
    props.onLu(texte);
    // Au bout de 2 secondes, on accepte de lire un autre code (si le premier n'était pas le bon).
    setTimeout(() => {
      occupe.current = false;
    }, 2000);
  }

  const annuler = <GrosBouton icone="close" texte="Annuler" ton="contour" haut={72} onPress={props.onAnnuler} />;

  // On ne sait pas encore si la caméra est autorisée
  if (permission === null) {
    return <Text style={{ fontSize: 18, color: COULEURS.encre }}>Un instant…</Text>;
  }

  // Pas d'autorisation : on explique, puis on propose de la donner
  if (!permission.granted) {
    return (
      <View style={{ gap: 14 }}>
        <Text style={{ fontSize: 20, color: COULEURS.encre }}>
          Pour lire le code, Navo a besoin de la caméra. Elle ne prend aucune photo.
        </Text>
        {permission.canAskAgain ? (
          <GrosBouton
            icone="photo-camera"
            texte="Autoriser la caméra"
            ton="vert"
            haut={72}
            confirmer="Bouton vert. Si vous touchez encore, le téléphone vous demande si Navo peut utiliser la caméra. Elle sert seulement à lire le code."
            onPress={() => {
              demander();
            }}
          />
        ) : (
          <GrosBouton
            icone="settings"
            texte="Réglages du téléphone"
            ton="accent"
            haut={72}
            confirmer="Si vous touchez encore, vous ouvrez les réglages du téléphone. Autorisez la caméra pour Navo, puis revenez."
            onPress={() => Linking.openSettings()}
          />
        )}
        {annuler}
      </View>
    );
  }

  // Caméra autorisée : on la montre dans un carré
  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          height: 320,
          borderRadius: 12,
          overflow: "hidden",
          borderWidth: 4,
          borderColor: COULEURS.accent,
        }}
      >
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={(resultat) => quandLu(resultat.data)}
        />
      </View>
      <Text style={{ fontSize: 20, color: COULEURS.encre }}>Placez le code dans le carré.</Text>
      {annuler}
    </View>
  );
}