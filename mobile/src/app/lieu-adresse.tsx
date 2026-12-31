import * as Location from "expo-location";
import { permissionPosition } from "../api/position";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { chercherAdresses, Position, Resultat, texteDistance } from "../api/adresses";
import BoutonMicro from "../composants/BoutonMicro";
import EcranDoublon from "../composants/EcranDoublon";
import { Champ, dire, EcranBase, Etiquette, GrosBouton, LigneChoix, Message, PastilleImage } from "../composants/Ui";
import { IMAGES_LIEUX, ImageLieu } from "../constantes/images";
import { ajouterLieu, Lieu, NouveauLieu, supprimerLieu, trouverDoublon } from "../db/lieux";
import { parler as parlerEtAttendre } from "../voix/ecoute";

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

export default function LieuAdresse() {
  const { parler } = useLocalSearchParams<{ parler?: string }>();
  const modeVoix = parler === "1";
  const [aConfirmer, setAConfirmer] = useState(false);
  const [lancerAdresse, setLancerAdresse] = useState(0);
  const [nom, setNom] = useState("");
  const [adresse, setAdresse] = useState("");
  const [image, setImage] = useState<ImageLieu | null>(null);
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [attente, setAttente] = useState<{ nouveau: NouveauLieu; ancien: Lieu } | null>(null);

  // Mode « avec ma voix » : on commence par l'image ou le nom, puis l'adresse
  useEffect(() => {
    if (modeVoix) dire("Choisissez une image, ou dites le nom du lieu.");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      // Rien trouvé avec la première façon de comprendre : on essaie les autres
      if (voix !== undefined && liste.length === 0) {
        for (const autre of autres) {
          liste = await chercherAdresses(autre, position);
          if (liste.length > 0) break;
        }
      }
      // Adresse dite à voix haute : on propose la première, à confirmer
      if (voix !== undefined && liste.length > 0) {
        setResultats(liste);
        setChoisi(liste[0]);
        setAConfirmer(true);
        dire(
          "J'ai trouvé " + liste.length + (liste.length > 1 ? " adresses" : " adresse") +
            ". La première est : " + liste[0].libelle + ". Touchez celle qui convient, puis oui."
        );
        setEnCours(false);
        return;
      }
      setResultats(liste);
      if (liste.length === 0) {
        setMessage("Adresse introuvable. Essayez avec la rue et la ville.");
        dire("Aucun lieu trouvé.");
      } else {
        dire(liste.length === 1 ? "J'ai trouvé un lieu. Touchez pour l'écouter." : "J'ai trouvé " + liste.length + " lieux. Touchez pour les écouter.");
      }
    } catch {
      setMessage("Il y a eu un problème. Vérifiez la connexion.");
    }
    setEnCours(false);
  }

  function surAdresseDite(dit: string, autres: string[]) {
    setAdresse(dit);
    chercher(dit, autres);
  }

  async function surNomDit(dit: string) {
    setNom(dit);
    if (modeVoix && choisi === null) {
      // Le nom est donné : on passe à l'adresse
      await parlerEtAttendre("Le nom est : " + dit + ".");
      setLancerAdresse((n) => n + 1);
    } else {
      dire("Le nom est : " + dit);
    }
  }

  async function surImageChoisie(i: ImageLieu) {
    if (image?.id === i.id) {
      setImage(null); // on retouche l'image choisie : on l'enlève
      dire("Pas d'image.");
      return;
    }
    setImage(i);
    if (modeVoix && choisi === null) {
      await parlerEtAttendre(i.nom + ".");
      setLancerAdresse((n) => n + 1);
    } else {
      dire(i.nom);
    }
  }

  function choisirResultat(r: Resultat) {
    setChoisi(r);
    dire(r.libelle + (r.distanceKm !== null ? ", " + texteDistance(r.distanceKm) : ""));
  }

  async function sauver(n: NouveauLieu, aSupprimer: Lieu | null) {
    if (aSupprimer) await supprimerLieu(aSupprimer.id);
    await ajouterLieu(n.nom, n.adresse, n.latitude, n.longitude, n.icone);
    dire("Lieu enregistré : " + n.nom);
    router.navigate("/lieux");
  }

  async function enregistrer() {
    if (choisi === null) return;
    const nomFinal = nom.trim() !== "" ? nom.trim() : image?.nom ?? "";
    if (nomFinal === "") {
      setMessage("Écrivez un nom ou choisissez une image");
      dire("Écrivez un nom ou choisissez une image.");
      return;
    }
    try {
      const nouveau: NouveauLieu = {
        nom: nomFinal,
        adresse: choisi.libelle,
        latitude: choisi.latitude,
        longitude: choisi.longitude,
        icone: image?.id ?? null,
      };
      const ancien = await trouverDoublon(nomFinal);
      if (ancien) setAttente({ nouveau, ancien });
      else await sauver(nouveau, null);
    } catch {
      setMessage("Il y a eu un problème. Réessayez.");
    }
  }

  // ─────────── « C'est bien cette adresse ? » ───────────
  if (aConfirmer && choisi !== null) {
    return (
      <EcranBase
        phrase="C'est là ?"
        voix={"J'ai trouvé " + (resultats?.length ?? 1) + ((resultats?.length ?? 1) > 1 ? " adresses" : " adresse") + ". Touchez celle qui convient, puis le bouton vert."}
        sansBarre
        bas={
          <View style={{ flexDirection: "row", gap: 12 }}>
            <GrosBouton
              flex
              haut={84}
              icone="close"
              texte="Non"
              ton="contour"
              onPress={() => {
                setAConfirmer(false);
                setChoisi(null);
                if (modeVoix) setTimeout(() => setLancerAdresse((n) => n + 1), 500);
                else dire("D'accord. Dites l'adresse encore une fois.");
              }}
            />
            <GrosBouton
              flex
              haut={84}
              icone="check"
              texte="Oui"
              ton="vert"
              pointe
              confirmer={"Bouton vert. Si vous touchez encore, vous dites que c'est la bonne adresse : " + choisi.libelle + "."}
              onPress={() => {
                setAConfirmer(false);
                if (nom.trim() !== "" || image !== null) dire("Parfait. Touchez le bouton vert pour enregistrer.");
                else dire("Bien. Choisissez une image, ou dites le nom du lieu.");
              }}
            />
          </View>
        }
      >
        {resultats?.map((r, i) => (
          <LigneChoix key={i} icone="place" titre={r.libelle} detail={r.distanceKm !== null ? texteDistance(r.distanceKm) : undefined} choisi={choisi === r} onPress={() => choisirResultat(r)} />
        ))}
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
      phrase={modeVoix ? "Ajouter un lieu" : "Une adresse"}
      voix={
        modeVoix
          ? "Choisissez une image, ou dites le nom du lieu. Ensuite, dites l'adresse."
          : "Écrivez le nom du lieu et son adresse. Puis touchez Chercher."
      }
      sansBarre
      bas={
        choisi !== null ? (
          <GrosBouton
            icone="check"
            texte="Enregistrer"
            ton="vert"
            haut={76}
            pointe
            confirmer={
              nom.trim() !== "" || image
                ? "Bouton vert. Si vous touchez encore, j'enregistre le lieu " + (nom.trim() !== "" ? nom.trim() : image?.nom) + ", à l'adresse : " + choisi.libelle + "."
                : undefined
            }
            onPress={enregistrer}
          />
        ) : (
          <GrosBouton icone="search" texte="Chercher" ton="accent" haut={76} charge={enCours} onPress={() => chercher()} />
        )
      }
    >
      <Etiquette texte="Quelle image ?" icone="image" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10, justifyContent: "space-between" }}>
        {IMAGES_LIEUX.map((i) => (
          <PastilleImage key={i.id} icone={i.symbole} nom={i.nom} fond={i.fond} trait={i.trait} choisi={image?.id === i.id} onPress={() => surImageChoisie(i)} />
        ))}
      </View>

      <Etiquette texte="Nom du lieu" icone="edit" />
      <Champ valeur={nom} onChange={setNom} placeholder="Maison" icone="edit" />
      <BoutonMicro petit="Dire le nom" invite="Dites le nom du lieu." onTexte={surNomDit} />

      <Etiquette texte="Adresse" icone="place" />
      <Champ valeur={adresse} onChange={setAdresse} placeholder="Rue, numéro, ville" icone="place" onValider={() => chercher()} />
      <BoutonMicro petit="Dire l'adresse" invite="Dites l'adresse. Par exemple : rue de la gare, Verviers." onTexte={surAdresseDite} lancer={lancerAdresse} />
      <Message texte={message} />

      {resultats?.map((r, i) => (
        <LigneChoix key={i} icone="place" titre={r.libelle} detail={r.distanceKm !== null ? texteDistance(r.distanceKm) : undefined} choisi={choisi === r} onPress={() => choisirResultat(r)} />
      ))}
    </EcranBase>
  );
}