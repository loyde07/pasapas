import { router, Stack } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { voixDisponible } from "../voix/ecoute";

function GrosBouton(props: { emoji: string; texte: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        backgroundColor: "#FCE4EC",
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

      <GrosBouton emoji="📍" texte="Je suis ici" onPress={() => router.push("/lieu-ici")} />
      {/* Un seul écran pour l'adresse : il se laisse guider par la voix quand le micro existe, sinon on écrit */}
      <GrosBouton
        emoji="🔎"
        texte="Une autre adresse"
        onPress={() =>
          router.push(
            voixDisponible
              ? { pathname: "/lieu-adresse", params: { parler: "1" } }
              : { pathname: "/lieu-adresse" }
          )
        }
      />
    </ScrollView>
  );
}