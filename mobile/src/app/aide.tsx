import { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import { listerContacts, type Contact } from "../db/contact";

const ROSE = "#E91E63";
const ROUGE = "#B71C1C";

export default function EcranAide() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [enCours, setEnCours] = useState(false);

  // Recharge la liste à chaque fois qu'on revient sur cet écran.
  useFocusEffect(
    useCallback(() => {
      listerContacts().then(setContacts);
    }, [])
  );

  useEffect(() => {
    Speech.speak("Tu as besoin d'aide ? Choisis une personne à appeler.", { language: "fr-FR" });
    return () => {
      Speech.stop();
    };
  }, []);

  function appeler(c: Contact) {
    Speech.speak("J'appelle " + c.nom, { language: "fr-FR" });
    Linking.openURL("tel:" + c.telephone);
  }
    function direNom(c: Contact) {
    Speech.stop();
    Speech.speak(c.nom, { language: "fr-FR" });
  }

  async function envoyerPosition(c: Contact) {
    const droit = await Location.requestForegroundPermissionsAsync();
    if (droit.status !== "granted") {
      Alert.alert("Position impossible", "L'application a besoin de ta position pour l'envoyer.");
      return;
    }
    setEnCours(true);
    try {
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const lien = "https://maps.google.com/?q=" + p.coords.latitude + "," + p.coords.longitude;
      const texte = "J'ai besoin d'aide. Voici où je suis : " + lien;
      const separateur = Platform.OS === "ios" ? "&" : "?";
      await Linking.openURL("sms:" + c.telephone + separateur + "body=" + encodeURIComponent(texte));
    } catch {
      Alert.alert("Position impossible", "Je n'arrive pas à trouver où tu es. Essaie d'appeler.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "white" }}
      contentContainerStyle={{ padding: 24, paddingTop: 60, gap: 20 }}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={{ fontSize: 28 }}>⬅️</Text>
      </Pressable>

      <Text style={{ fontSize: 28, fontWeight: "bold" }}>🆘 J'ai besoin d'aide</Text>

      {contacts.length === 0 ? (
        <Pressable
          onPress={() => router.push("/contact")}
          style={{ borderWidth: 2, borderColor: ROSE, borderRadius: 16, padding: 20, alignItems: "center" }}
        >
          <Text style={{ fontSize: 20, textAlign: "center" }}>
            👤 Ajoute d'abord une personne de confiance
          </Text>
        </Pressable>
      ) : (
        contacts.map((c) => (
          <View
            key={c.id}
            style={{ borderWidth: 2, borderColor: ROSE, borderRadius: 18, padding: 16, gap: 12 }}
          >
                        <Pressable
              onPress={() => direNom(c)}
              style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
            >
              <Text style={{ fontSize: 64 }}>{c.icone}</Text>
              <Text style={{ fontSize: 32, fontWeight: "bold", flex: 1 }}>{c.nom}</Text>
              <Text style={{ fontSize: 28 }}>🔊</Text>
            </Pressable>
            <Pressable
              onPress={() => appeler(c)}
              style={{ backgroundColor: ROSE, borderRadius: 14, padding: 18, alignItems: "center" }}
            >
              <Text style={{ color: "white", fontSize: 24, fontWeight: "bold" }}>📞 Appeler</Text>
            </Pressable>
            <Pressable
              onPress={() => envoyerPosition(c)}
              disabled={enCours}
              style={{
                borderWidth: 2,
                borderColor: ROSE,
                borderRadius: 14,
                padding: 16,
                alignItems: "center",
                opacity: enCours ? 0.5 : 1,
              }}
            >
              <Text style={{ fontSize: 20 }}>
                {enCours ? "⏳ Je cherche où tu es…" : "💬 Envoyer ma position"}
              </Text>
            </Pressable>
          </View>
        ))
      )}

      <View style={{ height: 2, backgroundColor: "#DDD", marginVertical: 8 }} />

      <Text style={{ fontSize: 18, textAlign: "center" }}>
        Danger : ambulance, police, pompiers
      </Text>
      <Pressable
        onPress={() => Linking.openURL("tel:112")}
        style={{ backgroundColor: ROUGE, borderRadius: 16, padding: 22, alignItems: "center" }}
      >
        <Text style={{ color: "white", fontSize: 28, fontWeight: "bold" }}>🚨 Appeler le 112</Text>
      </Pressable>
    </ScrollView>
  );
}