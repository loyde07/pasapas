import { useCallback, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { optionsVoix } from "../reglages";
import {
  ICONES,
  nettoyerNumero,
  MAX_CONTACTS,
  ajouterContact,
  listerContacts,
  modifierContact,
  numeroLu,
  numeroValide,
  supprimerContact,
  type Contact,
} from "../db/contact";
import BoutonMicro from "../composants/BoutonMicro";
import { BoutonEcouter, Champ, EcranBase, Etiquette, GrandRond, GrosBouton, Icone, Message, PastilleImage } from "../composants/Ui";
import { IMAGES_PROCHES, imageDuProche } from "../composants/pictos";
import { COULEURS } from "../theme";

function dire(texte: string) {
  Speech.stop();
  speakFr(texte, { ...optionsVoix() });
}

export default function EcranContact() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [charge, setCharge] = useState(false);
  const [edition, setEdition] = useState(false);
  const [idEnCours, setIdEnCours] = useState<number | null>(null); // null = nouvelle personne
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [icone, setIcone] = useState(ICONES[0]);
  const [message, setMessage] = useState("");

  async function recharger() {
    const liste = await listerContacts();
    setContacts(liste);
    setEdition(liste.length === 0);
    setIdEnCours(null);
    setNom("");
    setTelephone("");
    setIcone(ICONES[0]);
    setMessage("");
    setCharge(true);
  }

  useFocusEffect(
    useCallback(() => {
      recharger();
    }, [])
  );

  function nouvelle() {
    setIdEnCours(null);
    setNom("");
    setTelephone("");
    setIcone(ICONES[0]);
    setEdition(true);
  }

  function changer(c: Contact) {
    setIdEnCours(c.id);
    setNom(c.nom);
    setTelephone(c.telephone);
    setIcone(imageDuProche(c.icone).id);
    setEdition(true);
  }

  async function sauver() {
    if (nom.trim().length === 0 || !numeroValide(telephone)) {
      setMessage("Écrivez un prénom et un numéro de téléphone.");
      dire("Écrivez un prénom et un numéro de téléphone.");
      return;
    }
    if (idEnCours === null) {
      const ok = await ajouterContact(nom, telephone, icone);
      if (!ok) {
        setMessage("C'est complet : 3 personnes au maximum.");
        dire("C'est complet. Vous pouvez garder trois personnes au maximum.");
        return;
      }
    } else {
      await modifierContact(idEnCours, nom, telephone, icone);
    }
    await recharger();
  }

  function appeler(c: Contact) {
    dire("J'appelle " + c.nom);
    Linking.openURL("tel:" + c.telephone);
  }

  async function effacer(c: Contact) {
    await supprimerContact(c.id);
    dire(c.nom + " est enlevé.");
    await recharger();
  }

  if (!charge) return <View style={{ flex: 1, backgroundColor: COULEURS.fond }} />;

  const voix = edition
    ? "Choisissez une image. Dites ou écrivez le prénom, puis écrivez le numéro de téléphone. Ensuite, touchez le bouton vert pour enregistrer."
    : "Voici vos proches. Touchez le petit haut-parleur pour entendre un prénom. Touchez le téléphone vert pour appeler.";

  return (
    <EcranBase phrase="Mes proches" voix={voix}>
      {edition ? (
        <View style={{ gap: 14 }}>
          <Etiquette texte="Quelle image ?" icone="image" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10, justifyContent: "space-between" }}>
            {IMAGES_PROCHES.map((i) => (
              <PastilleImage
                key={i.id}
                icone={i.symbole}
                nom={i.nom}
                fond={i.fond}
                trait={i.trait}
                choisi={i.id === icone}
                onPress={() => {
                  setIcone(i.id);
                  dire(i.nom);
                }}
              />
            ))}
          </View>

          <Etiquette texte="Prénom" icone="person" />
          <BoutonMicro
            petit="Dire le prénom"
            invite="Dites le prénom de la personne."
            onTexte={(dit) => {
              const p = dit.trim().charAt(0).toUpperCase() + dit.trim().slice(1);
              setNom(p);
              dire("Le prénom est : " + p);
            }}
          />
          <Champ valeur={nom} onChange={setNom} placeholder="Ex : Maman" icone="edit" />
          <Etiquette texte="Numéro de téléphone" icone="call" />
          <Champ valeur={telephone} onChange={setTelephone} placeholder="Ex : 0470 12 34 56" icone="dialpad" clavier="phone-pad" />
          <Message texte={message} />
          <GrosBouton
            icone="check"
            texte="Enregistrer"
            ton="vert"
            haut={72}
            confirmer={
              nom.trim() !== "" && numeroValide(telephone)
                ? "Bouton vert, enregistrer. Si vous touchez encore, j'enregistre " + nom.trim() + ", numéro " + numeroLu(nettoyerNumero(telephone)) + "."
                : "Bouton vert, enregistrer. Il manque le prénom ou le numéro."
            }
            onPress={sauver}
          />
          {contacts.length > 0 && (
            <GrosBouton icone="close" texte="Annuler" ton="contour" onPress={recharger} />
          )}
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {contacts.map((c) => (
            <View
              key={c.id}
              style={{
                backgroundColor: COULEURS.blanc,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: COULEURS.ligne,
                padding: 12,
                gap: 10,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <GrandRond icone={imageDuProche(c.icone).symbole} fond={imageDuProche(c.icone).fond} trait={imageDuProche(c.icone).trait} taille={64} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 26, fontWeight: "700", color: COULEURS.encre }} numberOfLines={1}>
                    {c.nom}
                  </Text>
                  <Text style={{ fontSize: 15, color: COULEURS.gris }}>{c.telephone}</Text>
                </View>
                <BoutonEcouter libelle={"Écouter : " + c.nom} onPress={() => dire(c.nom)} />
                <Pressable
                  onPress={() => appeler(c)}
                  accessibilityRole="button"
                  accessibilityLabel={"Appeler " + c.nom}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 12,
                    backgroundColor: COULEURS.vert,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icone nom="call" taille={32} couleur={COULEURS.blanc} />
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <GrosBouton
                  flex
                  haut={60}
                  icone="edit"
                  texte="Modifier"
                  ton="contour"
                  confirmer={"Bouton Modifier. Si vous touchez encore, vous pouvez changer l'image, le prénom ou le numéro de " + c.nom + "."}
                  onPress={() => changer(c)}
                />
                <GrosBouton
                  flex
                  haut={60}
                  icone="delete"
                  texte="Supprimer"
                  ton="contour"
                  confirmer={"Bouton Supprimer. Si vous touchez encore, j'enlève " + c.nom + " pour toujours. Vous ne pourrez pas le retrouver."}
                  onPress={() => effacer(c)}
                />
              </View>
            </View>
          ))}

          {contacts.length < MAX_CONTACTS && (
            <GrosBouton icone="add" texte="Ajouter un proche" ton="contour" confirmer="Bouton Ajouter un proche. Si vous touchez encore, vous ajoutez une personne de confiance." onPress={nouvelle} />
          )}
        </View>
      )}
    </EcranBase>
  );
}