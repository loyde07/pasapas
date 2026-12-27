import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { texteDuree, texteHeure } from "../api/heure";
import { transportsDuTrajet, type Etape } from "../api/itineraire";
import {
  elementsDuTrajet,
  phraseDetail,
  phraseElement,
  type Element,
} from "../api/phrases";
import { trajetChoisi } from "../guidage/trajetEnCours";

const ROSE = "#E91E63";
const VERT = "#2E7D32";
const BLEU = "#1565C0";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

function emojiEtape(e: Etape): string {
  if (e.type === "marche") return "🚶";
  if (e.type === "bus") return "🚌";
  if (e.type === "train") return "🚆";
  if (e.type === "tram") return "🚊";
  if (e.type === "metro") return "🚇";
  return "🚍";
}

function GrandBouton(props: { emoji: string; texte: string; onPress: () => void; couleur: string }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        backgroundColor: props.couleur,
        paddingVertical: 16,
        borderRadius: 24,
        alignItems: "center",
        flex: 1,
      }}
    >
      <Text style={{ fontSize: 40 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "bold" }}>{props.texte}</Text>
    </Pressable>
  );
}

// Une carte du détail. Toucher la carte lit son contenu à voix haute.
function Carte(props: { fond: string; bord: string; parole: string; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={() => dire(props.parole)}
      accessibilityRole="button"
      accessibilityLabel={props.parole}
      style={{
        backgroundColor: props.fond,
        borderColor: props.bord,
        borderWidth: 3,
        borderRadius: 20,
        padding: 16,
        gap: 6,
      }}
    >
      {props.children}
      <Text style={{ fontSize: 22, position: "absolute", right: 14, top: 10 }}>🔊</Text>
    </Pressable>
  );
}

export default function TrajetDetail() {
  const choix = trajetChoisi();

  useEffect(() => {
    return () => {
      Speech.stop();
    };
  }, []);

  if (choix === null) {
    return (
      <View style={{ flex: 1, backgroundColor: "white", padding: 24, justifyContent: "center", gap: 20 }}>
        <Stack.Screen options={{ title: "Détail du trajet" }} />
        <Text style={{ fontSize: 24, textAlign: "center" }}>Aucun trajet choisi.</Text>
        <GrandBouton emoji="⬅️" texte="Retour" onPress={() => router.back()} couleur={ROSE} />
      </View>
    );
  }

  const { trajet, nomDestination } = choix;
  const elements: Element[] = elementsDuTrajet(trajet);

  function demarrer() {
    const transports = transportsDuTrajet(trajet)
      .map((t) => t.type + ":" + (t.reseau ?? ""))
      .join(",");
    if (transports === "") {
      router.push("/guidage"); // à pied seulement : pas de rappel de ticket
      return;
    }
    router.push({ pathname: "/rappels", params: { transports } });
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Détail du trajet" }} />

      {/* Résumé en haut */}
      <Pressable
        onPress={() => dire(phraseDetail(trajet, nomDestination))}
        style={{ padding: 16, borderBottomWidth: 1, borderColor: "#EEEEEE", gap: 4 }}
      >
        <Text style={{ fontSize: 30, fontWeight: "bold" }}>
          🕗 {texteHeure(trajet.departIso)} ➜ {texteHeure(trajet.arriveeIso)}
        </Text>
        <Text style={{ fontSize: 22 }}>
          ⏱ {texteDuree(trajet.dureeMin)}
          {trajet.correspondances > 0 ? "   🔁 " + trajet.correspondances : ""}
        </Text>
      </Pressable>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {elements.map((el, i) => {
          const parole = phraseElement(el, nomDestination);

          if (el.genre === "changement") {
            return (
              <Carte key={i} fond="#FFF3E0" bord="#FB8C00" parole={parole}>
                <Text style={{ fontSize: 28, fontWeight: "bold" }}>🔁 Changement</Text>
                <Text style={{ fontSize: 22 }}>
                  {el.minutes < 3 ? "⚠️ " : "⏳ "}
                  {el.minutes < 1 ? "Tout de suite" : "Attends " + texteDuree(el.minutes)}
                </Text>
                <Text style={{ fontSize: 20 }}>📍 {el.lieu}</Text>
              </Carte>
            );
          }

          const e = el.etape;
          if (e.type === "marche") {
            return (
              <Carte key={i} fond="#FAFAFA" bord="#EEEEEE" parole={parole}>
                <Text style={{ fontSize: 28, fontWeight: "bold" }}>
                  🚶 {texteDuree(e.dureeMin)}
                  {e.distanceM !== null ? "  ·  " + e.distanceM + " m" : ""}
                </Text>
                <Text style={{ fontSize: 20 }}>
                  ➜ {e.versNom === "END" ? nomDestination : e.versNom}
                </Text>
              </Carte>
            );
          }

          return (
            <Carte key={i} fond="#FCE4EC" bord={ROSE} parole={parole}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    backgroundColor: ROSE,
                    borderRadius: 16,
                    paddingVertical: 4,
                    paddingHorizontal: 14,
                  }}
                >
                  <Text style={{ fontSize: 34 }}>{emojiEtape(e)}</Text>
                  <Text style={{ color: "white", fontSize: 34, fontWeight: "bold" }}>{e.ligne}</Text>
                </View>
              </View>
              {e.direction && <Text style={{ fontSize: 22 }}>➜ {e.direction}</Text>}
              {el.attenteMin !== null && el.attenteMin >= 1 && (
                <Text style={{ fontSize: 20 }}>⏳ Attends {texteDuree(el.attenteMin)}</Text>
              )}
              <Text style={{ fontSize: 22, fontWeight: "bold" }}>
                🕗 {texteHeure(e.departIso)}  {e.depuisNom}
              </Text>
              <Text style={{ fontSize: 20 }}>
                ⏱ {texteDuree(e.dureeMin)}
                {e.arrets.length > 0 ? "  ·  " + e.arrets.length + " arrêt" + (e.arrets.length > 1 ? "s" : "") + " avant le tien" : ""}
              </Text>
              <Text style={{ fontSize: 22, fontWeight: "bold" }}>
                ⬇️ {texteHeure(e.arriveeIso)}  {e.versNom}
              </Text>
              <Text style={{ fontSize: 20 }}>
                🎫 {e.type === "train" ? "À acheter avant de monter" : "Ticket"}
              </Text>
            </Carte>
          );
        })}

        <Carte
          fond="#E8F5E9"
          bord={VERT}
          parole={"Tu arrives à " + nomDestination + "."}
        >
          <Text style={{ fontSize: 28, fontWeight: "bold" }}>🏁 {nomDestination}</Text>
          <Text style={{ fontSize: 22 }}>🕗 {texteHeure(trajet.arriveeIso)}</Text>
        </Carte>
      </ScrollView>

      <View style={{ flexDirection: "row", gap: 12, padding: 16, borderTopWidth: 1, borderColor: "#EEEEEE" }}>
        <GrandBouton
          emoji="🔊"
          texte="Tout écouter"
          onPress={() => dire(phraseDetail(trajet, nomDestination))}
          couleur={BLEU}
        />
        <GrandBouton emoji="▶️" texte="Démarrer" onPress={demarrer} couleur={VERT} />
      </View>
    </View>
  );
}