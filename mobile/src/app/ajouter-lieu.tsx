import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { Pressable, ScrollView, Text } from "react-native";

function GrosBouton(props: {
  emoji: string;
  texte: string;
  onPress: () => void;
  grise?: boolean;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        backgroundColor: props.grise ? "#E0E0E0" : "#FCE4EC",
        borderRadius: 24,
        paddingVertical: 28,
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 64 }}>{props.emoji}</Text>
      <Text style={{ fontSize: 24, fontWeight: "bold" }}>{props.texte}</Text>
    </Pressable>
  );
}

export default function AjouterLieu() {
  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 20 }}
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Stack.Screen options={{ title: "Ajouter un lieu" }} />

      <GrosBouton
        emoji="🎤"
        texte="Dire l'adresse"
        grise
        onPress={() => {
          Speech.stop();
          Speech.speak("Cette fonction arrive bientôt.", { language: "fr-FR" });
        }}
      />
      <GrosBouton
        emoji="📍"
        texte="Je suis ici"
        onPress={() => router.push("/lieu-ici")}
      />
      <GrosBouton
        emoji="⌨️"
        texte="Écrire l'adresse"
        onPress={() => router.push("/lieu-adresse")}
      />
    </ScrollView>
  );
}