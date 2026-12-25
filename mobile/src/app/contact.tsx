import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Speech from "expo-speech";
import {
  ICONES,
  MAX_CONTACTS,
  ajouterContact,
  listerContacts,
  modifierContact,
  numeroValide,
  supprimerContact,
  type Contact,
} from "../db/contact";

const ROSE = "#E91E63";

function direNom(nom: string) {
  Speech.stop();
  Speech.speak(nom, { language: "fr-FR" });
}

export default function EcranContact() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [charge, setCharge] = useState(false);
  const [edition, setEdition] = useState(false);
  const [idEnCours, setIdEnCours] = useState<number | null>(null); // null = nouvelle personne
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [icone, setIcone] = useState(ICONES[0]);

  async function recharger() {
    const liste = await listerContacts();
    setContacts(liste);
    setEdition(liste.length === 0);
    setIdEnCours(null);
    setNom("");
    setTelephone("");
    setIcone(ICONES[0]);
    setCharge(true);
  }

  useEffect(() => {
    recharger();
    return () => {
      Speech.stop();
    };
  }, []);

  function nouvelle() {
    setIdEnCours(null);
    setNom("");
    setTelephone("");
    setIcone(ICONES[0]);
    setEdition(true);
  }

  function changer(c: Contact) {
    setIdEnCours(c.id);
    setNom(c.nom);
    setTelephone(c.telephone);
    setIcone(ICONES.includes(c.icone) ? c.icone : ICONES[0]);
    setEdition(true);
  }

  async function sauver() {
    if (nom.trim().length === 0 || !numeroValide(telephone)) {
      Alert.alert("Il manque quelque chose", "Écris un prénom et un numéro de téléphone.");
      return;
    }
    if (idEnCours === null) {
      const ok = await ajouterContact(nom, telephone, icone);
      if (!ok) {
        Alert.alert("C'est complet", "Tu peux garder 3 personnes au maximum.");
      }
    } else {
      await modifierContact(idEnCours, nom, telephone, icone);
    }
    await recharger();
  }

  function appeler(c: Contact) {
    Speech.stop();
    Speech.speak("J'appelle " + c.nom, { language: "fr-FR" });
    Linking.openURL("tel:" + c.telephone);
  }

  function effacer(c: Contact) {
    Alert.alert("Supprimer ?", "Tu veux enlever " + c.nom + " ?", [
      { text: "Non", style: "cancel" },
      {
        text: "Oui, supprimer",
        style: "destructive",
        onPress: async () => {
          await supprimerContact(c.id);
          await recharger();
        },
      },
    ]);
  }

  if (!charge) return <View style={{ flex: 1, backgroundColor: "white" }} />;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: "white" }}
      contentContainerStyle={{ padding: 24, paddingTop: 60 }}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={{ fontSize: 28 }}>⬅️</Text>
      </Pressable>

      <Text style={{ fontSize: 26, fontWeight: "bold", marginTop: 16 }}>
        👤 Mes personnes de confiance
      </Text>

      {edition ? (
        <View style={{ marginTop: 24, gap: 14 }}>
          <Text style={{ fontSize: 18 }}>Image</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {ICONES.map((i) => (
              <Pressable
                key={i}
                onPress={() => setIcone(i)}
                style={{
                  borderWidth: 3,
                  borderColor: i === icone ? ROSE : "#DDDDDD",
                  borderRadius: 14,
                  padding: 8,
                }}
              >
                <Text style={{ fontSize: 40 }}>{i}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={{ fontSize: 18 }}>Prénom</Text>
          <TextInput
            value={nom}
            onChangeText={setNom}
            placeholder="Ex : Maman"
            style={{ borderWidth: 2, borderColor: ROSE, borderRadius: 12, padding: 14, fontSize: 20 }}
          />
          <Text style={{ fontSize: 18 }}>Numéro de téléphone</Text>
          <TextInput
            value={telephone}
            onChangeText={setTelephone}
            placeholder="Ex : 0470 12 34 56"
            keyboardType="phone-pad"
            style={{ borderWidth: 2, borderColor: ROSE, borderRadius: 12, padding: 14, fontSize: 20 }}
          />
          <Pressable
            onPress={sauver}
            style={{ backgroundColor: ROSE, borderRadius: 16, padding: 18, alignItems: "center" }}
          >
            <Text style={{ color: "white", fontSize: 22, fontWeight: "bold" }}>✅ Enregistrer</Text>
          </Pressable>
          {contacts.length > 0 && (
            <Pressable onPress={recharger} style={{ alignItems: "center", padding: 10 }}>
              <Text style={{ fontSize: 18 }}>Annuler</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={{ marginTop: 24, gap: 20 }}>
          {contacts.map((c) => (
            <View
              key={c.id}
              style={{ borderWidth: 2, borderColor: ROSE, borderRadius: 18, padding: 16, gap: 12 }}
            >
              {/* Appuyer sur l'image ou le nom : le prénom est prononcé */}
              <Pressable
                onPress={() => direNom(c.nom)}
                style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
              >
                <Text style={{ fontSize: 64 }}>{c.icone}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 30, fontWeight: "bold" }}>{c.nom}</Text>
                  <Text style={{ fontSize: 16, color: "#757575" }}>{c.telephone}</Text>
                </View>
                <Text style={{ fontSize: 28 }}>🔊</Text>
              </Pressable>
              <Pressable
                onPress={() => appeler(c)}
                style={{ backgroundColor: ROSE, borderRadius: 14, padding: 18, alignItems: "center" }}
              >
                <Text style={{ color: "white", fontSize: 24, fontWeight: "bold" }}>📞 Appeler</Text>
              </Pressable>
              <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
                <Pressable onPress={() => changer(c)} style={{ padding: 8 }}>
                  <Text style={{ fontSize: 18 }}>✏️ Changer</Text>
                </Pressable>
                <Pressable onPress={() => effacer(c)} style={{ padding: 8 }}>
                  <Text style={{ fontSize: 18 }}>🗑 Supprimer</Text>
                </Pressable>
              </View>
            </View>
          ))}

          {contacts.length < MAX_CONTACTS && (
            <Pressable
              onPress={nouvelle}
              style={{ borderWidth: 2, borderColor: ROSE, borderRadius: 16, padding: 16, alignItems: "center" }}
            >
              <Text style={{ fontSize: 20 }}>➕ Ajouter une personne</Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}