import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { CarteAction, dire, EcranBase, GrosBouton } from "../composants/Ui";
import { consentPosition } from "../reglages";
import { COULEURS } from "../theme";
import { voixDisponible } from "../voix/ecoute";

const RAISON =
  "Pour enregistrer l'endroit où vous êtes, j'ai besoin de votre position. Vous n'avez pas donné votre accord. Touchez le bouton Donner mon accord.";

// « Ajouter un lieu » : deux grands choix.
// « Je suis ici » n'est disponible que si la personne a donné son accord pour la position (US-102, US-203).
export default function AjouterLieu() {
  const [accord, setAccord] = useState(consentPosition() === "oui");

  // On relit le réglage chaque fois qu'on revient sur cet écran (la personne a pu le changer dans Réglages)
  useFocusEffect(
    useCallback(() => {
      setAccord(consentPosition() === "oui");
    }, [])
  );

  return (
    <EcranBase
      phrase="Ajouter un lieu"
      voix={
        accord
          ? "Ajouter un lieu. Touchez Je suis ici si vous êtes déjà à cet endroit. Sinon, touchez Une autre adresse."
          : "Ajouter un lieu. Le bouton Je suis ici est gris : je n'ai pas votre position. Pour l'utiliser, touchez Donner mon accord. Sinon, touchez Une autre adresse."
      }
      sansBarre
    >
      <View style={{ gap: 14 }}>
        <CarteAction
          icone="my-location"
          titre="Je suis ici"
          fond={accord ? "#FFE3D8" : "#EEF0F4"}
          trait={accord ? "#D8643A" : COULEURS.gris}
          onPress={() => (accord ? router.push("/lieu-ici") : dire(RAISON))}
          onEcouter={() => dire(accord ? "Je suis ici. Pour enregistrer l'endroit où vous êtes." : RAISON)}
        />
        {!accord && (
          <GrosBouton
            icone="check"
            texte="Donner mon accord"
            ton="vert"
            haut={72}
            confirmer="Bouton vert. Si vous touchez encore, vous allez dans les réglages pour autoriser Navo à utiliser votre position."
            onPress={() => router.push("/parametres")}
          />
        )}
        <CarteAction
          icone="search"
          titre="Une autre adresse"
          fond="#DCF1FA"
          trait="#2F86AE"
          onPress={() =>
            router.push(
              voixDisponible
                ? { pathname: "/lieu-adresse", params: { parler: "1" } }
                : { pathname: "/lieu-adresse" }
            )
          }
          onEcouter={() => dire("Une autre adresse. Pour enregistrer un endroit où vous n'êtes pas.")}
        />
      </View>
    </EcranBase>
  );
}