import { router, Stack, useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { optionsVoix } from "../reglages";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { couleursDuLieu, symboleDuLieu } from "../constantes/images";
import { Lieu, listerLieux } from "../db/lieux";
import { BoutonEcouter, EcranBase, EtatPlein, GrosBouton, Icone, direPuisAgir } from "../composants/Ui";
import { COULEURS } from "../theme";

function dire(texte: string) {
  Speech.stop();
  speakFr(texte, { ...optionsVoix() });
}

export default function MesLieux() {
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [charge, setCharge] = useState(false); // vrai quand la liste est lue (pour ne pas dire « aucun lieu » trop tôt)

  useFocusEffect(
    useCallback(() => {
      listerLieux().then((l) => {
        setLieux(l);
        setCharge(true);
      });
    }, [])
  );

  const voix =
    lieux.length === 0
      ? "Vous n'avez pas encore de lieu. Touchez le bouton vert pour en ajouter un."
      : "Voici vos lieux. Touchez le petit haut-parleur pour entendre un nom. Touchez un lieu pour voir sa fiche. Le bouton vert, en bas, sert à ajouter un lieu.";

  return (
    <EcranBase phrase="Mes lieux" voix={voix}>
      <Stack.Screen options={{ headerShown: false }} />

      {charge && lieux.length === 0 && <EtatPlein icone="place" fond="#EEF0F4" trait={COULEURS.gris} titre="Aucun lieu enregistré" />}

      {lieux.map((l) => {
        const c = couleursDuLieu(l.icone);
        return (
          <View
            key={l.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              height: 80,
              borderRadius: 10,
              backgroundColor: c.fond,
              paddingLeft: 10,
              paddingRight: 10,
            }}
          >
            <Pressable
              onPress={() => router.push({ pathname: "/lieu-fiche", params: { id: String(l.id) } })}
              accessibilityRole="button"
              accessibilityLabel={"Ouvrir : " + l.nom}
              style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 14, height: "100%" }}
            >
              <View
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 12,
                  backgroundColor: "rgba(255,255,255,0.78)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icone nom={symboleDuLieu(l.icone)} taille={34} couleur={c.trait} />
              </View>
              <Text style={{ flex: 1, fontSize: 23, fontWeight: "700", color: COULEURS.encre }} numberOfLines={1}>
                {l.nom}
              </Text>
            </Pressable>
            <BoutonEcouter libelle={"Écouter : " + l.nom} onPress={() => dire(l.nom)} />
            <Icone nom="chevron-right" taille={26} couleur={COULEURS.gris} />
          </View>
        );
      })}

      <GrosBouton
        icone="add"
        texte="Ajouter un lieu"
        ton="vert"
        haut={72}
        pointe={lieux.length === 0}
        confirmer="Bouton vert, ajouter un lieu. Si vous touchez encore, vous enregistrez un nouvel endroit."
        onPress={() => router.push("/ajouter-lieu")}
      />
    </EcranBase>
  );
}