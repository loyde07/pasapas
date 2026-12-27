import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, Vibration, View } from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import { texteHeure } from "../api/heure";
import type { Etape, Trajet } from "../api/itineraire";
import {
  aideTicket,
  consigne,
  consigneMarche,
  distanceCourte,
  distanceParlee,
  lieuArrivee,
  nomVehicule,
  VEHICULES,
} from "../guidage/consignes";
import {
  avancer,
  creerPhases,
  etatInitial,
  refuserSuggestion,
  valider,
  type Etat,
} from "../guidage/detection";
import {
  angleRelatif,
  creerParcours,
  etatMarcheInitial,
  guider,
  suivreMarche,
  type EtatMarche,
  type Parcours,
} from "../guidage/marche";
import { simuler } from "../guidage/simulation";
import { trajetChoisi } from "../guidage/trajetEnCours";

const ROSE = "#E91E63";
const ROUGE = "#B71C1C";
const VERT = "#2E7D32";
const GRIS = "#9E9E9E";

// Nombre de positions simulées par seconde.
const RYTHMES = [0.5, 1, 5, 20];
const NOMS_RYTHMES = ["🐢 Très lent", "▶ Lent", "⏩ Rapide", "⏩⏩ Très rapide"];

// L'image d'un virage : ⬅️ ➡️ ou ↩️
function emojiVirage(sens: "gauche" | "droite" | "demi-tour"): string {
  return sens === "demi-tour" ? "↩️" : sens === "gauche" ? "⬅️" : "➡️";
}

function GrosBouton(props: { emoji: string; texte: string; couleur: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={{
        flex: 1,
        backgroundColor: props.couleur,
        paddingVertical: 18,
        borderRadius: 24,
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: 40 }}>{props.emoji}</Text>
      <Text style={{ color: "#FFFFFF", fontSize: 20, fontWeight: "bold", textAlign: "center" }}>
        {props.texte}
      </Text>
    </Pressable>
  );
}

// Le numéro de la ligne en grand : 🚌 708
function Badge(props: { etape: Etape }) {
  const v = VEHICULES[props.etape.type];
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        backgroundColor: ROSE,
        borderRadius: 20,
        paddingVertical: 8,
        paddingHorizontal: 20,
      }}
    >
      <Text style={{ fontSize: 40 }}>{v.emoji}</Text>
      <Text style={{ color: "white", fontSize: 40, fontWeight: "bold" }}>
        {props.etape.ligne ?? ""}
      </Text>
    </View>
  );
}

// La ligne des arrêts, avec l'endroit où l'on est.
function LigneDesArrets(props: { etape: Etape; arretsPasses: number; nomArrivee: string }) {
  const { etape, arretsPasses, nomArrivee } = props;
  const v = VEHICULES[etape.type];
  const lignes: { nom: string; etat: "passe" | "prochain" | "avenir" | "fin"; vehicule: boolean }[] = [];
  lignes.push({ nom: etape.depuisNom, etat: "passe", vehicule: arretsPasses === 0 });
  etape.arrets.forEach((a, i) => {
    lignes.push({
      nom: a.nom,
      etat: i < arretsPasses ? "passe" : i === arretsPasses ? "prochain" : "avenir",
      vehicule: i + 1 === arretsPasses,
    });
  });
  lignes.push({ nom: nomArrivee, etat: "fin", vehicule: false });

  return (
    <ScrollView style={{ maxHeight: 250, alignSelf: "stretch" }} contentContainerStyle={{ gap: 4 }}>
      {lignes.map((l, i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 4,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: l.etat === "prochain" ? "#FCE4EC" : "transparent",
          }}
        >
          <Text style={{ fontSize: 22, width: 30, textAlign: "center" }}>
            {l.etat === "fin" ? "🏁" : l.etat === "passe" ? "●" : "○"}
          </Text>
          <Text
            style={{
              fontSize: l.etat === "fin" || l.etat === "prochain" ? 22 : 18,
              fontWeight: l.etat === "fin" || l.etat === "prochain" ? "bold" : "normal",
              color: l.etat === "passe" ? "#9E9E9E" : "#212121",
              flex: 1,
            }}
          >
            {l.nom}
          </Text>
          {l.vehicule && <Text style={{ fontSize: 30 }}>{v.emoji}</Text>}
        </View>
      ))}
    </ScrollView>
  );
}

function Guide(props: { trajet: Trajet; nomDestination: string }) {
  const { trajet, nomDestination } = props;
  const phases = useMemo(() => creerPhases(trajet), [trajet]);
  const echantillons = useMemo(() => simuler(trajet, { attente: 20 }), [trajet]);

  // Le chemin de chaque marche (rien pour les trajets en véhicule)
  const parcoursParEtape = useMemo<(Parcours | null)[]>(
    () => trajet.etapes.map((e) => (e.type === "marche" ? creerParcours(e) : null)),
    [trajet]
  );

  const etatRef = useRef<Etat>(etatInitial());
  const marcheRef = useRef<EtatMarche>(etatMarcheInitial());
  const indexRef = useRef(0);
  const [marche, setMarche] = useState<EtatMarche>(etatMarcheInitial());
  const [capTelephone, setCapTelephone] = useState<number | null>(null);
  const [boussoleReelle, setBoussoleReelle] = useState(false);
  const [capSimule, setCapSimule] = useState<number | null>(null);
  const [etat, setEtat] = useState<Etat>(etatInitial());
  const [enMarche, setEnMarche] = useState(false);
  const [rythme, setRythme] = useState(1);
  const [sansTicket, setSansTicket] = useState(false);

  function appliquer(nouvel: Etat) {
    etatRef.current = nouvel;
    setEtat(nouvel);
  }

  // La simulation : toutes les X millisecondes, une nouvelle position arrive.
  // Elle s'arrête quand l'application attend une réponse de la personne.
  useEffect(() => {
    if (!enMarche) return;
    const minuteur = setInterval(() => {
      const courant = etatRef.current;
      if (phases[courant.indexPhase].type === "ticket" || courant.suggestion === "monte") return;
      const i = indexRef.current;
      if (i >= echantillons.length) {
        setEnMarche(false);
        return;
      }
      const mesure = echantillons[i].mesure;
      // Guidage à pied : on suit aussi la position sur le chemin de la marche
      const phaseCourante = phases[courant.indexPhase];
      const parcours = phaseCourante.indexEtape >= 0 ? parcoursParEtape[phaseCourante.indexEtape] : null;
      if (phaseCourante.type === "marcher" && parcours) {
        const suivi = suivreMarche(parcours, marcheRef.current, mesure);
        marcheRef.current = suivi;
        setMarche(suivi);
      }
      // La boussole simulée : la direction dans laquelle le faux marcheur avance
      if (i > 0) {
        const a = echantillons[i - 1].vraiePosition;
        const b = echantillons[i].vraiePosition;
        const dx = (b.longitude - a.longitude) * Math.cos((b.latitude * Math.PI) / 180);
        const dy = b.latitude - a.latitude;
        if (Math.hypot(dx, dy) * 111320 > 1) {
          setCapSimule(((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360);
        }
      }
      appliquer(avancer(phases, trajet, courant, mesure));
      indexRef.current = i + 1;
    }, 1000 / RYTHMES[rythme]);
    return () => clearInterval(minuteur);
  }, [enMarche, rythme, echantillons, phases, trajet, parcoursParEtape]);

  const phase = phases[etat.indexPhase];
  const etape: Etape | null = phase.indexEtape >= 0 ? trajet.etapes[phase.indexEtape] : null;
  const parcoursActuel = phase.indexEtape >= 0 ? parcoursParEtape[phase.indexEtape] : null;
  const aPied = phase.type === "marcher" && parcoursActuel !== null && etape !== null;
  const guide = aPied ? guider(parcoursActuel!, marche) : null;
  const cm =
    aPied && guide && etape ? consigneMarche(guide, lieuArrivee(etape, nomDestination)) : null;
  const c = cm
    ? { emoji: cm.emoji, titre: cm.titre, parole: cm.parole }
    : consigne(phase, trajet.etapes, etat, nomDestination);
  const aide = etape && phase.type === "ticket" && sansTicket ? aideTicket(etape) : null;
  const parole = aide ? aide.parole : c.parole;
  // Direction de la flèche : où je dois aller, moins la direction où je regarde
  const capUtilise = boussoleReelle ? capTelephone : capSimule;
  const angleFleche =
    aPied && marche.cap !== null && capUtilise !== null ? angleRelatif(marche.cap - capUtilise) : 0;

  // Nouvelle phase : on remet à zéro la question « pas de ticket » et le suivi de la marche.
  useEffect(() => {
    setSansTicket(false);
    marcheRef.current = etatMarcheInitial();
    setMarche(etatMarcheInitial());
  }, [etat.indexPhase]);

  // La boussole du téléphone
  useEffect(() => {
    let abonnement: Location.LocationSubscription | null = null;
    let actif = true;
    (async () => {
      try {
        const droit = await Location.requestForegroundPermissionsAsync();
        if (droit.status !== "granted" || !actif) return;
        abonnement = await Location.watchHeadingAsync((h) => {
          const cap = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          setCapTelephone(cap);
        });
      } catch {
        // pas de boussole sur ce téléphone : la flèche reste fixe
      }
    })();
    return () => {
      actif = false;
      if (abonnement) abonnement.remove();
    };
  }, []);

  // La voix parle chaque fois que la consigne change.
  useEffect(() => {
    Speech.stop();
    Speech.speak(parole, { language: "fr-FR" });
  }, [parole]);

  // Le téléphone vibre quand une alerte arrive.
  useEffect(() => {
    if (etat.alerte === "prepare") Vibration.vibrate(400);
    if (etat.alerte === "descends") Vibration.vibrate([0, 500, 250, 500, 250, 500]);
    if (etat.alerte === "manque") Vibration.vibrate(1500);
  }, [etat.alerte]);

  useEffect(() => {
    if (guide?.type === "maintenant") Vibration.vibrate(300);
    if (guide?.type === "hors") Vibration.vibrate([0, 400, 200, 400]);
  }, [guide?.type]);

  useEffect(() => {
    return () => {
      Speech.stop();
      Vibration.cancel();
    };
  }, []);

  function recommencer() {
    setEnMarche(false);
    indexRef.current = 0;
    setCapSimule(null);
    marcheRef.current = etatMarcheInitial();
    setMarche(etatMarcheInitial());
    appliquer(etatInitial());
  }

  const attendUneReponse = phase.type === "ticket" || etat.suggestion === "monte";

  const fond =
    etat.alerte === "descends" || etat.alerte === "manque"
      ? "#FFEBEE"
      : etat.alerte === "prepare" || cm?.alerte
      ? "#FFF3E0"
      : "#FFFFFF";

  const nomArrivee = etape ? lieuArrivee(etape, nomDestination) : nomDestination;

  return (
    <View style={{ flex: 1, backgroundColor: fond, paddingTop: 50 }}>
      {/* Haut : retour et aide, toujours visibles */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: 24,
        }}
      >
        <Pressable onPress={() => router.back()} style={{ padding: 8 }}>
          <Text style={{ fontSize: 30 }}>⬅️</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/aide")}
          accessibilityLabel="J'ai besoin d'aide"
          style={{
            backgroundColor: ROUGE,
            borderRadius: 20,
            paddingVertical: 10,
            paddingHorizontal: 18,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Text style={{ fontSize: 28 }}>🆘</Text>
          <Text style={{ color: "white", fontSize: 18, fontWeight: "bold" }}>Aide</Text>
        </Pressable>
      </View>

      {/* Milieu : la consigne en grand */}
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 20, gap: 12 }}>
        {etape && phase.type !== "marcher" && <Badge etape={etape} />}

        {aPied && guide ? (
          <View style={{ alignItems: "center", gap: 4 }}>
            <Text
              style={{
                fontSize: 120,
                transform: [{ rotate: angleFleche + "deg" }],
              }}
            >
              ⬆️
            </Text>
            {guide.type !== "droit" && <Text style={{ fontSize: 60 }}>{c.emoji}</Text>}
          </View>
        ) : (
          <Text style={{ fontSize: phase.type === "rouler" ? 80 : 110 }}>
            {aide ? "🎫❓" : c.emoji}
          </Text>
        )}
        <Text style={{ fontSize: 30, fontWeight: "bold", textAlign: "center" }}>
          {aide ? aide.titre : c.titre}
        </Text>

        {aPied && guide && (
          <View style={{ alignItems: "center" }}>
            <Text style={{ fontSize: 44, fontWeight: "bold" }}>
              {guide.distanceVirage !== null && guide.type !== "hors"
                ? (guide.virage ? emojiVirage(guide.virage.sens) : "") +
                  " " +
                  distanceCourte(Math.max(0, guide.distanceVirage))
                : "🏁 " + distanceCourte(guide.distanceFin)}
            </Text>
          </View>
        )}

        {phase.type === "ticket" && sansTicket && etape && (
          <Text style={{ fontSize: 80 }}>{etape.type === "train" ? "🏢" : "🙋"}</Text>
        )}

        {phase.type === "attendre" && etape && etat.suggestion === null && (
          <View style={{ alignItems: "center", gap: 4 }}>
            {etape.direction && (
              <Text style={{ fontSize: 24 }}>➜ {etape.direction}</Text>
            )}
            <Text style={{ fontSize: 26, fontWeight: "bold" }}>🕗 {texteHeure(etape.departIso)}</Text>
          </View>
        )}

        {phase.type === "rouler" && etape && (
          <LigneDesArrets etape={etape} arretsPasses={etat.arretsPasses} nomArrivee={nomArrivee} />
        )}

        <Pressable
          onPress={() => {
            Speech.stop();
            const reste = guide ? " Il reste " + distanceParlee(guide.distanceFin) + "." : "";
            Speech.speak(parole + reste, { language: "fr-FR" });
          }}
          accessibilityLabel="Réécouter"
          style={{
            backgroundColor: ROSE,
            borderRadius: 40,
            paddingVertical: 10,
            paddingHorizontal: 36,
          }}
        >
          <Text style={{ fontSize: 34 }}>🔊</Text>
        </Pressable>

        {/* Les boutons de réponse */}
        {phase.type === "ticket" && !sansTicket && (
          <View style={{ flexDirection: "row", gap: 12, alignSelf: "stretch" }}>
            <GrosBouton emoji="✖" texte="Il m'en manque" couleur={GRIS} onPress={() => setSansTicket(true)} />
            <GrosBouton
              emoji="✔"
              texte="Oui"
              couleur={VERT}
              onPress={() => appliquer(valider(phases, etatRef.current))}
            />
          </View>
        )}
        {phase.type === "ticket" && sansTicket && (
          <View style={{ flexDirection: "row", gap: 12, alignSelf: "stretch" }}>
            <GrosBouton
              emoji="✔"
              texte="J'ai mon ticket"
              couleur={VERT}
              onPress={() => appliquer(valider(phases, etatRef.current))}
            />
          </View>
        )}
        {phase.type === "attendre" && etat.suggestion === null && etape && (
          <View style={{ flexDirection: "row", alignSelf: "stretch" }}>
            <GrosBouton
              emoji="✅"
              texte={"Je suis dans " + nomVehicule(etape)}
              couleur={VERT}
              onPress={() => appliquer(valider(phases, etatRef.current))}
            />
          </View>
        )}
        {phase.type === "attendre" && etat.suggestion === "monte" && (
          <View style={{ flexDirection: "row", gap: 12, alignSelf: "stretch" }}>
            <GrosBouton
              emoji="✖"
              texte="Non"
              couleur={GRIS}
              onPress={() => appliquer(refuserSuggestion(etatRef.current))}
            />
            <GrosBouton
              emoji="✔"
              texte="Oui"
              couleur={VERT}
              onPress={() => appliquer(valider(phases, etatRef.current))}
            />
          </View>
        )}
        {phase.type === "termine" && (
          <View style={{ flexDirection: "row", alignSelf: "stretch" }}>
            <GrosBouton emoji="🏠" texte="Accueil" couleur={ROSE} onPress={() => router.replace("/")} />
          </View>
        )}
                <Pressable
          onPress={() => router.push("/carte-trajet")}
          accessibilityRole="button"
          accessibilityLabel="Voir la carte"
          style={{
            backgroundColor: "#EEEEEE",
            borderRadius: 24,
            paddingVertical: 12,
            paddingHorizontal: 28,
            alignSelf: "center",
          }}
        >
          <Text style={{ fontSize: 24, fontWeight: "bold" }}>🗺️ Voir la carte</Text>
        </Pressable>
        
        {/* Progression : un rond par phase */}
        <View style={{ flexDirection: "row", gap: 6 }}>
          {phases.map((p, i) => (
            <View
              key={i}
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: i <= etat.indexPhase ? ROSE : "#DDDDDD",
              }}
            />
          ))}
        </View>
      </View>

      {/* Bas : la simulation (pour moi, pas pour les utilisateurs) */}
      <View style={{ backgroundColor: "#EEEEEE", padding: 12, paddingBottom: 24, gap: 6 }}>
        <Text style={{ fontSize: 13, color: "#616161", textAlign: "center" }}>
          🧪 Simulation (pour moi) — phase : {phase.type}
          {etat.distanceCible !== null ? " — cible à " + Math.round(etat.distanceCible) + " m" : ""}
          {attendUneReponse ? " — ⏸ j'attends ta réponse" : ""}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
          <Pressable onPress={() => setEnMarche(!enMarche)} style={{ padding: 10 }}>
            <Text style={{ fontSize: 18 }}>{enMarche ? "⏸ Pause" : "▶ Démarrer"}</Text>
          </Pressable>
          <Pressable onPress={() => setRythme((rythme + 1) % RYTHMES.length)} style={{ padding: 10 }}>
            <Text style={{ fontSize: 18 }}>{NOMS_RYTHMES[rythme]}</Text>
          </Pressable>
          <Pressable onPress={recommencer} style={{ padding: 10 }}>
            <Text style={{ fontSize: 18 }}>↺ Recommencer</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => setBoussoleReelle(!boussoleReelle)} style={{ padding: 6, alignItems: "center" }}>
          <Text style={{ fontSize: 16 }}>
            🧭 Boussole : {boussoleReelle ? "du téléphone (tourne-toi !)" : "simulée"}
            {boussoleReelle && capTelephone !== null ? " — " + Math.round(capTelephone) + "°" : ""}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function EcranGuidage() {
  const choix = trajetChoisi();
  if (choix === null) {
    return (
      <View style={{ flex: 1, backgroundColor: "white", padding: 24, paddingTop: 60, gap: 20 }}>
        <Text style={{ fontSize: 24, textAlign: "center" }}>Aucun trajet choisi.</Text>
        <Pressable
          onPress={() => router.back()}
          style={{ backgroundColor: ROSE, borderRadius: 16, padding: 18, alignItems: "center" }}
        >
          <Text style={{ color: "white", fontSize: 22, fontWeight: "bold" }}>⬅️ Retour</Text>
        </Pressable>
      </View>
    );
  }
  return <Guide trajet={choix.trajet} nomDestination={choix.nomDestination} />;
}