import { Stack, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { trouverImage } from "../constantes/images";
import { Lieu, trouverLieu } from "../db/lieux";

export default function Trajet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [lieu, setLieu] = useState<Lieu | null>(null);

  useEffect(() => {
    trouverLieu(Number(id)).then((l) => {
      setLieu(l);
      if (l) {
        Speech.stop();
        Speech.speak("Je prépare le trajet vers " + l.nom, { language: "fr-FR" });
      }
    });
  }, [id]);

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#FFFFFF",
        padding: 24,
        gap: 16,
      }}
    >
      <Stack.Screen options={{ title: "Trajet" }} />
      {lieu && (
        <>
          <Text style={{ fontSize: 96 }}>
            {trouverImage(lieu.icone)?.emoji ?? "📍"}
          </Text>
          <Text style={{ fontSize: 32, fontWeight: "bold", textAlign: "center" }}>
            {lieu.nom}
          </Text>
          <Text style={{ fontSize: 22, textAlign: "center", color: "#616161" }}>
            Le calcul du trajet arrive bientôt
          </Text>
        </>
      )}
    </View>
  );
}