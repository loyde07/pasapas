import * as Speech from "expo-speech";
import { Pressable, Text, View } from "react-native";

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
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
        padding: 24,
        gap: 32,
      }}
    >
      <Text style={{ fontSize: 32, fontWeight: "bold", textAlign: "center" }}>
        Bonjour !
      </Text>

      <Pressable
        onPress={parler}
        accessibilityRole="button"
        accessibilityLabel="Écouter"
        style={{
          backgroundColor: "#E91E63",
          paddingVertical: 24,
          paddingHorizontal: 48,
          borderRadius: 24,
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
          Écouter
        </Text>
      </Pressable>
    </View>
  );
}