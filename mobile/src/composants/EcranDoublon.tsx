import { Pressable, Text, View } from "react-native";
import { couleursDuLieu, symboleDuLieu } from "../constantes/images";
import { Lieu } from "../db/lieux";
import { COULEURS } from "../theme";
import { dire, EcranBase, GrandRond, GrosBouton, Icone } from "./Ui";

type Props = {
  ancien: Lieu; // le lieu qui existe déjà
  onRemplacer: () => void;
  onGarderLesDeux: () => void;
  onAnnuler: () => void;
};

// Écran affiché quand on enregistre un lieu qui a le même nom qu'un lieu déjà présent.
export default function EcranDoublon({ ancien, onRemplacer, onGarderLesDeux, onAnnuler }: Props) {
  const c = couleursDuLieu(ancien.icone);
  const phrase =
    "Vous avez déjà un lieu qui s'appelle " + ancien.nom + ". Que voulez-vous faire ? " +
    "Le bouton bleu remplace l'ancien lieu. Le bouton vert garde les deux. Le bouton blanc annule.";

  return (
    <EcranBase
      phrase="Déjà là !"
      voix={phrase}
      sansBarre
      bas={
        <View style={{ gap: 10 }}>
          <GrosBouton icone="swap-horiz" texte="Remplacer l'ancien" ton="accent" confirmer={"Bouton bleu. Si vous touchez encore, j'efface l'ancien lieu " + ancien.nom + ", et je le remplace par le nouveau."} onPress={onRemplacer} />
          <GrosBouton icone="add" texte="Garder les deux" ton="vert" confirmer={"Bouton vert. Si vous touchez encore, je garde l'ancien lieu et j'enregistre aussi le nouveau. Vous aurez deux lieux avec le nom " + ancien.nom + "."} onPress={onGarderLesDeux} />
          <GrosBouton icone="close" texte="Annuler" ton="contour" onPress={onAnnuler} />
        </View>
      }
    >
      <Pressable
        onPress={() => dire(phrase)}
        accessibilityRole="button"
        accessibilityLabel="Écouter"
        style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, borderRadius: 12, backgroundColor: c.fond, padding: 20 }}
      >
        <GrandRond icone={symboleDuLieu(ancien.icone)} fond="rgba(255,255,255,0.78)" trait={c.trait} taille={140} />
        <Text style={{ fontSize: 34, fontWeight: "700", color: COULEURS.encre }}>{ancien.nom}</Text>
        <Text style={{ fontSize: 18, fontWeight: "700", color: COULEURS.gris }}>Ce lieu existe déjà.</Text>
        <Icone nom="volume-up" taille={30} couleur={c.trait} />
      </Pressable>
    </EcranBase>
  );
}