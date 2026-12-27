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
import BoutonMicro from "../composants/BoutonMicro";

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

  async function chercher(voix?: string, autres: string[] = []) {
    const recherche = voix ?? texte;
    if (recherche.trim() === "") {
      setMessage("Écris un lieu ou une adresse");
      return;
    }
    setEnCours(true);
    setMessage("");
    setChoisi(null);
    setResultats(null);
    try {
      const position = await positionDuTelephone();
      let liste = await chercherAdresses(recherche, position);
      // Rien trouvé avec la première façon de comprendre : on essaie les autres
      if (voix !== undefined && liste.length === 0) {
        for (const autre of autres) {
          liste = await chercherAdresses(autre, position);
          if (liste.length > 0) break;
        }
      }
      // Recherche par la voix : on propose tout de suite le premier lieu, à confirmer
      if (voix !== undefined && liste.length > 0) {
        setChoisi(liste[0]);
        setResultats(liste);
        dire("Tu veux aller à " + liste[0].libelle + " ? Touche oui ou non.");
        setEnCours(false);
        return;
      }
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

  function surTexteDit(dit: string, autres: string[]) {
    setTexte(dit);
    chercher(dit, autres);
  }

  function refuser() {
    setChoisi(null);
    dire("D'accord. Dis-moi encore où tu veux aller.");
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
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable
              onPress={refuser}
              accessibilityRole="button"
              accessibilityLabel="Non"
              style={{
                flex: 1,
                backgroundColor: "#757575",
                paddingVertical: 20,
                borderRadius: 24,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>✖ Non</Text>
            </Pressable>
            <Pressable
              onPress={confirmer}
              accessibilityRole="button"
              accessibilityLabel="Oui, on y va"
              style={{
                flex: 2,
                backgroundColor: "#2E7D32",
                paddingVertical: 20,
                borderRadius: 24,
                alignItems: "center",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>✔ Oui, on y va</Text>
            </Pressable>
          </View>
        )}

        <BoutonMicro invite="Dis le nom du lieu où tu veux aller." onTexte={surTexteDit} />

        <TextInput
          value={texte}
          onChangeText={setTexte}
          placeholder="Nom du lieu ou adresse"
          returnKeyType="search"
          onSubmitEditing={() => chercher()}
          style={{ borderWidth: 2, borderRadius: 16, padding: 16, fontSize: 24 }}
        />

        <Pressable
          onPress={() => chercher()}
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