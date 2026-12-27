import { router } from "expo-router";
import * as Speech from "expo-speech";
import { Pressable, ScrollView, Text, View } from "react-native";

const ROSE = "#E91E63";
const ROUGE = "#B71C1C";

function GrosBouton(props: { emoji: string; texte: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        backgroundColor: ROSE,
        borderRadius: 28,
        paddingVertical: 30,
        alignItems: "center",
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 68 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 30, fontWeight: "bold" }}>
        {props.texte}
      </Text>
    </Pressable>
  );
}

function PetitBouton(props: { emoji: string; texte: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{ alignItems: "center", padding: 8, flex: 1 }}
    >
      <Text style={{ fontSize: 40 }}>{props.emoji}</Text>
      <Text style={{ fontSize: 16, marginTop: 2 }}>{props.texte}</Text>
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
    <View style={{ flex: 1, backgroundColor: "#FFFFFF", paddingTop: 50 }}>
      {/* Bouton d'aide : toujours en haut, toujours visible */}
      <Pressable
        onPress={() => router.push("/aide")}
        accessibilityRole="button"
        accessibilityLabel="J'ai besoin d'aide"
        style={{
          backgroundColor: ROUGE,
          marginHorizontal: 24,
          borderRadius: 24,
          paddingVertical: 18,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
        }}
      >
        <Text style={{ fontSize: 48 }}>🆘</Text>
        <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "bold" }}>
          J'ai besoin d'aide
        </Text>
      </Pressable>

      {/* Les deux grandes actions */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 24, gap: 24, justifyContent: "center", flexGrow: 1 }}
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
      </ScrollView>

      {/* Barre du bas */}
      <View
        style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderTopColor: "#DDDDDD",
          paddingBottom: 16,
          paddingTop: 8,
        }}
      >
        <PetitBouton emoji="🔊" texte="Écouter" onPress={parler} />
        <PetitBouton emoji="👤" texte="Mes proches" onPress={() => router.push("/contact")} />
        <PetitBouton emoji="🧪" texte="Test" onPress={() => router.push("/carte-test")} />
      </View>
    </View>
  );
}