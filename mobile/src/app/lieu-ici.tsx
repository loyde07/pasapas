import * as Location from "expo-location";
import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { IMAGES_LIEUX, ImageLieu } from "../constantes/images";
import { ajouterLieu } from "../db/lieux";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

export default function LieuIci() {
  const [choix, setChoix] = useState<ImageLieu | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);

  function choisir(image: ImageLieu) {
    setChoix(image);
    setMessage("");
    dire(image.nom);
  }

  async function enregistrer() {
    if (choix === null) {
      setMessage("Choisis une image");
      dire("Choisis d'abord une image.");
      return;
    }
    setEnCours(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        setMessage("Il faut autoriser la position");
        dire("Il faut autoriser la position.");
        setEnCours(false);
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await ajouterLieu(
        choix.nom,
        "Position enregistrée sur place",
        position.coords.latitude,
        position.coords.longitude,
        choix.id
      );
      dire("Lieu enregistré : " + choix.nom);
      router.navigate("/lieux");
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
    setEnCours(false);
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 20 }}
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Stack.Screen options={{ title: "Je suis ici" }} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
        {IMAGES_LIEUX.map((image) => (
          <Pressable
            key={image.id}
            onPress={() => choisir(image)}
            accessibilityRole="button"
            accessibilityLabel={image.nom}
            style={{
              width: "47%",
              paddingVertical: 24,
              alignItems: "center",
              borderRadius: 24,
              borderWidth: 4,
              borderColor: choix?.id === image.id ? "#E91E63" : "#EEEEEE",
              backgroundColor: choix?.id === image.id ? "#FCE4EC" : "#FAFAFA",
            }}
          >
            <Text style={{ fontSize: 56 }}>{image.emoji}</Text>
            <Text style={{ fontSize: 20, fontWeight: "bold" }}>{image.nom}</Text>
          </Pressable>
        ))}
      </View>

      {message !== "" && (
        <Text style={{ fontSize: 22, color: "#B00020" }}>{message}</Text>
      )}

      <Pressable
        onPress={enregistrer}
        disabled={enCours}
        accessibilityRole="button"
        accessibilityLabel="Enregistrer ici"
        style={{
          backgroundColor: enCours ? "#BDBDBD" : "#E91E63",
          paddingVertical: 28,
          borderRadius: 24,
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 56 }}>{enCours ? "⏳" : "📍"}</Text>
        <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
          {enCours ? "Un instant..." : "Je suis ici"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}