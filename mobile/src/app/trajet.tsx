import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { chercherTrajets, Etape, Trajet, transportsDuTrajet } from "../api/itineraire";
import { texteDuree, texteHeure } from "../api/heure";
import { phraseDetail, phraseResume } from "../api/phrases";
import { positionDuTelephone } from "../api/position";
import { HEURE_TEST } from "../config";
import { trouverImage } from "../constantes/images";
import { trouverLieu } from "../db/lieux";
import { choisirTrajet } from "../guidage/trajetEnCours";

type Etat = "chargement" | "recherche" | "resultats" | "aucun" | "erreur" | "sans-position";

type Destination = {
  nom: string;
  latitude: number;
  longitude: number;
  emoji: string;
};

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

function GrandBouton(props: {
  emoji: string;
  texte: string;
  onPress: () => void;
  couleur?: string;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        backgroundColor: props.couleur ?? "#E91E63",
        paddingVertical: 20,
        borderRadius: 24,
        alignItems: "center",
        flex: 1,
      }}
    >
      <Text style={{ fontSize: 44 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "bold" }}>
        {props.texte}
      </Text>
    </Pressable>
  );
}

export default function TrajetEcran() {
  const { id, nom, lat, lon } = useLocalSearchParams<{
    id?: string;
    nom?: string;
    lat?: string;
    lon?: string;
  }>();

  const [destination, setDestination] = useState<Destination | null>(null);
  const [etat, setEtat] = useState<Etat>("chargement");
  const [trajets, setTrajets] = useState<Trajet[]>([]);
  const [choisi, setChoisi] = useState<number | null>(null);
  const [detailErreur, setDetailErreur] = useState("");

  async function chercher(dest: Destination) {
    setEtat("recherche");
    setChoisi(null);
    dire("Je pars de ta position. Je cherche ton trajet vers " + dest.nom);
    const position = await positionDuTelephone();
    if (position === undefined) {
      setEtat("sans-position");
      dire("Je ne trouve pas ta position.");
      return;
    }
    try {
      const liste = await chercherTrajets(
        position,
        { latitude: dest.latitude, longitude: dest.longitude },
        HEURE_TEST
      );
      setTrajets(liste);
      if (liste.length === 0) {
        setEtat("aucun");
        dire("Je n'ai pas trouvé de trajet.");
      } else {
        setEtat("resultats");
        dire(
          liste.length === 1
            ? "J'ai trouvé un trajet. Touche pour l'écouter."
            : "J'ai trouvé " + liste.length + " trajets. Touche pour les écouter."
        );
      }
    } catch (e) {
      setDetailErreur(String(e));
      setEtat("erreur");
      dire("Je n'ai pas pu chercher. Vérifie ta connexion.");
    }
  }

  useEffect(() => {
    async function preparer() {
      let dest: Destination | null = null;
      if (id) {
        const lieu = await trouverLieu(Number(id));
        if (lieu) {
          dest = {
            nom: lieu.nom,
            latitude: lieu.latitude,
            longitude: lieu.longitude,
            emoji: trouverImage(lieu.icone)?.emoji ?? "📍",
          };
        }
      } else if (nom && lat && lon) {
        dest = {
          nom,
          latitude: parseFloat(lat),
          longitude: parseFloat(lon),
          emoji: "📍",
        };
      }
      if (dest) {
        setDestination(dest);
        chercher(dest);
      }
    }
    preparer();
  }, [id, nom, lat, lon]);

  function toucherTrajet(index: number) {
    setChoisi(index);
    dire(phraseResume(trajets[index]));
  }

  function ecouterDetail() {
    if (choisi === null || destination === null) return;
    dire(phraseDetail(trajets[choisi], destination.nom));
  }

    function toutVoir() {
    if (choisi === null || destination === null) return;
    choisirTrajet(trajets[choisi], destination.nom);
    router.push("/trajet-detail");
  }

          function demarrer() {
    if (choisi === null || destination === null) return;
    const transports = transportsDuTrajet(trajets[choisi])
      .map((t) => t.type + ":" + (t.reseau ?? ""))
      .join(",");
    choisirTrajet(trajets[choisi], destination.nom);
        if (transports === "") {
      router.push("/guidage"); // à pied seulement : pas de rappel de ticket
      return;
    }
    router.push({ pathname: "/rappels", params: { transports } });
  }

  return (
    <View style={{ flex: 1, backgroundColor: "#FFFFFF" }}>
      <Stack.Screen options={{ title: "Trajet" }} />

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 16,
          borderBottomWidth: 1,
          borderColor: "#EEEEEE",
        }}
      >
        <Text style={{ fontSize: 32 }}>📍</Text>
        <Text style={{ fontSize: 22 }}>➜</Text>
        <Text style={{ fontSize: 32 }}>{destination?.emoji ?? ""}</Text>
        <Text style={{ fontSize: 22, fontWeight: "bold", flexShrink: 1 }}>
          {destination?.nom ?? ""}
        </Text>
      </View>

      {(etat === "chargement" || etat === "recherche") && (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16 }}>
          <Text style={{ fontSize: 96 }}>⏳</Text>
          <Text style={{ fontSize: 24 }}>Je cherche ton trajet</Text>
        </View>
      )}

      {etat === "aucun" && (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
          <Text style={{ fontSize: 96 }}>🤷</Text>
          <Text style={{ fontSize: 24, textAlign: "center" }}>Aucun trajet trouvé</Text>
        </View>
      )}

      {etat === "erreur" && (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
          <Text style={{ fontSize: 96 }}>📡</Text>
          <Text style={{ fontSize: 24, textAlign: "center" }}>Pas de connexion</Text>
          <Text style={{ fontSize: 14, color: "#9E9E9E", textAlign: "center" }}>
            {detailErreur}
          </Text>
        </View>
      )}

      {etat === "sans-position" && (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
          <Text style={{ fontSize: 96 }}>📍❓</Text>
          <Text style={{ fontSize: 24, textAlign: "center" }}>
            Je ne trouve pas ta position
          </Text>
        </View>
      )}

      {etat === "resultats" && (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
          {trajets.map((t, index) => (
            <Pressable
              key={index}
              onPress={() => toucherTrajet(index)}
              accessibilityRole="button"
              accessibilityLabel={phraseResume(t)}
              style={{
                padding: 20,
                borderRadius: 20,
                borderWidth: 4,
                borderColor: choisi === index ? "#E91E63" : "#EEEEEE",
                backgroundColor: choisi === index ? "#FCE4EC" : "#FAFAFA",
                gap: 12,
              }}
            >
              <Text style={{ fontSize: 30, fontWeight: "bold" }}>
                🕗 {texteHeure(t.departIso)} ➜ {texteHeure(t.arriveeIso)}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <Text style={{ fontSize: 24 }}>⏱ {texteDuree(t.dureeMin)}</Text>
                {t.correspondances > 0 && (
                  <Text style={{ fontSize: 24 }}>🔁 {t.correspondances}</Text>
                )}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {t.etapes.map((e, i) => (
                  <Text key={i} style={{ fontSize: 28 }}>
                    {emojiEtape(e)}
                    {e.ligne ? " " + e.ligne : ""}
                  </Text>
                ))}
              </View>

              {choisi === index && (
                <View style={{ gap: 10, paddingTop: 8 }}>
                  {t.etapes.map((e, i) => (
                    <View key={i} style={{ gap: 2 }}>
                      {e.type === "marche" ? (
                        <Text style={{ fontSize: 20 }}>
                          🚶 {e.dureeMin} min ➜{" "}
                          {e.versNom === "END" ? destination?.nom : e.versNom}
                        </Text>
                      ) : (
                        <>
                          <Text style={{ fontSize: 20, fontWeight: "bold" }}>
                            {emojiEtape(e)} {e.ligne} ➜ {e.direction}
                          </Text>
                          <Text style={{ fontSize: 18 }}>
                            {texteHeure(e.departIso)} {e.depuisNom}
                          </Text>
                          <Text style={{ fontSize: 18 }}>
                            {texteHeure(e.arriveeIso)} {e.versNom}
                          </Text>
                        </>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}

            <View style={{ flexDirection: "row", gap: 12, padding: 16, borderTopWidth: 1, borderColor: "#EEEEEE" }}>
        {etat === "resultats" && choisi !== null && (
          <>
            <GrandBouton emoji="🔊" texte="Écouter" onPress={ecouterDetail} couleur="#1565C0" />
            <GrandBouton emoji="👁" texte="Tout voir" onPress={toutVoir} couleur="#6A1B9A" />
            <GrandBouton emoji="▶️" texte="Démarrer" onPress={demarrer} couleur="#2E7D32" />
          </>
        )}
        {(etat === "aucun" || etat === "erreur" || etat === "sans-position") && (
          <>
            <GrandBouton
              emoji="🔄"
              texte="Réessayer"
              onPress={() => destination && chercher(destination)}
              couleur="#1565C0"
            />
            <GrandBouton
              emoji="🔍"
              texte="Autre endroit"
              onPress={() => router.replace("/destination")}
            />
          </>
        )}
      </View>
    </View>
  );
}