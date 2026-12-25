import * as Location from "expo-location";
import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { chercherAdresses, Position, Resultat } from "../api/adresses";
import { IMAGES_LIEUX, ImageLieu } from "../constantes/images";
import { ajouterLieu } from "../db/lieux";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

async function positionDuTelephone(): Promise<Position | undefined> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return undefined;
    const p = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: p.coords.latitude, longitude: p.coords.longitude };
  } catch {
    return undefined;
  }
}

export default function LieuAdresse() {
  const [nom, setNom] = useState("");
  const [adresse, setAdresse] = useState("");
  const [image, setImage] = useState<ImageLieu | null>(null);
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function chercher() {
    if (adresse.trim() === "") {
      setMessage("Écris une adresse");
      return;
    }
    setEnCours(true);
    setMessage("");
    setChoisi(null);
    setResultats(null);
    try {
      const position = await positionDuTelephone();
      const liste = await chercherAdresses(adresse, position);
      setResultats(liste);
      if (liste.length === 0) {
        setMessage("Adresse introuvable. Essaie avec la rue et la ville.");
        dire("Aucun lieu trouvé.");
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
    dire(r.libelle);
  }

  async function enregistrer() {
    if (choisi === null) return;
    const nomFinal = nom.trim() !== "" ? nom.trim() : image?.nom ?? "";
    if (nomFinal === "") {
      setMessage("Écris un nom ou choisis une image");
      dire("Écris un nom ou choisis une image.");
      return;
    }
    try {
      await ajouterLieu(
        nomFinal,
        choisi.libelle,
        choisi.latitude,
        choisi.longitude,
        image?.id ?? null
      );
      dire("Lieu enregistré : " + nomFinal);
      router.navigate("/lieux");
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
  }

  const champ = {
    borderWidth: 2,
    borderRadius: 16,
    padding: 16,
    fontSize: 24,
  } as const;

  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 16 }}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Stack.Screen options={{ title: "Écrire l'adresse" }} />

      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Nom du lieu</Text>
      <TextInput
        value={nom}
        onChangeText={setNom}
        placeholder="Maison"
        style={champ}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {IMAGES_LIEUX.map((i) => (
          <Pressable
            key={i.id}
            onPress={() => {
              setImage(i);
              dire(i.nom);
            }}
            accessibilityRole="button"
            accessibilityLabel={i.nom}
            style={{
              padding: 10,
              borderRadius: 16,
              borderWidth: 3,
              borderColor: image?.id === i.id ? "#E91E63" : "#EEEEEE",
              backgroundColor: image?.id === i.id ? "#FCE4EC" : "#FAFAFA",
            }}
          >
            <Text style={{ fontSize: 36 }}>{i.emoji}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Adresse</Text>
      <TextInput
        value={adresse}
        onChangeText={setAdresse}
        placeholder="Rue, numéro, ville"
        style={champ}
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

      {message !== "" && (
        <Text style={{ fontSize: 22, color: "#B00020" }}>{message}</Text>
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
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "bold" }}>
            🔊 {r.libelle}
          </Text>
        </Pressable>
      ))}

      {choisi !== null && (
        <Pressable
          onPress={enregistrer}
          accessibilityRole="button"
          accessibilityLabel="Enregistrer"
          style={{
            backgroundColor: "#2E7D32",
            paddingVertical: 24,
            borderRadius: 24,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
            ✔ Enregistrer
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}