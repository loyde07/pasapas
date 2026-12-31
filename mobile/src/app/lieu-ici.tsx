import * as Location from "expo-location";
import { permissionPosition } from "../api/position";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { adresseDepuisPosition, ADRESSE_INCONNUE } from "../api/adresses";
import { consentPosition } from "../reglages";
import BoutonMicro from "../composants/BoutonMicro";
import EcranDoublon from "../composants/EcranDoublon";
import { Champ, dire, EcranBase, Etiquette, GrosBouton, Message, PastilleImage } from "../composants/Ui";
import { IMAGES_LIEUX, ImageLieu } from "../constantes/images";
import { ajouterLieu, Lieu, NouveauLieu, supprimerLieu, trouverDoublon } from "../db/lieux";
import { voixDisponible } from "../voix/ecoute";

export default function LieuIci() {
  const [nom, setNom] = useState("");
  const [choix, setChoix] = useState<ImageLieu | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [attente, setAttente] = useState<{ nouveau: NouveauLieu; ancien: Lieu } | null>(null);

  function choisir(image: ImageLieu) {
    setMessage("");
    if (choix?.id === image.id) {
      setChoix(null); // on retouche l'image choisie : on l'enlève
      dire("Pas d'image.");
      return;
    }
    setChoix(image);
    dire(image.nom);
  }

  async function sauver(n: NouveauLieu, aSupprimer: Lieu | null) {
    if (aSupprimer) await supprimerLieu(aSupprimer.id);
    await ajouterLieu(n.nom, n.adresse, n.latitude, n.longitude, n.icone);
    dire("Lieu enregistré : " + n.nom);
    router.navigate("/lieux");
  }

  async function enregistrer() {
    // Le nom écrit ou dit passe avant ; sinon on prend le nom de l'image
    const nomFinal = nom.trim() !== "" ? nom.trim() : choix?.nom ?? "";
    if (nomFinal === "") {
      setMessage("Choisissez une image ou donnez un nom");
      dire("Choisissez une image, ou donnez un nom.");
      return;
    }
    setEnCours(true);
    try {
      const permission = await permissionPosition();
      if (permission.status !== "granted") {
        if (consentPosition() !== "oui") {
          // l'utilisateur n'a pas donné (ou a retiré) son accord dans l'appli
          setMessage("Il faut votre accord pour la position");
          dire("Pour enregistrer l'endroit où vous êtes, j'ai besoin de votre position. Touchez l'engrenage en haut de l'écran, puis Réglages, pour donner votre accord.");
        } else {
          setMessage("Le téléphone refuse la position");
          dire("Le téléphone refuse la position. Touchez l'engrenage en haut de l'écran, puis Réglages du téléphone, pour l'autoriser.");
        }
        setEnCours(false);
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const adresse =
        (await adresseDepuisPosition({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })) ?? ADRESSE_INCONNUE;
      const nouveau: NouveauLieu = {
        nom: nomFinal,
        adresse,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        icone: choix ? choix.id : null,
      };
      const ancien = await trouverDoublon(nouveau.nom);
      if (ancien) {
        setAttente({ nouveau, ancien });
      } else {
        await sauver(nouveau, null);
      }
    } catch {
      setMessage("Il y a eu un problème. Réessayez.");
    }
    setEnCours(false);
  }

  if (attente) {
    return (
      <EcranDoublon
        ancien={attente.ancien}
        onRemplacer={() => sauver(attente.nouveau, attente.ancien)}
        onGarderLesDeux={() => sauver(attente.nouveau, null)}
        onAnnuler={() => {
          setAttente(null);
          dire("D'accord, je n'enregistre rien.");
        }}
      />
    );
  }

  return (
    <EcranBase
      phrase="Je suis ici"
      voix={
        (voixDisponible
          ? "Choisissez une image, ou dites le nom du lieu."
          : "Choisissez une image, ou écrivez le nom du lieu.") + " Puis touchez le bouton vert."
      }
      sansBarre
      bas={
        <GrosBouton
          icone="my-location"
          texte="Enregistrer ici"
          ton="vert"
          haut={76}
          pointe
          charge={enCours}
          confirmer={
            nom.trim() !== "" || choix
              ? "Bouton vert. Si vous touchez encore, j'enregistre l'endroit où vous êtes en ce moment, sous le nom " + (nom.trim() !== "" ? nom.trim() : choix?.nom) + "."
              : undefined
          }
          onPress={enregistrer}
        />
      }
    >
      <Etiquette texte="Quelle image ?" icone="image" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10, justifyContent: "space-between" }}>
        {IMAGES_LIEUX.map((i) => (
          <PastilleImage key={i.id} icone={i.symbole} nom={i.nom} fond={i.fond} trait={i.trait} choisi={choix?.id === i.id} onPress={() => choisir(i)} />
        ))}
      </View>

      <Etiquette texte="Nom du lieu" icone="edit" />
      <Champ valeur={nom} onChange={(t) => { setNom(t); setMessage(""); }} placeholder="Maison" icone="edit" />
      <BoutonMicro
        petit="Dire le nom"
        invite="Dites le nom du lieu."
        onTexte={(dit) => {
          setNom(dit);
          setMessage("");
          dire("Le nom est : " + dit);
        }}
      />
      <Message texte={message} />
    </EcranBase>
  );
}