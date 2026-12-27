import { Camera, Map, UserLocation } from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

// Fond de carte gratuit (OpenFreeMap), sans clé. « liberty » = style classique avec les noms de rues.
const FOND_DE_CARTE = "https://tiles.openfreemap.org/styles/liberty";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

// Écran de TEST : on vérifie que la carte s'affiche et qu'on voit sa position dessus.
export default function CarteTest() {
  const [autorise, setAutorise] = useState<boolean | null>(null);
  const [etat, setEtat] = useState<"chargement" | "ok" | "erreur">("chargement");
  const [suivre, setSuivre] = useState(true);

  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then((p) => setAutorise(p.status === "granted"));
    return () => {
      Speech.stop();
    };
  }, []);

  if (autorise === null) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "white" }}>
        <Stack.Screen options={{ title: "Test de la carte" }} />
        <Text style={{ fontSize: 80 }}>⏳</Text>
      </View>
    );
  }

  if (!autorise) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: "white" }}>
        <Stack.Screen options={{ title: "Test de la carte" }} />
        <Text style={{ fontSize: 26, textAlign: "center" }}>
          Il faut autoriser la position pour voir la carte.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "white" }}>
      <Stack.Screen options={{ title: "Test de la carte" }} />

      <View style={{ flex: 1 }}>
        <Map
          style={{ flex: 1 }}
          mapStyle={FOND_DE_CARTE}
          onDidFinishLoadingMap={() => setEtat("ok")}
          onDidFailLoadingMap={() => setEtat("erreur")}
        >
          <Camera
            initialViewState={{ center: [4.3517, 50.8503], zoom: 16 }}
            trackUserLocation={suivre ? "default" : undefined}
            onTrackUserLocationChange={(e) => {
              // Si on déplace la carte avec le doigt, le suivi s'arrête
              if (e.nativeEvent.trackUserLocation === null) setSuivre(false);
            }}
          />
          <UserLocation accuracy heading />
        </Map>

        <View
          style={{
            position: "absolute",
            top: 12,
            left: 12,
            right: 12,
            backgroundColor: "#FFFFFFEE",
            borderRadius: 16,
            padding: 12,
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "bold", textAlign: "center" }}>
            {etat === "chargement" && "⏳ La carte se charge…"}
            {etat === "ok" && "✅ La carte s'affiche"}
            {etat === "erreur" && "❌ La carte ne s'est pas chargée (Internet ?)"}
          </Text>
        </View>
      </View>

      <View style={{ padding: 12, gap: 10, borderTopWidth: 1, borderColor: "#EEEEEE" }}>
        <Pressable
          onPress={() => {
            setSuivre(false);
            // On relance le suivi juste après, pour recentrer sur la position
            setTimeout(() => setSuivre(true), 100);
            dire("Voici où tu es.");
          }}
          accessibilityRole="button"
          accessibilityLabel="Où suis-je ?"
          style={{ backgroundColor: "#E91E63", borderRadius: 24, paddingVertical: 18, alignItems: "center" }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>📍 Où suis-je ?</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/carte-trajet")}
          accessibilityRole="button"
          accessibilityLabel="Voir le trajet choisi sur la carte"
          style={{ backgroundColor: "#2E7D32", borderRadius: 24, paddingVertical: 14, alignItems: "center" }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 22, fontWeight: "bold" }}>🗺️ Voir le trajet choisi</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push("/test-suivi")}
          accessibilityRole="button"
          accessibilityLabel="Autres tests"
          style={{ backgroundColor: "#EEEEEE", borderRadius: 24, paddingVertical: 12, alignItems: "center" }}
        >
          <Text style={{ fontSize: 20 }}>🧪 Autres tests</Text>
        </Pressable>
      </View>
    </View>
  );
}