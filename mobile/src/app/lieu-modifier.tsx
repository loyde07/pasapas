import * as Location from "expo-location";
import { permissionPosition } from "../api/position";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { ADRESSE_INCONNUE, adresseParlee, chercherAdresses, Position, Resultat } from "../api/adresses";
import BoutonMicro from "../composants/BoutonMicro";
import EcranDoublon from "../composants/EcranDoublon";
import { Champ, dire, EcranBase, Etiquette, EtatPlein, GrosBouton, LigneChoix, Message, PastilleImage } from "../composants/Ui";
import { IMAGES_LIEUX } from "../constantes/images";
import { Lieu, modifierLieu, NouveauLieu, supprimerLieu, trouverDoublon, trouverLieu } from "../db/lieux";

async function positionDuTelephone(): Promise<Position | undefined> {
  try {
    const permission = await permissionPosition();
    if (permission.status !== "granted") return undefined;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: p.coords.latitude, longitude: p.coords.longitude };
  } catch {
    return undefined;
  }
}

export default function LieuModifier() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [lieu, setLieu] = useState<Lieu | null>(null);
  const [nom, setNom] = useState("");
  const [imageId, setImageId] = useState<string | null>(null);
  const [adresse, setAdresse] = useState("");
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [attente, setAttente] = useState<{ nouveau: NouveauLieu; ancien: Lieu } | null>(null);

  useEffect(() => {
    trouverLieu(Number(id)).then((l) => {
      if (!l) return;
      setLieu(l);
      setNom(l.nom);
      setImageId(l.icone);
      setAdresse(l.adresse === ADRESSE_INCONNUE ? "" : l.adresse);
    });
  }, [id]);

  // « voix » = l'adresse dite à voix haute ; « autres » = les autres façons dont le téléphone l'a comprise
  async function chercher(voix?: string, autres: string[] = []) {
    const recherche = voix ?? adresse;
    if (recherche.trim() === "") {
      setMessage("Écrivez une adresse");
      return;
    }
    setEnCours(true);
    setMessage("");
    setChoisi(null);
    setResultats(null);
    try {
      const position = await positionDuTelephone();
      let liste = await chercherAdresses(recherche, position);
      if (voix !== undefined && liste.length === 0) {
        for (const autre of autres) {
          liste = await chercherAdresses(autre, position);
          if (liste.length > 0) break;
        }
      }
      setResultats(liste);
      if (liste.length === 0) {
        setMessage("Adresse introuvable. Essayez avec la rue et la ville.");
        dire("Aucun lieu trouvé.");
      } else if (voix !== undefined) {
        setChoisi(liste[0]);
        dire(
          "J'ai trouvé " + liste.length + (liste.length > 1 ? " adresses" : " adresse") +
            ". La première est : " + adresseParlee(liste[0].libelle) +
            ". Touchez celle qui convient, puis le bouton vert."
        );
      } else {
        dire(liste.length === 1 ? "J'ai trouvé un lieu. Touchez pour l'écouter." : "J'ai trouvé " + liste.length + " lieux. Touchez pour les écouter.");
      }
    } catch {
      setMessage("Il y a eu un problème. Vérifiez la connexion.");
    }
    setEnCours(false);
  }

  // aSupprimer = l'autre lieu qui porte le même nom (si on choisit de le remplacer)
  async function sauver(n: NouveauLieu, aSupprimer: Lieu | null) {
    if (lieu === null) return;
    if (aSupprimer) await supprimerLieu(aSupprimer.id);
    await modifierLieu(lieu.id, n.nom, n.adresse, n.latitude, n.longitude, n.icone);
    dire("C'est enregistré.");
    router.back();
  }

  async function enregistrer() {
    if (lieu === null) return;
    const image = IMAGES_LIEUX.find((i) => i.id === imageId);
    const nomFinal = nom.trim() !== "" ? nom.trim() : image?.nom ?? "";
    if (nomFinal === "") {
      setMessage("Écrivez un nom ou choisissez une image");
      dire("Écrivez un nom ou choisissez une image.");
      return;
    }
    // L'adresse écrite a changé mais n'a pas été cherchée puis choisie : on ne l'enregistre pas sans la confirmer
    const adresseAvant = lieu.adresse === ADRESSE_INCONNUE ? "" : lieu.adresse;
    if (choisi === null && adresse.trim() !== adresseAvant.trim()) {
      setMessage("Touchez Chercher cette adresse");
      dire("Vous avez changé l'adresse. Touchez le bouton Chercher cette adresse, puis choisissez la bonne.");
      return;
    }
    // Si on n'a pas choisi de nouvelle adresse, on garde l'ancienne
    const libelle = choisi ? choisi.libelle : lieu.adresse;
    const lat = choisi ? choisi.latitude : lieu.latitude;
    const lon = choisi ? choisi.longitude : lieu.longitude;
    try {
      const nouveau: NouveauLieu = { nom: nomFinal, adresse: libelle, latitude: lat, longitude: lon, icone: imageId };
      const ancien = await trouverDoublon(nomFinal, lieu.id);
      if (ancien) setAttente({ nouveau, ancien });
      else await sauver(nouveau, null);
    } catch {
      setMessage("Il y a eu un problème. Réessayez.");
    }
  }

  if (lieu === null) {
    return (
      <EcranBase phrase="Modifier" voix="Un instant." sansBarre muet>
        <EtatPlein icone="edit" titre="" tourne />
      </EcranBase>
    );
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
      phrase="Modifier"
      voix="Vous pouvez changer l'image, le nom ou l'adresse. Quand c'est bon, touchez le bouton vert."
      sansBarre
      bas={
        <GrosBouton
          icone="check"
          texte="Enregistrer"
          ton="vert"
          haut={76}
          pointe
          confirmer={
            "Bouton vert. Si vous touchez encore, j'enregistre les changements du lieu " +
            (nom.trim() !== "" ? nom.trim() : lieu.nom) +
            "." +
            (choisi ? " La nouvelle adresse est : " + adresseParlee(choisi.libelle) + "." : "")
          }
          onPress={enregistrer}
        />
      }
    >
      <Etiquette texte="Quelle image ?" icone="image" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10, justifyContent: "space-between" }}>
        {IMAGES_LIEUX.map((i) => (
          <PastilleImage key={i.id} icone={i.symbole} nom={i.nom} fond={i.fond} trait={i.trait} choisi={imageId === i.id} onPress={() => { if (imageId === i.id) { setImageId(null); dire("Pas d'image."); } else { setImageId(i.id); dire(i.nom); } }} />
        ))}
      </View>

      <Etiquette texte="Nom du lieu" icone="edit" />
      <Champ valeur={nom} onChange={setNom} placeholder="Maison" icone="edit" />
      <BoutonMicro petit="Dire le nom" invite="Dites le nouveau nom du lieu." onTexte={(dit) => { setNom(dit); dire("Le nom est : " + dit); }} />

      <Etiquette texte="Adresse" icone="place" />
      <Champ valeur={adresse} onChange={(t) => { setAdresse(t); setChoisi(null); }} placeholder="Rue, numéro, ville" icone="place" onValider={() => chercher()} />
      <BoutonMicro petit="Dire l'adresse" invite="Dites la nouvelle adresse. Par exemple : rue de la gare, Verviers." onTexte={(dit, autres) => { setAdresse(dit); chercher(dit, autres); }} />
      <GrosBouton icone="search" texte="Chercher cette adresse" ton="contour" haut={64} charge={enCours} onPress={() => chercher()} />
      <Message texte={message} />

      {resultats?.map((r, i) => (
        <LigneChoix key={i} icone="place" titre={r.libelle} choisi={choisi === r} onPress={() => { setChoisi(r); dire(r.libelle); }} />
      ))}
    </EcranBase>
  );
}