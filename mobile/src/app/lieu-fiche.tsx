import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { adresseDepuisPosition, adresseParlee, ADRESSE_INCONNUE } from "../api/adresses";
import { dire, EcranBase, EtatPlein, GrandRond, GrosBouton, Icone } from "../composants/Ui";
import { couleursDuLieu, symboleDuLieu } from "../constantes/images";
import { Lieu, modifierLieu, supprimerLieu, trouverLieu } from "../db/lieux";
import { COULEURS } from "../theme";

export default function LieuFiche() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [lieu, setLieu] = useState<Lieu | null>(null);
  const [introuvable, setIntrouvable] = useState(false);

  // À chaque fois que l'écran s'affiche (aussi au retour de « Modifier »)
  useFocusEffect(
    useCallback(() => {
      let actif = true;
      async function charger() {
        let l = await trouverLieu(Number(id));
        if (!actif) return;
        if (!l) {
          setIntrouvable(true);
          return;
        }
        // Lieu enregistré avec « Je suis ici » : on cherche son adresse maintenant
        if (l.adresse === ADRESSE_INCONNUE) {
          const trouvee = await adresseDepuisPosition({ latitude: l.latitude, longitude: l.longitude });
          if (trouvee && actif) {
            await modifierLieu(l.id, l.nom, trouvee, l.latitude, l.longitude, l.icone);
            l = await trouverLieu(Number(id));
            if (!l || !actif) return;
          }
        }
        setLieu(l);
      }
      charger();
      return () => {
        actif = false;
      };
    }, [id])
  );

  if (introuvable) {
    return (
      <EcranBase phrase="Mon lieu" voix="Ce lieu n'existe plus." sansBarre>
        <EtatPlein icone="info" titre="Ce lieu n'existe plus" />
        <GrosBouton icone="folder-open" texte="Mes lieux" ton="accent" onPress={() => router.navigate("/lieux")} />
      </EcranBase>
    );
  }
  if (lieu === null) {
    return (
      <EcranBase phrase="Mon lieu" voix="Un instant." sansBarre muet>
        <EtatPlein icone="place" titre="" tourne />
      </EcranBase>
    );
  }

  const c = couleursDuLieu(lieu.icone);
  const inconnue = lieu.adresse === ADRESSE_INCONNUE;
  const parole = lieu.nom + ". " + (inconnue ? "Je ne connais pas encore l'adresse." : adresseParlee(lieu.adresse));

  async function supprimer() {
    if (lieu === null) return;
    await supprimerLieu(lieu.id);
    dire("Lieu supprimé.");
    router.navigate("/lieux");
  }

  return (
    <EcranBase
      phrase="Mon lieu"
      voix={parole + " Le bouton vert vous y emmène. Les deux autres boutons servent à modifier ou à supprimer ce lieu. Touchez un bouton une fois pour entendre ce qu'il fait."}
      sansBarre
      bas={
        <View style={{ gap: 10 }}>
          <GrosBouton
            icone="directions-bus"
            texte="Y aller"
            ton="vert"
            haut={76}
            pointe
            confirmer={"Bouton vert, y aller. Si vous touchez encore, je cherche le trajet pour aller à " + lieu.nom + "."}
            onPress={() => router.push({ pathname: "/trajet", params: { id: String(lieu.id) } })}
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <GrosBouton
              flex
              haut={64}
              icone="edit"
              texte="Modifier"
              ton="contour"
              confirmer={"Bouton Modifier. Si vous touchez encore, vous pouvez changer l'image, le nom ou l'adresse de " + lieu.nom + "."}
              onPress={() => router.push({ pathname: "/lieu-modifier", params: { id: String(lieu.id) } })}
            />
            <GrosBouton
              flex
              haut={64}
              icone="delete"
              texte="Supprimer"
              ton="contour"
              confirmer={"Bouton Supprimer. Si vous touchez encore, je supprime le lieu " + lieu.nom + " pour toujours. Vous ne pourrez pas le retrouver."}
              onPress={supprimer}
            />
          </View>
        </View>
      }
    >
      <View style={{ alignItems: "center", gap: 12, paddingVertical: 20, borderRadius: 12, backgroundColor: c.fond }}>
        <GrandRond icone={symboleDuLieu(lieu.icone)} fond="rgba(255,255,255,0.78)" trait={c.trait} taille={140} />
        <Text style={{ fontSize: 36, fontWeight: "700", color: COULEURS.encre }}>{lieu.nom}</Text>
      </View>

      <Pressable
        onPress={() => dire(parole)}
        accessibilityRole="button"
        accessibilityLabel="Écouter l'adresse"
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 10, backgroundColor: COULEURS.blanc, borderWidth: 2, borderColor: COULEURS.ligne }}
      >
        <GrandRond icone="place" fond={COULEURS.accentPale} trait={COULEURS.accent} taille={52} />
        <Text style={{ flex: 1, fontSize: 20, fontWeight: "700", color: COULEURS.encre }}>
          {inconnue ? "Adresse inconnue" : lieu.adresse}
        </Text>
        <Icone nom="volume-up" taille={30} couleur={COULEURS.accent} />
      </Pressable>
    </EcranBase>
  );
}