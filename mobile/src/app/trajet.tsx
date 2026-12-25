import { Stack, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { trouverImage } from "../constantes/images";
import { trouverLieu } from "../db/lieux";

export default function Trajet() {
  const { id, nom, lat, lon } = useLocalSearchParams<{
    id?: string;
    nom?: string;
    lat?: string;
    lon?: string;
  }>();
  const [titre, setTitre] = useState("");
  const [emoji, setEmoji] = useState("📍");

  useEffect(() => {
    async function preparer() {
      let nomLieu = nom ?? "";
      if (id) {
        const lieu = await trouverLieu(Number(id));
        if (lieu) {
          nomLieu = lieu.nom;
          setEmoji(trouverImage(lieu.icone)?.emoji ?? "📍");
        }
      }
      setTitre(nomLieu);
      if (nomLieu !== "") {
        Speech.stop();
        Speech.speak("Je prépare le trajet vers " + nomLieu, { language: "fr-FR" });
      }
    }
    preparer();
  }, [id, nom]);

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
      <Text style={{ fontSize: 96 }}>{emoji}</Text>
      <Text style={{ fontSize: 28, fontWeight: "bold", textAlign: "center" }}>
        {titre}
      </Text>
      {lat && lon && (
        <Text style={{ fontSize: 16, color: "#9E9E9E" }}>
          {lat}, {lon}
        </Text>
      )}
      <Text style={{ fontSize: 22, textAlign: "center", color: "#616161" }}>
        Le calcul du trajet arrive bientôt
      </Text>
    </View>
  );
}