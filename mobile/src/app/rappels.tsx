import * as Battery from "expo-battery";
import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

// En dessous de ce niveau, on prévient (0.2 = 20 %)
const NIVEAU_FAIBLE = 0.2;

// Les transports arrivent sous la forme « train:SNCB,tram:STIB »
type Transport = { type: string; reseau: string };

function lireTransports(texte: string | undefined): Transport[] {
  if (!texte) return [];
  return texte
    .split(",")
    .filter((morceau) => morceau.length > 0)
    .map((morceau) => {
      const [type, reseau] = morceau.split(":");
      return { type, reseau: reseau ?? "" };
    });
}

function emoji(type: string): string {
  if (type === "train") return "🚆";
  if (type === "bus") return "🚌";
  if (type === "tram") return "🚊";
  if (type === "metro") return "🚇";
  return "🚍";
}

function motVoix(type: string): string {
  if (type === "train") return "le train";
  if (type === "bus") return "le bus";
  if (type === "tram") return "le tram";
  if (type === "metro") return "le métro";
  return "le transport";
}

function listeParlee(transports: Transport[]): string {
  const mots = transports.map((t) => motVoix(t.type));
  if (mots.length <= 1) return mots.join("");
  return mots.slice(0, -1).join(", ") + " et " + mots[mots.length - 1];
}

function Bouton(props: {
  emoji: string;
  texte: string;
  couleur: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        flex: 1,
        backgroundColor: props.couleur,
        paddingVertical: 20,
        borderRadius: 24,
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: 44 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "bold" }}>
        {props.texte}
      </Text>
    </Pressable>
  );
}

export default function Rappels() {
  const { transports: paramTransports } = useLocalSearchParams<{ transports?: string }>();
  const transports = lireTransports(paramTransports);
  const avecTrain = transports.some((t) => t.type === "train");
  const autres = transports.filter((t) => t.type !== "train");

  const [batterieFaible, setBatterieFaible] = useState(false);
  const [sansTicket, setSansTicket] = useState(false);

  function phraseQuestion(faible: boolean): string {
    return (
      "Avant de partir. Pour ce trajet, il te faut un ticket pour " +
      listeParlee(transports) +
      ". Tu as tes tickets ?" +
      (faible ? " Attention, ta batterie est presque vide." : "")
    );
  }

  function phraseAide(): string {
    let texte = "Pas de problème. ";
    if (avecTrain) {
      texte +=
        "Pour le train, tu dois acheter ton ticket avant de monter. " +
        "Va à l'automate ou au guichet de la gare. ";
      if (autres.length > 0) {
        texte += "Pour " + listeParlee(autres) + ", demande de l'aide.";
      }
    } else {
      texte += "Il te faut un ticket avant de monter. Demande de l'aide pour en acheter un.";
    }
    return texte;
  }

  useEffect(() => {
    async function verifier() {
      let faible = false;
      try {
        const niveau = await Battery.getBatteryLevelAsync();
        // -1 veut dire « on ne sait pas »
        faible = niveau >= 0 && niveau < NIVEAU_FAIBLE;
      } catch {
        faible = false;
      }
      setBatterieFaible(faible);
      dire(phraseQuestion(faible));
    }
    verifier();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pasDeTicket() {
    setSansTicket(true);
    dire(phraseAide());
  }

    function partir() {
    Speech.stop();
    router.push("/guidage");
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Avant de partir" }} />

      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          padding: 24,
        }}
      >
        {!sansTicket && (
          <Pressable
            onPress={() => dire(phraseQuestion(false))}
            accessibilityRole="button"
            accessibilityLabel="Écouter la question sur les tickets"
            style={{ alignItems: "center", gap: 16 }}
          >
            <Text style={{ fontSize: 100 }}>🎫</Text>
            <View style={{ flexDirection: "row", gap: 24, flexWrap: "wrap", justifyContent: "center" }}>
              {transports.map((t, i) => (
                <View key={i} style={{ alignItems: "center" }}>
                  <Text style={{ fontSize: 64 }}>{emoji(t.type)}</Text>
                  <Text style={{ fontSize: 22, fontWeight: "bold" }}>{t.reseau}</Text>
                </View>
              ))}
            </View>
            <Text style={{ fontSize: 28 }}>🔊</Text>
          </Pressable>
        )}

        {sansTicket && (
          <Pressable
            onPress={() => dire(phraseAide())}
            accessibilityRole="button"
            accessibilityLabel="Écouter l'aide pour acheter un ticket"
            style={{ alignItems: "center", gap: 16 }}
          >
            <Text style={{ fontSize: 100 }}>🎫❓</Text>
            {avecTrain && (
              <>
                <Text style={{ fontSize: 24, fontWeight: "bold" }}>
                  🚆 Achète-le avant de monter
                </Text>
                <Text style={{ fontSize: 80 }}>🏢</Text>
                <Text style={{ fontSize: 24, textAlign: "center" }}>
                  Automate ou guichet{"\n"}de la gare
                </Text>
              </>
            )}
            {autres.length > 0 && (
              <>
                <Text style={{ fontSize: 24, fontWeight: "bold", textAlign: "center" }}>
                  {autres.map((t) => emoji(t.type)).join(" ")} Il te faut un ticket
                </Text>
                <Text style={{ fontSize: 80 }}>🙋</Text>
                <Text style={{ fontSize: 24, textAlign: "center" }}>Demande de l'aide</Text>
              </>
            )}
            <Text style={{ fontSize: 28 }}>🔊</Text>
          </Pressable>
        )}

        {batterieFaible && (
          <Pressable
            onPress={() => dire("Attention, ta batterie est presque vide.")}
            accessibilityRole="button"
            accessibilityLabel="Batterie presque vide"
            style={{
              alignItems: "center",
              gap: 8,
              padding: 16,
              borderRadius: 20,
              backgroundColor: "#FFEBEE",
            }}
          >
            <Text style={{ fontSize: 64 }}>🔋</Text>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: "#C62828" }}>
              Batterie faible
            </Text>
          </Pressable>
        )}
      </View>

      <View
        style={{
          flexDirection: "row",
          gap: 12,
          padding: 16,
          borderTopWidth: 1,
          borderColor: "#EEEEEE",
        }}
      >
        {!sansTicket ? (
          <>
            <Bouton emoji="✖" texte="Il m'en manque" couleur="#9E9E9E" onPress={pasDeTicket} />
            <Bouton emoji="✔" texte="J'ai tout" couleur="#2E7D32" onPress={partir} />
          </>
        ) : (
          <>
            <Bouton emoji="✖" texte="Je reste" couleur="#9E9E9E" onPress={() => router.back()} />
            <Bouton emoji="✔" texte="J'ai tout" couleur="#2E7D32" onPress={partir} />
          </>
        )}
      </View>
    </View>
  );
}