import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { optionsVoix } from "../reglages";
import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { COULEURS } from "../theme";
import {
  arreterEcoute,
  ecouterUneFois,
  etatMicro,
  nouvelleSession,
  parler,
  sessionEstCourante,
  voixDisponible,
} from "../voix/ecoute";
import { GrosBouton, Icone, Message } from "./Ui";

type Props = {
  // Ce que l'application dit avant d'écouter, par exemple « Dis le nom du lieu. »
  invite: string;
  // Appelé avec ce que la personne a dit
  onTexte: (texte: string, autres: string[]) => void;
  // Si vrai, l'écoute démarre toute seule à l'ouverture de l'écran
  automatique?: boolean;
  // Si renseigné : petit bouton avec ce texte (ex. « Dire le nom »). Sinon : grand micro rond.
  petit?: string;
  // Chaque fois que ce nombre augmente, l'écoute démarre toute seule
  lancer?: number;
};

// Le micro : touche, parle, l'app répète ce qu'elle a compris.
// Grand = le grand rond de la maquette « Parlez » ; petit = une pastille à côté d'un champ.
export default function BoutonMicro({ invite, onTexte, automatique, petit, lancer }: Props) {
  const [ecoute, setEcoute] = useState(false);
  const [message, setMessage] = useState("");
  const [sansAccord, setSansAccord] = useState(false); // le micro n'est pas autorisé : on le dit et on propose de donner l'accord
  const enCours = useRef(false);
  // Dernière valeur de « lancer » déjà prise en compte (pour ne pas relancer quand l'écran se réaffiche)
  const dejaLance = useRef(lancer ?? 0);

  async function parlerMaintenant() {
    if (enCours.current) {
      // On touche encore le bouton : on arrête (la phrase de l'app ou l'écoute)
      nouvelleSession();
      Speech.stop();
      arreterEcoute();
      return;
    }
    // US-301 : la recherche vocale n'existe qu'après l'accord de la personne pour le micro (US-102)
    if ((await etatMicro()) !== "oui") {
      const p = "Le micro n'est pas autorisé. Pour parler à l'application, touchez le bouton vert, puis donnez votre accord.";
      setSansAccord(true);
      setMessage("Le micro n'est pas autorisé.");
      speakFr(p, { ...optionsVoix() });
      return;
    }
    setSansAccord(false);
    enCours.current = true;
    setMessage("");
    const session = nouvelleSession();
    await parler(invite);
    // Pendant que l'app parlait, on a touché un autre micro : celui-là passe avant
    if (!sessionEstCourante(session)) {
      enCours.current = false;
      return;
    }
    setEcoute(true);
    const r = await ecouterUneFois();
    setEcoute(false);
    enCours.current = false;
    if (r.erreur === "annule") return;

    if (r.texte !== null) {
      onTexte(r.texte, r.autres);
      return;
    }
    let phrase = "Je n'ai rien entendu. Touche le micro et réessaie.";
    if (r.erreur === "permission") phrase = "Il faut autoriser le micro dans les réglages du téléphone.";
    if (r.erreur === "autre") phrase = "Je n'ai pas pu écouter. Réessaie.";
    setMessage(phrase);
    speakFr(phrase, { ...optionsVoix() });
  }

  useEffect(() => {
    if (automatique && voixDisponible) parlerMaintenant();
    return () => {
      arreterEcoute();
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lancer === undefined || lancer === dejaLance.current) return;
    dejaLance.current = lancer;
    if (voixDisponible) parlerMaintenant();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lancer]);

  // Sur iPhone avec Expo Go, il n'y a pas de micro : on cache le bouton.
  if (!voixDisponible) return null;

  if (petit) {
    return (
      <View style={{ gap: 8 }}>
        <Pressable
          onPress={parlerMaintenant}
          accessibilityRole="button"
          accessibilityLabel={ecoute ? "Je t'écoute" : petit}
          style={{
            minHeight: 60,
            borderRadius: 8,
            backgroundColor: ecoute ? COULEURS.rouge : COULEURS.accent,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            paddingHorizontal: 16,
          }}
        >
          <Icone nom={ecoute ? "graphic-eq" : "mic"} taille={32} couleur={COULEURS.blanc} />
          <Text style={{ color: COULEURS.blanc, fontSize: 21, fontWeight: "700" }}>
            {ecoute ? "Je vous écoute…" : petit}
          </Text>
        </Pressable>
        <Message texte={message} />
        {sansAccord && (
          <GrosBouton
            haut={72}
            icone="check"
            texte="Donner mon accord"
            ton="vert"
            confirmer="Bouton vert, donner mon accord pour le micro. Si vous touchez encore, j'ouvre les réglages."
            onPress={() => router.push("/parametres")}
          />
        )}
      </View>
    );
  }

  return (
    <View style={{ alignItems: "center", gap: 10 }}>
      <Pressable
        onPress={parlerMaintenant}
        accessibilityRole="button"
        accessibilityLabel={ecoute ? "Je vous écoute" : "Parler"}
        style={{
          width: 190,
          height: 190,
          borderRadius: 95,
          backgroundColor: ecoute ? "#FFD9D9" : COULEURS.accentPale,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: 126,
            height: 126,
            borderRadius: 63,
            backgroundColor: ecoute ? COULEURS.rouge : COULEURS.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone nom={ecoute ? "graphic-eq" : "mic"} taille={68} couleur={COULEURS.blanc} />
        </View>
      </Pressable>
      <Text style={{ fontSize: 22, fontWeight: "700", color: COULEURS.encre }}>
        {ecoute ? "Je vous écoute…" : "Touchez et parlez"}
      </Text>
      <Message texte={message} />
      {sansAccord && (
        <GrosBouton
          haut={72}
          icone="check"
          texte="Donner mon accord"
          ton="vert"
          confirmer="Bouton vert, donner mon accord pour le micro. Si vous touchez encore, j'ouvre les réglages."
          onPress={() => router.push("/parametres")}
        />
      )}
    </View>
  );
}