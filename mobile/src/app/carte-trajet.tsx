import { Camera, GeoJSONSource, Layer, Map, UserLocation } from "@maplibre/maplibre-react-native";
import type { CameraRef } from "@maplibre/maplibre-react-native";
import * as Location from "expo-location";
import { router, Stack } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Etape } from "../api/itineraire";
import { decoderTrace } from "../api/polyline";
import { trajetChoisi } from "../guidage/trajetEnCours";

const FOND_DE_CARTE = "https://tiles.openfreemap.org/styles/liberty";
const ROSE = "#E91E63";
const VERT = "#2E7D32";
const BLEU = "#1565C0";

type Point = [number, number]; // [longitude, latitude] : c'est l'ordre de la carte

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

// Les points d'une étape : son tracé si on l'a, sinon les rues à pied, sinon les arrêts, sinon départ → arrivée.
function pointsDeLEtape(e: Etape): Point[] {
  if (e.trace) {
    const pts = decoderTrace(e.trace).map((p): Point => [p.longitude, p.latitude]);
    if (pts.length >= 2) return pts;
  }
  const pts: Point[] = [[e.depuisLon, e.depuisLat]];
  if (e.type === "marche") {
    for (const pas of e.pas) {
      if (pas.latitude !== null && pas.longitude !== null) pts.push([pas.longitude, pas.latitude]);
    }
  } else {
    for (const a of e.arrets) pts.push([a.longitude, a.latitude]);
  }
  pts.push([e.versLon, e.versLat]);
  return pts;
}

function ligne(points: Point[]): GeoJSON.Feature {
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: points } };
}

function point(p: Point): GeoJSON.Feature {
  return { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: p } };
}

// Écran : le trajet choisi dessiné sur la carte (trait épais, départ, arrivée en grand).
export default function CarteTrajet() {
  const choix = trajetChoisi();
  const camera = useRef<CameraRef>(null);
  const [autorise, setAutorise] = useState<boolean | null>(null);
  const [suivre, setSuivre] = useState(false);

  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then((p) => setAutorise(p.status === "granted"));
    return () => {
      Speech.stop();
    };
  }, []);

  const dessin = useMemo(() => {
    if (!choix) return null;
    const etapes = choix.trajet.etapes;
    const aPied: GeoJSON.Feature[] = [];
    const vehicule: GeoJSON.Feature[] = [];
    const tous: Point[] = [];
    for (const e of etapes) {
      const pts = pointsDeLEtape(e);
      tous.push(...pts);
      (e.type === "marche" ? aPied : vehicule).push(ligne(pts));
    }
    // Les arrêts où l'on monte et où l'on descend d'un véhicule
    const arrets: GeoJSON.Feature[] = [];
    for (const e of etapes) {
      if (e.type !== "marche") {
        arrets.push(point([e.depuisLon, e.depuisLat]));
        arrets.push(point([e.versLon, e.versLat]));
      }
    }
    const premiere = etapes[0];
    const derniere = etapes[etapes.length - 1];
    const bornes: [number, number, number, number] = [
      Math.min(...tous.map((p) => p[0])),
      Math.min(...tous.map((p) => p[1])),
      Math.max(...tous.map((p) => p[0])),
      Math.max(...tous.map((p) => p[1])),
    ];
    return {
      aPied: { type: "FeatureCollection", features: aPied } as GeoJSON.FeatureCollection,
      vehicule: { type: "FeatureCollection", features: vehicule } as GeoJSON.FeatureCollection,
      arrets: { type: "FeatureCollection", features: arrets } as GeoJSON.FeatureCollection,
      depart: point([premiere.depuisLon, premiere.depuisLat]),
      arrivee: point([derniere.versLon, derniere.versLat]),
      bornes,
    };
  }, [choix]);

  if (!choix || !dessin) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: "white" }}>
        <Stack.Screen options={{ title: "Le trajet sur la carte" }} />
        <Text style={{ fontSize: 26, textAlign: "center" }}>
          Pas de trajet choisi. Cherche d'abord un trajet, puis touche la carte.
        </Text>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          style={{ backgroundColor: BLEU, borderRadius: 24, paddingVertical: 18, alignItems: "center" }}
        >
          <Text style={{ color: "white", fontSize: 26, fontWeight: "bold" }}>⬅ Retour</Text>
        </Pressable>
      </View>
    );
  }

  const [ouest, sud, est, nord] = dessin.bornes;

  function toutLeTrajet() {
    setSuivre(false);
    camera.current?.fitBounds([ouest, sud, est, nord], {
      padding: { top: 90, right: 50, bottom: 50, left: 50 },
      duration: 600,
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: "white" }}>
      <Stack.Screen options={{ title: "Le trajet sur la carte" }} />

      <View style={{ flex: 1 }}>
        <Map style={{ flex: 1 }} mapStyle={FOND_DE_CARTE} logo={false}>
          <Camera
            ref={camera}
            initialViewState={{
              bounds: [ouest, sud, est, nord],
              padding: { top: 90, right: 50, bottom: 50, left: 50 },
            }}
            trackUserLocation={suivre ? "default" : undefined}
            onTrackUserLocationChange={(e) => {
              // Si on déplace la carte avec le doigt, le suivi s'arrête
              if (e.nativeEvent.trackUserLocation === null) setSuivre(false);
            }}
          />

          {/* Les parties à pied : trait bleu en pointillés */}
          <GeoJSONSource id="trajet-pied" data={dessin.aPied}>
            <Layer
              id="trajet-pied-trait"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": BLEU, "line-width": 8, "line-dasharray": [1, 1.6] }}
            />
          </GeoJSONSource>

          {/* Les parties en bus ou en train : trait rose épais */}
          <GeoJSONSource id="trajet-vehicule" data={dessin.vehicule}>
            <Layer
              id="trajet-vehicule-bord"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": "#FFFFFF", "line-width": 14 }}
            />
            <Layer
              id="trajet-vehicule-trait"
              type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": ROSE, "line-width": 9 }}
            />
          </GeoJSONSource>

          {/* Où l'on monte et où l'on descend */}
          <GeoJSONSource id="trajet-arrets" data={dessin.arrets}>
            <Layer
              id="trajet-arrets-rond"
              type="circle"
              paint={{
                "circle-radius": 10,
                "circle-color": "#FFFFFF",
                "circle-stroke-color": ROSE,
                "circle-stroke-width": 5,
              }}
            />
          </GeoJSONSource>

          {/* Le départ : un rond bleu */}
          <GeoJSONSource id="trajet-depart" data={dessin.depart}>
            <Layer
              id="trajet-depart-rond"
              type="circle"
              paint={{
                "circle-radius": 11,
                "circle-color": BLEU,
                "circle-stroke-color": "#FFFFFF",
                "circle-stroke-width": 4,
              }}
            />
          </GeoJSONSource>

          {/* L'arrivée : une grande cible verte */}
          <GeoJSONSource id="trajet-arrivee" data={dessin.arrivee}>
            <Layer
              id="trajet-arrivee-grand"
              type="circle"
              paint={{
                "circle-radius": 24,
                "circle-color": VERT,
                "circle-stroke-color": "#FFFFFF",
                "circle-stroke-width": 5,
              }}
            />
            <Layer
              id="trajet-arrivee-centre"
              type="circle"
              paint={{ "circle-radius": 9, "circle-color": "#FFFFFF" }}
            />
          </GeoJSONSource>

          {autorise === true && <UserLocation accuracy heading />}
        </Map>
      </View>

      <View style={{ padding: 12, gap: 10, borderTopWidth: 1, borderColor: "#EEEEEE" }}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={() => {
              dire("Voici tout ton trajet.");
              toutLeTrajet();
            }}
            accessibilityRole="button"
            accessibilityLabel="Voir tout le trajet"
            style={{ flex: 1, backgroundColor: ROSE, borderRadius: 24, paddingVertical: 16, alignItems: "center" }}
          >
            <Text style={{ color: "white", fontSize: 22, fontWeight: "bold" }}>🗺️ Tout le trajet</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              dire("Voici où tu es.");
              setSuivre(false);
              // On relance le suivi juste après, pour recentrer la carte sur ta position
              setTimeout(() => setSuivre(true), 100);
            }}
            accessibilityRole="button"
            accessibilityLabel="Où suis-je ?"
            style={{ flex: 1, backgroundColor: BLEU, borderRadius: 24, paddingVertical: 16, alignItems: "center" }}
          >
            <Text style={{ color: "white", fontSize: 22, fontWeight: "bold" }}>📍 Où suis-je ?</Text>
          </Pressable>
        </View>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
          style={{ backgroundColor: "#EEEEEE", borderRadius: 24, paddingVertical: 12, alignItems: "center" }}
        >
          <Text style={{ fontSize: 20 }}>⬅ Retour</Text>
        </Pressable>
      </View>
    </View>
  );
}