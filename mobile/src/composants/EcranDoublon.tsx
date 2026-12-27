import * as Speech from "expo-speech";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { trouverImage } from "../constantes/images";
import { Lieu } from "../db/lieux";

type Props = {
  ancien: Lieu; // le lieu qui existe déjà
  onRemplacer: () => void;
  onGarderLesDeux: () => void;
  onAnnuler: () => void;
};

function Bouton(p: { emoji: string; texte: string; couleur: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={p.onPress}
      accessibilityRole="button"
      accessibilityLabel={p.texte}
      style={{
        backgroundColor: p.couleur,
        borderRadius: 24,
        paddingVertical: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
      }}
    >
      <Text style={{ fontSize: 40 }}>{p.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 24, fontWeight: "bold" }}>{p.texte}</Text>
    </Pressable>
  );
}

// Écran affiché quand on enregistre un lieu qui a le même nom qu'un lieu déjà présent.
export default function EcranDoublon({ ancien, onRemplacer, onGarderLesDeux, onAnnuler }: Props) {
  const emoji = trouverImage(ancien.icone)?.emoji ?? "📍";
  const phrase = "Tu as déjà un lieu qui s'appelle " + ancien.nom + ". Qu'est-ce que tu veux faire ?";

  useEffect(() => {
    Speech.stop();
    Speech.speak(phrase, { language: "fr-FR" });
    return () => {
      Speech.stop();
    };
  }, [phrase]);

  return (
    <View style={{ flex: 1, backgroundColor: "#FFF8E1", padding: 24, justifyContent: "center", gap: 16 }}>
      <Pressable
        onPress={() => {
          Speech.stop();
          Speech.speak(phrase, { language: "fr-FR" });
        }}
        accessibilityRole="button"
        accessibilityLabel="Écouter"
        style={{ alignItems: "center", gap: 8 }}
      >
        <Text style={{ fontSize: 90 }}>{emoji}</Text>
        <Text style={{ fontSize: 34, fontWeight: "bold", textAlign: "center" }}>{ancien.nom}</Text>
        <Text style={{ fontSize: 24, textAlign: "center" }}>Ce lieu existe déjà.</Text>
        <Text style={{ fontSize: 20, color: "#1565C0" }}>🔊 Touche pour réécouter</Text>
      </Pressable>

      <Bouton emoji="🔁" texte="Remplacer l'ancien" couleur="#E91E63" onPress={onRemplacer} />
      <Bouton emoji="➕" texte="Garder les deux" couleur="#2E7D32" onPress={onGarderLesDeux} />
      <Bouton emoji="✖" texte="Annuler" couleur="#757575" onPress={onAnnuler} />
    </View>
  );
}