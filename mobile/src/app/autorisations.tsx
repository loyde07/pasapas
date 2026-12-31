// US-102 — Les autorisations, expliquées AVANT que le téléphone les demande.
// Pour chaque autorisation : à quoi ça sert (voix + dessin), puis « Oui » ou « Non ».
// En cas de refus : on dit ce qui ne marchera plus et comment changer d'avis.
// Sans accord sur la position, l'appli n'utilise jamais la position (voir api/position.ts).
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { EcranBase, GrandRond, GrosBouton, Icone } from "../composants/Ui";
import { demanderMicro } from "../voix/ecoute";
import { permissionPosition } from "../api/position";
import { changerConsentPosition, marquerAutorisationsFaites, optionsVoix } from "../reglages";
import { AUTORISATIONS, CleAutorisation } from "../textes";
import { COULEURS } from "../theme";

// Le module des notifications n'est pas toujours installé (voir US-412) : s'il manque, on saute cette étape.
let notifications: any = null;
try {
  notifications = require("expo-notifications");
} catch {
  notifications = null;
}

type Cle = CleAutorisation;
type Phase = "question" | "accepte" | "refuse";

// Les dessins de chaque étape (les mots sont dans src/textes.ts)
const DESSINS: Record<Cle, { icone: string; perdu: string[] }> = {
  position: { icone: "my-location", perdu: ["directions-walk", "my-location", "volume-up"] },
  micro: { icone: "mic", perdu: ["mic"] },
  notifications: { icone: "notifications", perdu: ["notifications"] },
};

const ETAPES: Cle[] = notifications ? ["position", "micro", "notifications"] : ["position", "micro"];

export default function Autorisations() {
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<Phase>("question");
  const cle = ETAPES[n];
  const t = AUTORISATIONS[cle];
  const d = DESSINS[cle];

  const voix = phase === "question" ? t.question : phase === "accepte" ? t.accepte : t.refuse;

  function parler(texte: string) {
    Speech.stop();
    speakFr(texte, optionsVoix());
  }

  async function oui() {
    let ok = false;
    try {
      if (cle === "position") {
        changerConsentPosition("oui"); // l'accord est donné AVANT que le téléphone demande
        ok = (await permissionPosition()).status === "granted";
        if (!ok) changerConsentPosition("non");
      } else if (cle === "micro") {
        ok = await demanderMicro();
      } else {
        const r = await notifications.requestPermissionsAsync();
        ok = !!r.granted;
      }
    } catch {
      ok = false;
    }
    setPhase(ok ? "accepte" : "refuse");
  }

  function non() {
    if (cle === "position") changerConsentPosition("non");
    setPhase("refuse");
  }

  function suite() {
    if (n < ETAPES.length - 1) {
      setN(n + 1);
      setPhase("question");
    } else {
      marquerAutorisationsFaites();
      Speech.stop();
      router.replace("/");
    }
  }

  return (
    <EcranBase
      key={cle + phase}
      phrase={t.phrase}
      voix={voix}
      retour={false}
      reglages={false}
      sansBarre
      bas={
        phase === "question" ? (
          <View style={{ gap: 12 }}>
            <GrosBouton haut={84} icone="check" texte="Oui, autoriser" ton="vert" pointe confirmer={t.expliqueOui} onPress={oui} />
            <GrosBouton haut={84} icone="close" texte="Non, pas maintenant" ton="contour" confirmer={t.expliqueNon} onPress={non} />
          </View>
        ) : (
          <GrosBouton haut={84} icone="arrow-forward" texte="Suivant" ton="accent" pointe onPress={suite} />
        )
      }
    >
      <View style={{ alignItems: "center", gap: 20, paddingTop: 12 }}>
        <GrandRond
          icone={d.icone}
          fond={phase === "refuse" ? "#EEF0F4" : COULEURS.accentPale}
          trait={phase === "refuse" ? COULEURS.gris : COULEURS.accent}
          taille={150}
        />
        {phase === "accepte" && <Icone nom="check-circle" taille={72} couleur={COULEURS.vert} />}
        {phase === "refuse" && (
          <View style={{ alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: "700", color: COULEURS.gris }}>Ne marchera plus :</Text>
            <View style={{ flexDirection: "row", gap: 14 }}>
              {d.perdu.map((ic) => (
                <View key={ic} style={{ width: 64, height: 64, borderRadius: 12, backgroundColor: "#EEF0F4", alignItems: "center", justifyContent: "center" }}>
                  <Icone nom={ic} taille={34} couleur={COULEURS.gris} />
                  <View style={{ position: "absolute", right: -6, top: -6 }}>
                    <Icone nom="cancel" taille={24} couleur={COULEURS.rouge} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    </EcranBase>
  );
}