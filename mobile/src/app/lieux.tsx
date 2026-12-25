import { router, Stack, useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { trouverImage } from "../constantes/images";
import { Lieu, listerLieux, supprimerLieu } from "../db/lieux";

export default function MesLieux() {
  const [lieux, setLieux] = useState<Lieu[]>([]);

  const recharger = useCallback(() => {
    listerLieux().then(setLieux);
  }, []);

  useFocusEffect(recharger);

  function ecouter(nom: string) {
    Speech.stop();
    Speech.speak(nom, { language: "fr-FR" });
  }

  function demanderSuppression(lieu: Lieu) {
    Alert.alert("Supprimer ce lieu ?", lieu.nom, [
      { text: "Non", style: "cancel" },
      {
        text: "Oui, supprimer",
        style: "destructive",
        onPress: async () => {
          await supprimerLieu(lieu.id);
          recharger();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Mes lieux" }} />

      {lieux.length === 0 ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <Text style={{ fontSize: 28, textAlign: "center" }}>
            Aucun lieu enregistré
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
          {lieux.map((l) => (
            <Pressable
              key={l.id}
              onPress={() => ecouter(l.nom)}
              onLongPress={() => demanderSuppression(l)}
              accessibilityRole="button"
              accessibilityLabel={`Écouter : ${l.nom}`}
              style={{
                backgroundColor: "#FCE4EC",
                padding: 20,
                borderRadius: 20,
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

      <Pressable
        onPress={() => router.push("/ajouter-lieu")}
        accessibilityRole="button"
        accessibilityLabel="Ajouter un lieu"
        style={{
          backgroundColor: "#E91E63",
          margin: 16,
          paddingVertical: 24,
          borderRadius: 24,
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
          Ajouter un lieu
        </Text>
      </Pressable>
    </View>
  );
}