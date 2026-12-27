import { router, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { trouverImage } from "../constantes/images";
import { Lieu, listerLieux } from "../db/lieux";

export default function MesLieux() {
  const [lieux, setLieux] = useState<Lieu[]>([]);

  const recharger = useCallback(() => {
    listerLieux().then(setLieux);
  }, []);

  useFocusEffect(recharger);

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
              onPress={() => router.push({ pathname: "/lieu-fiche", params: { id: String(l.id) } })}
              accessibilityRole="button"
              accessibilityLabel={`Ouvrir : ${l.nom}`}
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