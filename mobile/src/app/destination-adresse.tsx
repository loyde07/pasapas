import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { chercherAdresses, Resultat, texteDistance } from "../api/adresses";
import { positionDuTelephone } from "../api/position";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

export default function DestinationAdresse() {
  const [texte, setTexte] = useState("");
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function chercher() {
    if (texte.trim() === "") {
      setMessage("Écris un lieu ou une adresse");
      return;
    }
    setEnCours(true);
    setMessage("");
    setChoisi(null);
    setResultats(null);
    try {
      const position = await positionDuTelephone();
      const liste = await chercherAdresses(texte, position);
      setResultats(liste);
      if (liste.length === 0) {
        dire("Je n'ai rien trouvé. Essaie encore.");
      } else if (liste.length === 1) {
        dire("J'ai trouvé un lieu. Touche pour l'écouter.");
      } else {
        dire(`J'ai trouvé ${liste.length} lieux. Touche pour les écouter.`);
      }
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
    setEnCours(false);
  }

  function choisirResultat(r: Resultat) {
    setChoisi(r);
    dire(r.libelle + ", " + texteDistance(r.distanceKm));
  }

  function confirmer() {
    if (choisi === null) return;
    router.push({
      pathname: "/trajet",
      params: {
        nom: choisi.libelle,
        lat: String(choisi.latitude),
        lon: String(choisi.longitude),
      },
    });
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#FFFFFF" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={100}
    >
      <Stack.Screen options={{ title: "Un autre endroit" }} />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        {message !== "" && (
          <Text style={{ fontSize: 22, color: "#B00020" }}>{message}</Text>
        )}

        {resultats !== null && resultats.length === 0 && (
          <Text style={{ fontSize: 96, textAlign: "center" }}>🤷</Text>
        )}

        {resultats?.map((r, index) => (
          <Pressable
            key={index}
            onPress={() => choisirResultat(r)}
            accessibilityRole="button"
            accessibilityLabel={r.libelle}
            style={{
              padding: 20,
              borderRadius: 20,
              borderWidth: 4,
              borderColor: choisi === r ? "#E91E63" : "#EEEEEE",
              backgroundColor: choisi === r ? "#FCE4EC" : "#FAFAFA",
              gap: 8,
            }}
          >
            <Text style={{ fontSize: 22, fontWeight: "bold" }}>
              📍 🔊 {r.libelle}
            </Text>
            {r.distanceKm !== null && (
              <Text style={{ fontSize: 22 }}>{texteDistance(r.distanceKm)}</Text>
            )}
          </Pressable>
        ))}
      </ScrollView>

      <View
        style={{
          padding: 16,
          gap: 12,
          borderTopWidth: 1,
          borderColor: "#EEEEEE",
        }}
      >
        {choisi !== null && (
          <Pressable
            onPress={confirmer}
            accessibilityRole="button"
            accessibilityLabel="Confirmer"
            style={{
              backgroundColor: "#2E7D32",
              paddingVertical: 20,
              borderRadius: 24,
              alignItems: "center",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
              ✔ Oui, on y va
            </Text>
          </Pressable>
        )}

        <TextInput
          value={texte}
          onChangeText={setTexte}
          placeholder="Nom du lieu ou adresse"
          returnKeyType="search"
          onSubmitEditing={chercher}
          style={{ borderWidth: 2, borderRadius: 16, padding: 16, fontSize: 24 }}
        />

        <Pressable
          onPress={chercher}
          disabled={enCours}
          accessibilityRole="button"
          accessibilityLabel="Chercher"
          style={{
            backgroundColor: enCours ? "#BDBDBD" : "#E91E63",
            paddingVertical: 20,
            borderRadius: 24,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "bold" }}>
            {enCours ? "Un instant..." : "🔍 Chercher"}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}