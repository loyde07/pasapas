// Réglages : voix (US-103), autorisations et consentement (US-102), revoir le tutoriel (US-101),
// sauvegarde et restauration des lieux et des proches (US-708).
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { permissionPosition } from "../api/position";
import { demanderMicro, etatMicro } from "../voix/ecoute";
import { BoutonIcone, EcranBase, GrosBouton, Icone } from "../composants/Ui";
import {
  changerConsentPosition,
  changerGuideVocal,
  useGuideVocal,
  changerVitesse,
  changerVolume,
  consentPosition,
  NOMS_VITESSE,
  optionsVoix,
  VITESSES,
  VOLUMES,
  vitesseActuelle,
  volumeActuel,
} from "../reglages";
import { REGLAGES } from "../textes";
import { COULEURS } from "../theme";

function dire(texte: string) {
  Speech.stop();
  speakFr(texte, optionsVoix());
}

// Ce que la voix dit en ouvrant l'écran : le texte habituel, avec la sauvegarde ajoutée avant la présentation.
const VOIX_REGLAGES = REGLAGES.voix.replace(
  "Enfin, vous pouvez revoir la présentation.",
  "Vous pouvez aussi sauvegarder vos lieux et vos proches. Enfin, vous pouvez revoir la présentation."
);

export default function Parametres() {
  const guideVocal = useGuideVocal();
  const [volume, setVolume] = useState(volumeActuel());
  const [vitesse, setVitesse] = useState(vitesseActuelle());
  const [position, setPosition] = useState(consentPosition());
  const [micro, setMicro] = useState<"oui" | "non" | "?">("?");
  const [message, setMessage] = useState("");

  useEffect(() => {
    etatMicro().then(setMicro);
  }, []);

  const exemple = REGLAGES.exempleVoix;

  function reglerVolume(n: number) {
    changerVolume(n);
    const v = volumeActuel();
    setVolume(v);
    dire(exemple);
  }
  function reglerVitesse(n: number) {
    changerVitesse(n);
    const v = vitesseActuelle();
    setVitesse(v);
    dire(exemple);
  }

  async function basculerPosition() {
    if (position === "oui") {
      changerConsentPosition("non");
      setPosition("non");
      setMessage("Vous avez retiré votre accord. Navo n'utilise plus votre position.");
      dire(REGLAGES.positionRetiree);
      return;
    }
    changerConsentPosition("oui");
    const r = await permissionPosition();
    if (r.status === "granted") {
      setPosition("oui");
      setMessage("Merci. Navo peut utiliser votre position.");
      dire(REGLAGES.positionDonnee);
    } else {
      changerConsentPosition("non");
      setPosition("non");
      setMessage("Le téléphone refuse. Ouvrez les réglages du téléphone pour autoriser la position.");
      dire(REGLAGES.positionRefusee);
    }
  }

  async function demanderLeMicro() {
    const ok = await demanderMicro();
    setMicro(ok ? "oui" : "non");
    dire(ok ? REGLAGES.microDonne : REGLAGES.microRefuse);
  }

  return (
    <EcranBase phrase={REGLAGES.phrase} voix={VOIX_REGLAGES} reglages={false}>
      <Titre icone="record-voice-over" texte="Voix" />
      <Reglage
        icone="volume-up"
        libelle="Volume"
        niveau={volume}
        max={VOLUMES.length}
        onMoins={() => reglerVolume(volume - 1)}
        onPlus={() => reglerVolume(volume + 1)}
      />
      <Reglage
        icone="speed"
        libelle={NOMS_VITESSE[vitesse - 1]}
        niveau={vitesse}
        max={VITESSES.length}
        onMoins={() => reglerVitesse(vitesse - 1)}
        onPlus={() => reglerVitesse(vitesse + 1)}
      />
      <Etat ok={guideVocal} oui="Navo parle à chaque écran" non="Navo ne parle que si vous touchez ▶" />
      <GrosBouton
        haut={72}
        icone={guideVocal ? "volume-off" : "volume-up"}
        texte={guideVocal ? "Arrêter la voix automatique" : "Remettre la voix automatique"}
        ton={guideVocal ? "contour" : "vert"}
        confirmer={guideVocal
          ? "Bouton blanc. Si vous touchez encore, je ne parle plus tout seul. Vous pourrez toujours me faire parler avec le bouton lecture, en haut de chaque écran."
          : "Bouton vert. Si vous touchez encore, je parle de nouveau tout seul à chaque écran."}
        onPress={() => {
          const v = !guideVocal;
          changerGuideVocal(v);
          dire(v ? "Je parle de nouveau tout seul." : "Je ne parle plus tout seul. Touchez le bouton lecture pour m'entendre.");
        }}
      />
      <GrosBouton icone="volume-up" texte="Écouter un exemple" ton="contour" direct haut={72} onPress={() => dire(exemple)} />
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: COULEURS.accentPale, borderRadius: 10, padding: 12 }}>
        <Icone nom="smartphone" taille={28} couleur={COULEURS.accent} />
        <Text style={{ flex: 1, fontSize: 17, color: COULEURS.encre }}>{REGLAGES.rappelVolume}</Text>
      </View>

      <Titre icone="my-location" texte="Position" />
      <Etat ok={position === "oui"} oui="Navo peut utiliser votre position" non="Navo n'utilise pas votre position" />
      <GrosBouton
        haut={72}
        icone={position === "oui" ? "close" : "check"}
        texte={position === "oui" ? "Retirer mon accord" : "Donner mon accord"}
        ton={position === "oui" ? "contour" : "vert"}
        confirmer={position === "oui" ? REGLAGES.retirerPosition : REGLAGES.donnerPosition}
        onPress={basculerPosition}
      />

      <Titre icone="mic" texte="Micro" />
      <Etat ok={micro === "oui"} oui="Navo peut vous écouter" non="Le micro n'est pas autorisé" />
      {micro !== "oui" && <GrosBouton haut={72} icone="check" texte="Autoriser le micro" ton="vert" confirmer={REGLAGES.autoriserMicro} onPress={demanderLeMicro} />}

      {message !== "" && <Text style={{ fontSize: 18, fontWeight: "700", color: COULEURS.encre }}>{message}</Text>}

      <GrosBouton haut={72} icone="settings" texte="Réglages du téléphone" ton="contour" confirmer={REGLAGES.reglagesTelephone} onPress={() => Linking.openSettings()} />

      <Titre icone="cloud-upload" texte="Sauvegarde" />
      <GrosBouton
        haut={72}
        icone="backup"
        texte="Mes lieux et mes proches"
        ton="accent"
        confirmer="Si vous touchez encore, vous ouvrez la sauvegarde. Vous pouvez garder une copie de vos lieux et de vos proches, et les retrouver sur un nouveau téléphone."
        // « as never » : la liste des écrans connus (types d'Expo Router) n'est remise à jour qu'au lancement
        // de l'appli en mode développement. Cet écran existe bien : src/app/sauvegarde.tsx.
        onPress={() => router.push("/sauvegarde" as never)}
      />

      <Titre icone="slideshow" texte="Présentation" />
      <GrosBouton
        haut={72}
        icone="replay"
        texte="Revoir la présentation"
        ton="accent"
        confirmer={REGLAGES.revoirPresentation}
        onPress={() => router.push({ pathname: "/bienvenue", params: { revoir: "1" } })}
      />
    </EcranBase>
  );
}

function Titre(props: { icone: string; texte: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 }}>
      <Icone nom={props.icone} taille={28} couleur={COULEURS.accent} />
      <Text style={{ fontSize: 22, fontWeight: "700", color: COULEURS.encre }}>{props.texte}</Text>
    </View>
  );
}

function Etat(props: { ok: boolean; oui: string; non: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Icone nom={props.ok ? "check-circle" : "cancel"} taille={32} couleur={props.ok ? COULEURS.vert : COULEURS.rouge} />
      <Text style={{ flex: 1, fontSize: 18, color: COULEURS.encre }}>{props.ok ? props.oui : props.non}</Text>
    </View>
  );
}

// Moins / plus, avec des barres qui montrent le niveau
function Reglage(props: { icone: string; libelle: string; niveau: number; max: number; onMoins: () => void; onPlus: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <BoutonIcone icone="remove" libelle={"Moins. " + props.libelle} ton="contour" mode="direct" onPress={props.onMoins} haut={64} />
      <View style={{ flex: 1, alignItems: "center", gap: 6 }}>
        <Icone nom={props.icone} taille={32} couleur={COULEURS.accent} />
        <View style={{ flexDirection: "row", gap: 4, alignItems: "flex-end" }}>
          {Array.from({ length: props.max }, (_, i) => (
            <View
              key={i}
              style={{
                width: 16,
                height: 10 + i * 8,
                borderRadius: 3,
                backgroundColor: i < props.niveau ? COULEURS.accent : COULEURS.ligne,
              }}
            />
          ))}
        </View>
        <Text style={{ fontSize: 15, color: COULEURS.gris }}>{props.libelle}</Text>
      </View>
      <BoutonIcone icone="add" libelle={"Plus. " + props.libelle} ton="contour" mode="direct" onPress={props.onPlus} haut={64} />
    </View>
  );
}