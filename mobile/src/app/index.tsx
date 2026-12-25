import { router } from "expo-router";
import * as Speech from "expo-speech";
import { Pressable, Text, View } from "react-native";

function GrosBouton(props: { emoji: string; texte: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        backgroundColor: "#E91E63",
        borderRadius: 28,
        paddingVertical: 36,
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 72 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 30, fontWeight: "bold" }}>
        {props.texte}
      </Text>
    </Pressable>
  );
}

export default function Accueil() {
  function parler() {
    Speech.stop();
    Speech.speak("Bonjour ! Je vais t'aider à prendre le bus.", {
      language: "fr-FR",
    });
  }

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
        padding: 24,
        gap: 24,
      }}
    >
      <GrosBouton
        emoji="🚌"
        texte="Aller quelque part"
        onPress={() => router.push("/destination")}
      />
      <GrosBouton
        emoji="⭐"
        texte="Mes lieux"
        onPress={() => router.push("/lieux")}
      />
      <Pressable
        onPress={parler}
        accessibilityRole="button"
        accessibilityLabel="Écouter"
        style={{ alignItems: "center", padding: 12 }}
      >
        <Text style={{ fontSize: 40 }}>🔊</Text>
      </Pressable>
    </View>
  );
}