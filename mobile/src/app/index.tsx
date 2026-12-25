import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ajouterLieu, listerLieux, Lieu } from "../db/lieux";
import { router } from "expo-router";

export default function Accueil() {
  const [lieux, setLieux] = useState<Lieu[]>([]);

  async function recharger() {
    setLieux(await listerLieux());
  }

  useEffect(() => {
    recharger();
  }, []);

  async function ajouterMaison() {
    await ajouterLieu("Maison", "Verviers", 50.5889, 5.8632);
    await recharger();
  }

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
        gap: 24,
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
              <Pressable
        onPress={() => router.push("/lieux")}
        accessibilityRole="button"
        accessibilityLabel="Mes lieux"
        style={{
          backgroundColor: "#E91E63",
          paddingVertical: 24,
          paddingHorizontal: 48,
          borderRadius: 24,
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
          Mes lieux
        </Text>
      </Pressable>
      
      <Pressable
        onPress={ajouterMaison}
        style={{ padding: 16, borderWidth: 2, borderRadius: 16 }}
      >
        <Text style={{ fontSize: 20 }}>Test : ajouter Maison</Text>
      </Pressable>

      <Text style={{ fontSize: 20 }}>Lieux enregistrés : {lieux.length}</Text>
      {lieux.map((l) => (
        <Text key={l.id} style={{ fontSize: 20 }}>
          {l.nom} ({l.adresse})
        </Text>
      ))}
    </View>
  );
}