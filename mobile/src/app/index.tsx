import { router, Stack, useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { couleursDuLieu, symboleDuLieu } from "../constantes/images";
import { Lieu, listerLieux } from "../db/lieux";
import { EcranBase, GrosBouton, Icone, TuileLieu, direPuisAgir } from "../composants/Ui";
import { autorisationsFaites, optionsVoix, tutoFait } from "../reglages";
import { COULEURS } from "../theme";

function dire(texte: string) {
  Speech.stop();
  speakFr(texte, { ...optionsVoix() });
}

export default function Accueil() {
  const [lieux, setLieux] = useState<Lieu[]>([]);

  // Première ouverture : tutoriel (US-101), puis autorisations (US-102)
  useEffect(() => {
    if (!tutoFait()) router.replace("/bienvenue");
    else if (!autorisationsFaites()) router.replace("/autorisations");
  }, []);

  useFocusEffect(
    useCallback(() => {
      listerLieux().then((l) => setLieux(l.slice(0, 4)));
    }, [])
  );

  const voix =
    "Bonjour ! Où allez-vous ? " +
    (lieux.length > 0
      ? "Touchez un dessin pour y aller. Touchez le petit haut-parleur pour entendre le nom du lieu. Ou touchez le grand bouton rond avec le micro, en bas, et dites où vous voulez aller. "
      : "Vous n'avez pas encore de lieu. Touchez Autres lieux pour en ajouter. ") +
    "Le bouton rouge en bas, c'est pour de l'aide.";

  return (
    <EcranBase phrase="Où allez-vous ?" voix={voix} retour={false}>
      <Stack.Screen options={{ headerShown: false }} />

      {lieux.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
          {lieux.map((l) => {
            const c = couleursDuLieu(l.icone);
            return (
              <TuileLieu
                key={l.id}
                icone={symboleDuLieu(l.icone)}
                nom={l.nom}
                fond={c.fond}
                trait={c.trait}
                onEcouter={() => dire(l.nom)}
                onPress={() => router.push({ pathname: "/trajet", params: { id: String(l.id) } })}
              />
            );
          })}
        </View>
      )}

      {lieux.length === 0 && (
        <GrosBouton
          icone="add"
          texte="Ajouter un lieu"
          ton="vert"
          pointe
          haut={84}
          confirmer="Bouton vert, ajouter un lieu. Si vous touchez encore, vous enregistrez un nouvel endroit, par exemple votre maison."
          onPress={() => router.push("/ajouter-lieu")}
        />
      )}

      <GrosBouton
        icone="travel-explore"
        texte="Autres lieux"
        ton="contour"
        haut={64}
        confirmer="Bouton Autres lieux. Si vous touchez encore, vous voyez tous vos lieux enregistrés, et vous pouvez en ajouter."
        onPress={() => router.push("/lieux")}
      />

      <Pressable onPress={() => router.push("/test-suivi")} style={{ alignSelf: "center", padding: 12 }}>
        <Text style={{ color: COULEURS.gris, fontSize: 14 }}>Test (développeuse)</Text>
      </Pressable>
    </EcranBase>
  );
}