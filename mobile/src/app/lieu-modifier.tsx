import * as Location from "expo-location";
import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { ADRESSE_INCONNUE, adresseParlee, chercherAdresses, Position, Resultat } from "../api/adresses";
import { IMAGES_LIEUX } from "../constantes/images";
import BoutonMicro from "../composants/BoutonMicro";
import EcranDoublon from "../composants/EcranDoublon";
import { Lieu, modifierLieu, NouveauLieu, supprimerLieu, trouverDoublon, trouverLieu } from "../db/lieux";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

async function positionDuTelephone(): Promise<Position | undefined> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return undefined;
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: p.coords.latitude, longitude: p.coords.longitude };
  } catch {
    return undefined;
  }
}

export default function LieuModifier() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [lieu, setLieu] = useState<Lieu | null>(null);
  const [nom, setNom] = useState("");
  const [imageId, setImageId] = useState<string | null>(null);
  const [adresse, setAdresse] = useState("");
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [attente, setAttente] = useState<{ nouveau: NouveauLieu; ancien: Lieu } | null>(null);

  useEffect(() => {
    trouverLieu(Number(id)).then((l) => {
      if (!l) return;
      setLieu(l);
      setNom(l.nom);
      setImageId(l.icone);
      setAdresse(l.adresse === ADRESSE_INCONNUE ? "" : l.adresse);
      dire("Tu peux changer le nom, l'image ou l'adresse.");
    });
    return () => {
      Speech.stop();
    };
  }, [id]);

  // « voix » = l'adresse dite à voix haute ; « autres » = les autres façons dont le téléphone l'a comprise
  async function chercher(voix?: string, autres: string[] = []) {
    const recherche = voix ?? adresse;
    if (recherche.trim() === "") {
      setMessage("Écris une adresse");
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
      setResultats(liste);
      if (liste.length === 0) {
        setMessage("Adresse introuvable. Essaie avec la rue et la ville.");
        dire("Aucun lieu trouvé.");
      } else if (voix !== undefined) {
        // Adresse dite à voix haute : on choisit la première et on la lit
        setChoisi(liste[0]);
        dire(
          "J'ai trouvé " +
            liste.length +
            (liste.length > 1 ? " adresses" : " adresse") +
            ". La première est : " +
            adresseParlee(liste[0].libelle) +
            ". Touche celle qui convient, puis enregistrer."
        );
      } else {
        dire(
          liste.length === 1
            ? "J'ai trouvé un lieu. Touche pour l'écouter."
            : "J'ai trouvé " + liste.length + " lieux. Touche pour les écouter."
        );
      }
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
    setEnCours(false);
  }

  // aSupprimer = l'autre lieu qui porte le même nom (si on choisit de le remplacer)
  async function sauver(n: NouveauLieu, aSupprimer: Lieu | null) {
    if (lieu === null) return;
    if (aSupprimer) await supprimerLieu(aSupprimer.id);
    await modifierLieu(lieu.id, n.nom, n.adresse, n.latitude, n.longitude, n.icone);
    dire("C'est enregistré.");
    router.back();
  }

  async function enregistrer() {
    if (lieu === null) return;
    const image = IMAGES_LIEUX.find((i) => i.id === imageId);
    const nomFinal = nom.trim() !== "" ? nom.trim() : image?.nom ?? "";
    if (nomFinal === "") {
      setMessage("Écris un nom ou choisis une image");
      dire("Écris un nom ou choisis une image.");
      return;
    }
    // Si on n'a pas choisi de nouvelle adresse, on garde l'ancienne
    const libelle = choisi ? choisi.libelle : lieu.adresse;
    const lat = choisi ? choisi.latitude : lieu.latitude;
    const lon = choisi ? choisi.longitude : lieu.longitude;
    try {
      const nouveau: NouveauLieu = { nom: nomFinal, adresse: libelle, latitude: lat, longitude: lon, icone: imageId };
      const ancien = await trouverDoublon(nomFinal, lieu.id);
      if (ancien) {
        setAttente({ nouveau, ancien });
      } else {
        await sauver(nouveau, null);
      }
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
  }

  const champ = { borderWidth: 2, borderRadius: 16, padding: 16, fontSize: 24 } as const;

  if (lieu === null) {
    return (
      <View style={{ flex: 1, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
        <Stack.Screen options={{ title: "Modifier" }} />
        <Text style={{ fontSize: 80 }}>⏳</Text>
      </View>
    );
  }

  if (attente) {
    return (
      <EcranDoublon
        ancien={attente.ancien}
        onRemplacer={() => sauver(attente.nouveau, attente.ancien)}
        onGarderLesDeux={() => sauver(attente.nouveau, null)}
        onAnnuler={() => {
          setAttente(null);
          dire("D'accord, je n'enregistre rien.");
        }}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 16 }}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Stack.Screen options={{ title: "Modifier le lieu" }} />

      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Nom du lieu</Text>
      <TextInput value={nom} onChangeText={setNom} placeholder="Maison" style={champ} />
      <BoutonMicro
        petit="Dire le nom"
        invite="Dis le nouveau nom du lieu."
        onTexte={(dit) => {
          setNom(dit);
          dire("Le nom est : " + dit);
        }}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {IMAGES_LIEUX.map((i) => (
          <Pressable
            key={i.id}
            onPress={() => {
              setImageId(i.id);
              dire(i.nom);
            }}
            accessibilityRole="button"
            accessibilityLabel={i.nom}
            style={{
              padding: 10,
              borderRadius: 16,
              borderWidth: 3,
              borderColor: imageId === i.id ? "#E91E63" : "#EEEEEE",
              backgroundColor: imageId === i.id ? "#FCE4EC" : "#FAFAFA",
            }}
          >
            <Text style={{ fontSize: 36 }}>{i.emoji}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Adresse</Text>
      <BoutonMicro
        petit="Dire l'adresse"
        invite="Dis la nouvelle adresse. Par exemple : rue de la gare, Verviers."
        onTexte={(dit, autres) => {
          setAdresse(dit);
          chercher(dit, autres);
        }}
      />
      <TextInput
        value={adresse}
        onChangeText={(t) => {
          setAdresse(t);
          setChoisi(null);
        }}
        placeholder="Rue, numéro, ville"
        style={champ}
      />

      <Pressable
        onPress={() => chercher()}
        disabled={enCours}
        accessibilityRole="button"
        accessibilityLabel="Chercher cette adresse"
        style={{
          backgroundColor: enCours ? "#BDBDBD" : "#1565C0",
          paddingVertical: 18,
          borderRadius: 24,
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 24, fontWeight: "bold" }}>
          {enCours ? "Un instant..." : "🔍 Chercher cette adresse"}
        </Text>
      </Pressable>

      {message !== "" && <Text style={{ fontSize: 22, color: "#B00020" }}>{message}</Text>}

      {resultats?.map((r, index) => (
        <Pressable
          key={index}
          onPress={() => {
            setChoisi(r);
            dire(r.libelle);
          }}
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
          <Text style={{ fontSize: 22, fontWeight: "bold" }}>🔊 {r.libelle}</Text>
        </Pressable>
      ))}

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
        <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>✔ Enregistrer</Text>
      </Pressable>
    </ScrollView>
  );
}