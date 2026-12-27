import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { adresseDepuisPosition, adresseParlee, ADRESSE_INCONNUE } from "../api/adresses";
import { trouverImage } from "../constantes/images";
import { Lieu, modifierLieu, supprimerLieu, trouverLieu } from "../db/lieux";

const ROSE = "#E91E63";
const VERT = "#2E7D32";
const BLEU = "#1565C0";
const ROUGE = "#B71C1C";
const GRIS = "#757575";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

function Bouton(props: { emoji: string; texte: string; couleur: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        flex: 1,
        backgroundColor: props.couleur,
        borderRadius: 24,
        paddingVertical: 18,
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: 44 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "bold", textAlign: "center" }}>
        {props.texte}
      </Text>
    </Pressable>
  );
}

export default function LieuFiche() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [lieu, setLieu] = useState<Lieu | null>(null);
  const [introuvable, setIntrouvable] = useState(false);
  const [suppression, setSuppression] = useState(false);

  // À chaque fois que l'écran s'affiche (aussi au retour de « Modifier »)
  useFocusEffect(
    useCallback(() => {
      let actif = true;
      async function charger() {
        setSuppression(false);
        let l = await trouverLieu(Number(id));
        if (!actif) return;
        if (!l) {
          setIntrouvable(true);
          return;
        }
        // Lieu enregistré avec « Je suis ici » : on cherche son adresse maintenant
        if (l.adresse === ADRESSE_INCONNUE) {
          const trouvee = await adresseDepuisPosition({ latitude: l.latitude, longitude: l.longitude });
          if (trouvee && actif) {
            await modifierLieu(l.id, l.nom, trouvee, l.latitude, l.longitude, l.icone);
            l = await trouverLieu(Number(id));
            if (!l || !actif) return;
          }
        }
        setLieu(l);
        dire(
          l.nom +
            (l.adresse === ADRESSE_INCONNUE
              ? ". Je ne connais pas encore l'adresse."
              : ". " + adresseParlee(l.adresse))
        );
      }
      charger();
      return () => {
        actif = false;
        Speech.stop();
      };
    }, [id])
  );

  if (introuvable) {
    return (
      <View style={{ flex: 1, backgroundColor: "white", padding: 24, justifyContent: "center", gap: 20 }}>
        <Stack.Screen options={{ title: "Lieu" }} />
        <Text style={{ fontSize: 24, textAlign: "center" }}>Ce lieu n'existe plus.</Text>
        <Bouton emoji="⬅️" texte="Retour" couleur={ROSE} onPress={() => router.navigate("/lieux")} />
      </View>
    );
  }
  if (lieu === null) {
    return (
      <View style={{ flex: 1, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
        <Stack.Screen options={{ title: "Lieu" }} />
        <Text style={{ fontSize: 80 }}>⏳</Text>
      </View>
    );
  }

  const inconnue = lieu.adresse === ADRESSE_INCONNUE;
  const emoji = trouverImage(lieu.icone)?.emoji ?? "📍";

  async function supprimer() {
    if (lieu === null) return;
    await supprimerLieu(lieu.id);
    dire("Lieu supprimé.");
    router.navigate("/lieux");
  }

  if (suppression) {
    return (
      <View style={{ flex: 1, backgroundColor: "#FFEBEE", padding: 24, justifyContent: "center", gap: 24 }}>
        <Stack.Screen options={{ title: "Supprimer ?" }} />
        <Text style={{ fontSize: 90, textAlign: "center" }}>🗑</Text>
        <Text style={{ fontSize: 34, fontWeight: "bold", textAlign: "center" }}>
          {emoji} {lieu.nom}
        </Text>
        <Text style={{ fontSize: 26, textAlign: "center" }}>Supprimer ce lieu ?</Text>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Bouton
            emoji="✖"
            texte="Non"
            couleur={GRIS}
            onPress={() => {
              setSuppression(false);
              dire("D'accord, je garde ce lieu.");
            }}
          />
          <Bouton emoji="✔" texte="Oui, supprimer" couleur={ROUGE} onPress={supprimer} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Mon lieu" }} />

      <ScrollView contentContainerStyle={{ padding: 24, alignItems: "center", gap: 14 }}>
        <Text style={{ fontSize: 110 }}>{emoji}</Text>
        <Text style={{ fontSize: 36, fontWeight: "bold", textAlign: "center" }}>{lieu.nom}</Text>

        <Pressable
          onPress={() =>
            dire(inconnue ? "Je ne connais pas encore l'adresse." : adresseParlee(lieu.adresse))
          }
          accessibilityRole="button"
          accessibilityLabel={"Écouter l'adresse"}
          style={{
            alignSelf: "stretch",
            backgroundColor: "#E3F2FD",
            borderRadius: 20,
            padding: 20,
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "bold" }}>📍 Adresse</Text>
          <Text style={{ fontSize: 26 }}>
            {inconnue ? "Adresse inconnue" : lieu.adresse}
          </Text>
          <Text style={{ fontSize: 20, color: BLEU }}>🔊 Touche pour écouter</Text>
        </Pressable>
      </ScrollView>

      <View style={{ gap: 12, padding: 16, borderTopWidth: 1, borderColor: "#EEEEEE" }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Bouton
            emoji="🔊"
            texte="Écouter l'adresse"
            couleur={BLEU}
            onPress={() =>
              dire(
                lieu.nom +
                  ". " +
                  (inconnue ? "Je ne connais pas encore l'adresse." : adresseParlee(lieu.adresse))
              )
            }
          />
          <Bouton
            emoji="🚌"
            texte="Y aller"
            couleur={VERT}
            onPress={() => router.push({ pathname: "/trajet", params: { id: String(lieu.id) } })}
          />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Bouton
            emoji="✏️"
            texte="Modifier"
            couleur={ROSE}
            onPress={() => router.push({ pathname: "/lieu-modifier", params: { id: String(lieu.id) } })}
          />
          <Bouton
            emoji="🗑"
            texte="Supprimer"
            couleur={ROUGE}
            onPress={() => {
              setSuppression(true);
              dire("Supprimer " + lieu.nom + " ? Touche oui ou non.");
            }}
          />
        </View>
      </View>
    </View>
  );
}