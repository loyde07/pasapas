import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { listerContacts, type Contact } from "../db/contact";
import { dire, EcranBase, EtatPlein, GrandRond, GrosBouton, Icone, Message } from "../composants/Ui";
import { imageDuProche } from "../composants/pictos";
import { COULEURS } from "../theme";

// « Qui appeler ? » : un grand bouton par proche, et le 112 en rouge.
export default function EcranAide() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [charge, setCharge] = useState(false);
  const [message, setMessage] = useState("");
  const [confirme112, setConfirme112] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setConfirme112(false);
      listerContacts().then((l) => {
        setContacts(l);
        setCharge(true);
      });
    }, [])
  );

  function appeler(c: Contact) {
    dire("J'appelle " + c.nom);
    Linking.openURL("tel:" + c.telephone);
  }

  // Le partage de la position n'est pas encore prêt (prévu dans une version suivante).
  function envoyerPosition() {
    const texte = "Cette fonction n'est pas encore prête. Pour l'instant, appelez votre proche.";
    setMessage("Pas encore prêt : bientôt.");
    dire(texte);
  }

  const voix = confirme112
    ? "Voulez-vous appeler le 112 ? Pour appeler, touchez le grand bouton rouge, puis touchez encore. Pour annuler, touchez le bouton blanc, puis touchez encore."
    : contacts.length === 0
    ? "Vous n'avez pas encore de proche. Touchez le bouton vert pour en ajouter un. Le bouton rouge appelle le 112, en cas de danger."
    : "Qui voulez-vous appeler ? Touchez le prénom d'un proche pour l'appeler. Le bouton rouge appelle le 112, en cas de danger.";

  // ─────────── Confirmation du 112 ───────────
  if (confirme112) {
    return (
      <EcranBase
        phrase="Appeler le 112 ?"
        voix={voix}
        sansBarre
        bas={
          <View style={{ gap: 10 }}>
            <GrosBouton
              icone="sos"
              texte="Oui, appeler le 112"
              ton="rouge"
              haut={84}
              pointe
              confirmer="Bouton rouge, appeler le 112. Si vous touchez encore, j'appelle les secours maintenant."
              onPress={() => Linking.openURL("tel:112")}
            />
            <GrosBouton
              icone="close"
              texte="Non"
              ton="contour"
              confirmer="Bouton blanc, non. Si vous touchez encore, je n'appelle pas le 112 et je reviens en arrière."
              onPress={() => setConfirme112(false)}
            />
          </View>
        }
      >
        <EtatPlein icone="sos" fond="#FFE3E3" trait={COULEURS.rouge} titre="Danger : ambulance, police, pompiers" />
      </EcranBase>
    );
  }

  return (
    <EcranBase
      phrase="Qui appeler ?"
      voix={voix}
      sansBarre
      bas={
        <View style={{ gap: 10 }}>
          <GrosBouton direct icone="sos" texte="112 · Danger" ton="rouge" haut={76} onPress={() => { setConfirme112(true); dire("Voulez-vous appeler le 112 ?"); }} />
          <GrosBouton
            icone="close"
            texte="Fermer"
            ton="contour"
            confirmer="Bouton Fermer. Si vous touchez encore, je ferme cette page et vous revenez où vous étiez."
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          />
        </View>
      }
    >
      <Message texte={message} />

      {charge && contacts.length === 0 && (
        <>
          <EtatPlein icone="group" titre="Aucun proche" detail="Ajoutez une personne de confiance." />
          <GrosBouton icone="add" texte="Ajouter un proche" ton="vert" haut={76} pointe onPress={() => router.push("/contact")} />
        </>
      )}

      {contacts.map((c) => {
        const image = imageDuProche(c.icone);
        return (
          <View key={c.id} style={{ borderRadius: 12, backgroundColor: COULEURS.vert, padding: 14, gap: 12 }}>
            <Pressable
              onPress={() => appeler(c)}
              accessibilityRole="button"
              accessibilityLabel={"Appeler " + c.nom}
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              <GrandRond icone={image.symbole} fond="rgba(255,255,255,0.9)" trait={image.trait} taille={84} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 32, fontWeight: "700", color: COULEURS.blanc }} numberOfLines={1}>{c.nom}</Text>
                <Text style={{ fontSize: 16, fontWeight: "700", color: "rgba(255,255,255,0.85)" }}>Toucher pour appeler</Text>
              </View>
              <Icone nom="call" taille={44} couleur={COULEURS.blanc} />
            </Pressable>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={() => dire(c.nom)}
                accessibilityRole="button"
                accessibilityLabel={"Écouter : " + c.nom}
                style={{ flex: 1, height: 52, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.2)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
              >
                <Icone nom="volume-up" taille={26} couleur={COULEURS.blanc} />
                <Text style={{ color: COULEURS.blanc, fontSize: 17, fontWeight: "700" }}>Écouter</Text>
              </Pressable>
              <Pressable
                onPress={() => envoyerPosition()}
                                accessibilityRole="button"
                accessibilityLabel={"Envoyer ma position à " + c.nom}
                style={{ flex: 2, height: 52, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.2)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: 0.6 }}
              >
                <Icone nom="my-location" taille={26} couleur={COULEURS.blanc} />
                <Text style={{ color: COULEURS.blanc, fontSize: 17, fontWeight: "700" }}>Envoyer ma position · bientôt</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </EcranBase>
  );
}