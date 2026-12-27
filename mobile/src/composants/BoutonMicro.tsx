import * as Speech from "expo-speech";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text } from "react-native";
import {
  arreterEcoute,
  ecouterUneFois,
  nouvelleSession,
  parler,
  sessionEstCourante,
  voixDisponible,
} from "../voix/ecoute";

type Props = {
  // Ce que l'application dit avant d'écouter, par exemple « Dis le nom du lieu. »
  invite: string;
  // Appelé avec ce que la personne a dit
  onTexte: (texte: string, autres: string[]) => void;
  // Si vrai, l'écoute démarre toute seule à l'ouverture de l'écran
  automatique?: boolean;
  // Si vrai, bouton plus petit, avec ce texte (ex. « Dire le nom »)
  petit?: string;
  // Chaque fois que ce nombre augmente, l'écoute démarre toute seule
  lancer?: number;
};

// Gros bouton micro : touche, parle, l'app répète ce qu'elle a compris.
export default function BoutonMicro({ invite, onTexte, automatique, petit, lancer }: Props) {
  const [ecoute, setEcoute] = useState(false);
  const [message, setMessage] = useState("");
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
    Speech.speak(phrase, { language: "fr-FR" });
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

  return (
    <>
      <Pressable
        onPress={parlerMaintenant}
        accessibilityRole="button"
        accessibilityLabel={ecoute ? "Je t'écoute" : "Parler"}
        style={{
          backgroundColor: ecoute ? "#B71C1C" : "#1565C0",
          paddingVertical: petit ? 14 : 20,
          borderRadius: 24,
          alignItems: "center",
          flexDirection: petit ? "row" : "column",
          justifyContent: "center",
          gap: petit ? 12 : 0,
        }}
      >
        <Text style={{ fontSize: petit ? 36 : 56 }}>{ecoute ? "🎙" : "🎤"}</Text>
        <Text style={{ color: "#FFFFFF", fontSize: petit ? 22 : 26, fontWeight: "bold" }}>
          {ecoute ? "Je t'écoute..." : petit ?? "Parler"}
        </Text>
      </Pressable>
      {message !== "" && <Text style={{ fontSize: 20, color: "#B00020" }}>{message}</Text>}
    </>
  );
}