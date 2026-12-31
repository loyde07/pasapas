import * as Battery from "expo-battery";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { dire, EcranBase, GrandRond, GrosBouton, Icone } from "../composants/Ui";
import { symboleEtape } from "../composants/pictos";
import { COULEURS } from "../theme";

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

export default function Rappels() {
  const { transports: paramTransports } = useLocalSearchParams<{ transports?: string }>();
  const transports = lireTransports(paramTransports);
  const avecTrain = transports.some((t) => t.type === "train");
  const autres = transports.filter((t) => t.type !== "train");

  const [batterieFaible, setBatterieFaible] = useState(false);
  const [sansTicket, setSansTicket] = useState(false);

  function phraseQuestion(faible: boolean): string {
    return (
      "Avant de partir. Pour ce trajet, il vous faut un ticket pour " +
      listeParlee(transports) +
      ". Avez-vous vos tickets ?" +
      (faible ? " Attention, votre batterie est presque vide." : "")
    );
  }

  function phraseAide(): string {
    let texte = "Pas de problème. ";
    if (avecTrain) {
      texte += "Pour le train, achetez votre ticket avant de monter. Allez à l'automate ou au guichet de la gare. ";
      if (autres.length > 0) texte += "Pour " + listeParlee(autres) + ", demandez de l'aide.";
    } else {
      texte += "Il vous faut un ticket avant de monter. Demandez de l'aide pour en acheter un.";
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
    }
    verifier();
  }, []);

  function pasDeTicket() {
    setSansTicket(true);
    dire(phraseAide());
  }

  function partir() {
    router.push("/guidage");
  }

  const voix = sansTicket ? phraseAide() : phraseQuestion(batterieFaible);

  return (
    <EcranBase
      phrase={sansTicket ? "Pas de ticket ?" : "Vos tickets ?"}
      voix={voix}
      sansBarre
      bas={
        !sansTicket ? (
          <View style={{ flexDirection: "row", gap: 12 }}>
            <GrosBouton flex haut={84} icone="close" texte="Il m'en manque" ton="contour" onPress={pasDeTicket} />
            <GrosBouton flex haut={84} icone="check" texte="J'ai tout" ton="vert" pointe onPress={partir} />
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 12 }}>
            <GrosBouton flex haut={84} icone="arrow-back" texte="Je reste" ton="contour" onPress={() => router.back()} />
            <GrosBouton flex haut={84} icone="check" texte="J'ai mon ticket" ton="vert" pointe onPress={partir} />
          </View>
        )
      }
    >
      <Pressable
        onPress={() => dire(sansTicket ? phraseAide() : phraseQuestion(false))}
        accessibilityRole="button"
        accessibilityLabel="Écouter"
        style={{ alignItems: "center", gap: 18, paddingVertical: 12 }}
      >
        <GrandRond icone="confirmation-number" fond={COULEURS.accentPale} trait={COULEURS.accent} taille={150} />

        {!sansTicket && (
          <View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
            {transports.map((t, i) => (
              <View key={i} style={{ alignItems: "center", gap: 4, padding: 10, borderRadius: 10, backgroundColor: COULEURS.blanc, borderWidth: 2, borderColor: COULEURS.ligne, minWidth: 96 }}>
                <Icone nom={symboleEtape(t.type as any)} taille={44} couleur={COULEURS.accent} />
                <Text style={{ fontSize: 17, fontWeight: "700", color: COULEURS.encre }}>{t.reseau}</Text>
              </View>
            ))}
          </View>
        )}

        {sansTicket && avecTrain && (
          <View style={{ alignItems: "center", gap: 8 }}>
            <GrandRond icone="business" fond={COULEURS.jaune} trait={COULEURS.encre} taille={96} />
            <Text style={{ fontSize: 22, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>
              Train : achetez-le avant de monter
            </Text>
            <Text style={{ fontSize: 17, fontWeight: "600", color: COULEURS.gris, textAlign: "center" }}>
              À l'automate ou au guichet de la gare
            </Text>
          </View>
        )}
        {sansTicket && autres.length > 0 && (
          <View style={{ alignItems: "center", gap: 8 }}>
            <GrandRond icone="support-agent" fond={COULEURS.jaune} trait={COULEURS.encre} taille={96} />
            <Text style={{ fontSize: 22, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>
              Demandez de l'aide pour votre ticket
            </Text>
          </View>
        )}

        <Icone nom="volume-up" taille={30} couleur={COULEURS.accent} />
      </Pressable>

      {batterieFaible && (
        <Pressable
          onPress={() => dire("Attention, votre batterie est presque vide.")}
          accessibilityRole="button"
          accessibilityLabel="Batterie presque vide"
          style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 10, backgroundColor: "#FFE3E3" }}
        >
          <Icone nom="battery-alert" taille={40} couleur={COULEURS.rouge} />
          <Text style={{ fontSize: 22, fontWeight: "700", color: COULEURS.rouge }}>Batterie faible</Text>
        </Pressable>
      )}
    </EcranBase>
  );
}