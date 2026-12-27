import { Stack } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { decalageBelgique } from "../api/heure";
import {
  arreterSuivi,
  compterPoints,
  demarrerSuivi,
  derniersPoints,
  effacerPoints,
  PointSuivi,
  premierPoint,
  suiviActif,
} from "../suivi/suivi";

function deuxChiffres(n: number): string {
  return n < 10 ? "0" + n : String(n);
}

// 14:05:32 en heure belge
function heureAvecSecondes(instant: number): string {
  const d = new Date(instant);
  const decale = new Date(instant + decalageBelgique(d) * 3600 * 1000);
  return (
    deuxChiffres(decale.getUTCHours()) + ":" +
    deuxChiffres(decale.getUTCMinutes()) + ":" +
    deuxChiffres(decale.getUTCSeconds())
  );
}

function Bouton(props: { texte: string; couleur: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      style={{
        backgroundColor: props.couleur,
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: "center",
      }}
    >
      <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "bold" }}>{props.texte}</Text>
    </Pressable>
  );
}

export default function TestSuivi() {
  const [actif, setActif] = useState(false);
  const [nombre, setNombre] = useState(0);
  const [premier, setPremier] = useState<PointSuivi | null>(null);
  const [derniers, setDerniers] = useState<PointSuivi[]>([]);
  const [message, setMessage] = useState("");

  const actualiser = useCallback(async () => {
    setActif(await suiviActif());
    setNombre(await compterPoints());
    setPremier(await premierPoint());
    setDerniers(await derniersPoints(12));
  }, []);

  async function demarrer() {
    setMessage("");
    const resultat = await demarrerSuivi();
    if (resultat === "refus-position") {
      setMessage("Position refusée. Autorise la position dans les réglages.");
    } else if (resultat === "refus-arriere-plan") {
      setMessage(
        "Choisis « Toujours autoriser » : Réglages > Applications > mobile > Autorisations > Position."
      );
    } else {
      setMessage("Suivi démarré. Éteins l'écran et marche quelques minutes.");
    }
    await actualiser();
  }

  async function arreter() {
    await arreterSuivi();
    setMessage("Suivi arrêté.");
    await actualiser();
  }

  async function effacer() {
    await effacerPoints();
    await actualiser();
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Test du suivi" }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Text style={{ fontSize: 22, fontWeight: "bold" }}>
          Suivi : {actif ? "EN COURS" : "arrêté"}
        </Text>
        <Text style={{ fontSize: 20 }}>Positions reçues : {nombre}</Text>
        {premier && derniers.length > 0 && (
          <Text style={{ fontSize: 16 }}>
            De {heureAvecSecondes(premier.instant)} à {heureAvecSecondes(derniers[0].instant)}
          </Text>
        )}
        {message !== "" && <Text style={{ fontSize: 16, color: "#C2185B" }}>{message}</Text>}

        <Bouton texte="▶ Démarrer le suivi" couleur="#2E7D32" onPress={demarrer} />
        <Bouton texte="⏹ Arrêter le suivi" couleur="#9E9E9E" onPress={arreter} />
        <Bouton texte="🔄 Actualiser" couleur="#1565C0" onPress={actualiser} />
        <Bouton texte="🗑 Effacer les points" couleur="#C62828" onPress={effacer} />

        <Text style={{ fontSize: 18, fontWeight: "bold", marginTop: 8 }}>
          Les 12 dernières positions
        </Text>
        {derniers.map((p) => (
          <Text key={p.id} style={{ fontSize: 14, fontFamily: "monospace" }}>
            {heureAvecSecondes(p.instant)} {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)} (±
            {p.precision !== null ? Math.round(p.precision) : "?"} m)
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}