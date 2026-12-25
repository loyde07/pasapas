import { router, Stack, useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { trouverImage } from "../constantes/images";
import { Lieu, listerLieux } from "../db/lieux";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

export default function Destination() {
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [choisi, setChoisi] = useState<Lieu | null>(null);

  useFocusEffect(
    useCallback(() => {
      listerLieux().then(setLieux);
      setChoisi(null);
    }, [])
  );

  function choisir(lieu: Lieu) {
    setChoisi(lieu);
    dire("Tu veux aller à " + lieu.nom + " ?");
  }

  function confirmer() {
    if (choisi === null) return;
    router.push({ pathname: "/trajet", params: { id: String(choisi.id) } });
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Où veux-tu aller ?" }} />

      {lieux.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 24 }}>
          <Text style={{ fontSize: 28, textAlign: "center" }}>
            Aucun lieu enregistré
          </Text>
          <Pressable
            onPress={() => router.push("/ajouter-lieu")}
            style={{ backgroundColor: "#E91E63", paddingVertical: 24, paddingHorizontal: 40, borderRadius: 24 }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
              Ajouter un lieu
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
          {lieux.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => choisir(l)}
              accessibilityRole="button"
              accessibilityLabel={l.nom}
              style={{
                padding: 20,
                borderRadius: 20,
                borderWidth: 4,
                borderColor: choisi?.id === l.id ? "#E91E63" : "#EEEEEE",
                backgroundColor: choisi?.id === l.id ? "#FCE4EC" : "#FAFAFA",
                flexDirection: "row",
                alignItems: "center",
                gap: 20,
              }}
            >
              <Text style={{ fontSize: 56 }}>
                {trouverImage(l.icone)?.emoji ?? "📍"}
              </Text>
              <Text style={{ fontSize: 28, fontWeight: "bold", flexShrink: 1 }}>
                {l.nom}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
              <View style={{ flexDirection: "row", gap: 16, marginHorizontal: 16, marginBottom: 8 }}>
        <Pressable
          onPress={() => router.push("/destination-adresse")}
          accessibilityRole="button"
          accessibilityLabel="Un autre endroit"
          style={{ flex: 1, backgroundColor: "#FCE4EC", paddingVertical: 20, borderRadius: 20, alignItems: "center" }}
        >
          <Text style={{ fontSize: 44 }}>🔍</Text>
          <Text style={{ fontSize: 18, fontWeight: "bold" }}>Un autre endroit</Text>
        </Pressable>
        <Pressable
          onPress={() => dire("Cette fonction arrive bientôt.")}
          accessibilityRole="button"
          accessibilityLabel="Dire où aller"
          style={{ flex: 1, backgroundColor: "#E0E0E0", paddingVertical: 20, borderRadius: 20, alignItems: "center" }}
        >
          <Text style={{ fontSize: 44 }}>🎤</Text>
          <Text style={{ fontSize: 18, fontWeight: "bold" }}>Dire</Text>
        </Pressable>
      </View>
      
      {choisi !== null && (
        <Pressable
          onPress={confirmer}
          accessibilityRole="button"
          accessibilityLabel="Confirmer"
          style={{
            backgroundColor: "#2E7D32",
            margin: 16,
            paddingVertical: 24,
            borderRadius: 24,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
            ✔ Oui, on y va
          </Text>
        </Pressable>
      )}
    </View>
  );
}
