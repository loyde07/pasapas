import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, Vibration, View } from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import { permissionPosition } from "../api/position";
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { optionsVoix } from "../reglages";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { texteHeure } from "../api/heure";
import type { Etape, Trajet } from "../api/itineraire";
import { EcranBase, EtatPlein, GrandRond, GrosBouton, Icone } from "../composants/Ui";
import { symboleDepuisEmoji, symboleEtape } from "../composants/pictos";
import {
  aideTicket,
  consigne,
  consigneMarche,
  distanceCourte,
  distanceParlee,
  lieuArrivee,
  nomVehicule,
} from "../guidage/consignes";
import {
  avancer,
  creerPhases,
  type Mesure,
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
import { COULEURS } from "../theme";

// Nombre de positions simulées par seconde.
const RYTHMES = [0.5, 1, 5, 20];
const NOMS_RYTHMES = ["Très lent", "Lent", "Rapide", "Très rapide"];

const JAUNE_FOND = "#FFE7A3";
const ROUGE_PALE = "#FFE3E3";

// Le numéro de la ligne en grand, sur fond jaune
function Badge(props: { etape: Etape }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: COULEURS.blanc, alignItems: "center", justifyContent: "center" }}>
        <Icone nom={symboleEtape(props.etape.type)} taille={46} couleur={COULEURS.accent} />
      </View>
      {props.etape.ligne ? (
        <View style={{ backgroundColor: COULEURS.jaune, borderRadius: 8, paddingHorizontal: 18, paddingVertical: 6 }}>
          <Text style={{ fontSize: 44, fontWeight: "700", color: COULEURS.encre }}>{props.etape.ligne}</Text>
        </View>
      ) : null}
    </View>
  );
}

// La ligne des arrêts, avec l'endroit où l'on est.
function LigneDesArrets(props: { etape: Etape; arretsPasses: number; nomArrivee: string }) {
  const { etape, arretsPasses, nomArrivee } = props;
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
    <ScrollView style={{ maxHeight: 230, alignSelf: "stretch" }} contentContainerStyle={{ gap: 4 }} nestedScrollEnabled>
      {lignes.map((l, i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 4,
            paddingHorizontal: 10,
            borderRadius: 8,
            backgroundColor: l.etat === "prochain" ? COULEURS.blanc : "transparent",
          }}
        >
          <Icone
            nom={l.etat === "fin" ? "flag" : l.etat === "passe" ? "check-circle" : "radio-button-unchecked"}
            taille={26}
            couleur={l.etat === "passe" ? COULEURS.gris : l.etat === "fin" ? COULEURS.vert : COULEURS.accent}
          />
          <Text
            style={{
              fontSize: l.etat === "fin" || l.etat === "prochain" ? 21 : 17,
              fontWeight: l.etat === "fin" || l.etat === "prochain" ? "800" : "600",
              color: l.etat === "passe" ? COULEURS.gris : COULEURS.encre,
              flex: 1,
            }}
          >
            {l.nom}
          </Text>
          {l.vehicule && <Icone nom={symboleEtape(etape.type)} taille={30} couleur={COULEURS.accent} />}
        </View>
      ))}
    </ScrollView>
  );
}

// La bande de progression : un pictogramme par étape du trajet, puis le drapeau.
function Progression(props: { trajet: Trajet; courante: number }) {
  const icones = [...props.trajet.etapes.map((e) => symboleEtape(e.type)), "flag"];
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {icones.map((nom, i) => {
        const actif = i === props.courante;
        const passe = i < props.courante;
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: 46,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: actif ? COULEURS.accent : COULEURS.blanc,
              borderWidth: 2,
              borderColor: actif ? COULEURS.accent : COULEURS.ligne,
              opacity: passe ? 0.55 : 1,
            }}
          >
            <Icone nom={nom} taille={26} couleur={actif ? COULEURS.blanc : COULEURS.accent} />
          </View>
        );
      })}
    </View>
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
  const capSimuleRef = useRef<number | null>(null);
  const indexRef = useRef(0);
  const [marche, setMarche] = useState<EtatMarche>(etatMarcheInitial());
  const [capTelephone, setCapTelephone] = useState<number | null>(null);
  const [boussoleReelle, setBoussoleReelle] = useState(false);
  const [capSimule, setCapSimule] = useState<number | null>(null);
  const [etat, setEtat] = useState<Etat>(etatInitial());
  const [enMarche, setEnMarche] = useState(false);
  const [rythme, setRythme] = useState(1);
  const [sansTicket, setSansTicket] = useState(false);
  const [arret, setArret] = useState(false);
  const [outils, setOutils] = useState(false);
  const arretRef = useRef(false);
  arretRef.current = arret;

  function appliquer(nouvel: Etat) {
    etatRef.current = nouvel;
    setEtat(nouvel);
  }

  // Une nouvelle position arrive (vraie ou simulée) : on met à jour la marche et l'étape du trajet.
  // On s'arrête quand l'application attend une réponse de la personne.
  function traiter(mesure: Mesure) {
    const courant = etatRef.current;
    if (arretRef.current) return;
    if (phases[courant.indexPhase].type === "ticket" || courant.suggestion === "monte") return;
    const phaseCourante = phases[courant.indexPhase];
    const parcours = phaseCourante.indexEtape >= 0 ? parcoursParEtape[phaseCourante.indexEtape] : null;
    if (phaseCourante.type === "marcher" && parcours) {
      const suivi = suivreMarche(parcours, marcheRef.current, mesure);
      marcheRef.current = suivi;
      setMarche(suivi);
    }
    appliquer(avancer(phases, trajet, courant, mesure));
  }
  const traiterRef = useRef(traiter);
  traiterRef.current = traiter;

  // La simulation (outils de test) : toutes les X millisecondes, une fausse position arrive.
  useEffect(() => {
    if (!enMarche) return;
    const minuteur = setInterval(() => {
      if (arretRef.current) return;
      const courant = etatRef.current;
      if (phases[courant.indexPhase].type === "ticket" || courant.suggestion === "monte") return;
      const i = indexRef.current;
      if (i >= echantillons.length) {
        setEnMarche(false);
        return;
      }
      // La boussole simulée : la direction dans laquelle le faux marcheur avance
      if (i > 0) {
        const a = echantillons[i - 1].vraiePosition;
        const b = echantillons[i].vraiePosition;
        const dx = (b.longitude - a.longitude) * Math.cos((b.latitude * Math.PI) / 180);
        const dy = b.latitude - a.latitude;
        if (Math.hypot(dx, dy) * 111320 > 1) {
          const cap = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
          capSimuleRef.current = cap;
          setCapSimule(cap);
        }
      }
      traiterRef.current(echantillons[i].mesure);
      indexRef.current = i + 1;
    }, 1000 / RYTHMES[rythme]);
    return () => clearInterval(minuteur);
  }, [enMarche, rythme, echantillons, phases]);

  // LA VRAIE POSITION (US-401) : le téléphone envoie sa position, uniquement avec l'accord de la personne.
  const [sansPosition, setSansPosition] = useState(false);
  useEffect(() => {
    if (sansPosition) speakFr("Je n'ai pas votre accord pour la position. Je ne peux pas vous suivre. Allez dans les réglages pour donner votre accord.", { ...optionsVoix() });
  }, [sansPosition]);
  useEffect(() => {
    if (enMarche) return; // la simulation est lancée : on ne mélange pas
    let abonnement: Location.LocationSubscription | null = null;
    let actif = true;
    (async () => {
      try {
        const droit = await permissionPosition();
        if (droit.status !== "granted") {
          if (actif) setSansPosition(true);
          return;
        }
        if (actif) setSansPosition(false);
        abonnement = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 2 },
          (p) => {
            traiterRef.current({
              latitude: p.coords.latitude,
              longitude: p.coords.longitude,
              instant: p.timestamp,
              precision: p.coords.accuracy ?? null,
              vitesse: p.coords.speed ?? null,
            });
          }
        );
        if (!actif) abonnement.remove();
      } catch {
        if (actif) setSansPosition(true);
      }
    })();
    return () => {
      actif = false;
      if (abonnement) abonnement.remove();
    };
  }, [enMarche]);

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
  // US-401 : après être descendu d'un véhicule, on annonce que la marche reprend
  const precedente = etat.indexPhase > 0 ? phases[etat.indexPhase - 1] : null;
  const apresDescente = phase.type === "marcher" && precedente !== null && precedente.type === "rouler";
  const repriseDite = useRef(false);
  // Direction de la flèche : où je dois aller, moins la direction où je regarde
  const capUtilise = boussoleReelle ? capTelephone : capSimule;
  const angleFleche =
    aPied && marche.cap !== null && capUtilise !== null ? angleRelatif(marche.cap - capUtilise) : 0;

  // Nouvelle phase : on remet à zéro la question « pas de ticket » et le suivi de la marche.
  useEffect(() => {
    repriseDite.current = false;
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
        const droit = await permissionPosition();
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
    let texte = parole;
    if (apresDescente && !repriseDite.current) {
      texte = "Tu es descendu. Tu continues à pied. " + parole;
      repriseDite.current = true;
    }
    speakFr(texte, { ...optionsVoix() });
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
    capSimuleRef.current = null;
    setCapSimule(null);
    marcheRef.current = etatMarcheInitial();
    setMarche(etatMarcheInitial());
    appliquer(etatInitial());
  }

  const attendUneReponse = phase.type === "ticket" || etat.suggestion === "monte";

  const nomArrivee = etape ? lieuArrivee(etape, nomDestination) : nomDestination;
  const reste = guide ? " Il reste " + distanceParlee(guide.distanceFin) + "." : "";
  const voixComplete = parole + reste;
  const etapeCourante = phase.type === "termine" ? trajet.etapes.length : Math.max(0, phase.indexEtape);

  function reecouter() {
    Speech.stop();
    speakFr(voixComplete, { ...optionsVoix() });
  }

  function allerAide() {
    router.push("/aide");
  }

  // Les boutons du bas : toujours « Répéter » et « Aide », au même endroit
  const boutonsFixes = (
    <View style={{ flexDirection: "row", gap: 12 }}>
      <GrosBouton direct flex haut={68} icone="replay" texte="Répéter" ton="contour" onPress={reecouter} />
      <GrosBouton direct flex haut={68} icone="sos" texte="Aide" ton="rouge" onPress={allerAide} />
    </View>
  );

  // ─────────── « Arrêter ? » ───────────
  if (arret) {
    return (
      <EcranBase
        phrase="Arrêter ?"
        reglages={false}
        voix="Voulez-vous arrêter le trajet ? Touchez le bouton vert pour continuer. Touchez le bouton blanc pour arrêter."
        sansBarre
        retour={false}
        bas={
          <View style={{ gap: 12 }}>
            <GrosBouton direct icone="check" texte="Non, continuer" ton="vert" haut={84} pointe onPress={() => setArret(false)} />
            <GrosBouton direct icone="close" texte="Oui, arrêter" ton="contour" haut={84} onPress={() => router.replace("/")} />
          </View>
        }
      >
        <EtatPlein icone="stop-circle" titre="Arrêter le trajet ?" />
      </EcranBase>
    );
  }

  // ─────────── « Descendez ! » (ou arrêt dépassé) : tout l'écran change de couleur ───────────
  const alerteDescente = etat.alerte === "descends" || etat.alerte === "manque";
  if (alerteDescente) {
    const manque = etat.alerte === "manque";
    return (
      <AlerteDescente
        manque={manque}
        titre={manque ? "Arrêt dépassé" : "Descendez !"}
        lieu={nomArrivee}
        onRepeter={reecouter}
        onAide={allerAide}
      />
    );
  }

  const alerteDouce = etat.alerte === "prepare" || !!cm?.alerte;
  const symboleConsigne = symboleDepuisEmoji(c.emoji);
  const titre = aide ? aide.titre : c.titre;

  // Les boutons de réponse (ticket, « je suis dans le bus »…) s'ajoutent au-dessus de Répéter / Aide
  let reponses: ReactNode = null;
  if (phase.type === "ticket" && !sansTicket) {
    reponses = (
      <View style={{ flexDirection: "row", gap: 12 }}>
        <GrosBouton direct flex haut={76} icone="close" texte="Il m'en manque" ton="contour" onPress={() => setSansTicket(true)} />
        <GrosBouton direct flex haut={76} icone="check" texte="Oui" ton="vert" pointe onPress={() => appliquer(valider(phases, etatRef.current))} />
      </View>
    );
  } else if (phase.type === "ticket" && sansTicket) {
    reponses = <GrosBouton direct haut={76} icone="check" texte="J'ai mon ticket" ton="vert" pointe onPress={() => appliquer(valider(phases, etatRef.current))} />;
  } else if (phase.type === "attendre" && etat.suggestion === null && etape) {
    reponses = <GrosBouton direct haut={76} icone="check" texte={"Je suis dans " + nomVehicule(etape)} ton="vert" pointe onPress={() => appliquer(valider(phases, etatRef.current))} />;
  } else if (phase.type === "attendre" && etat.suggestion === "monte") {
    reponses = (
      <View style={{ flexDirection: "row", gap: 12 }}>
        <GrosBouton direct flex haut={76} icone="close" texte="Non" ton="contour" onPress={() => appliquer(refuserSuggestion(etatRef.current))} />
        <GrosBouton direct flex haut={76} icone="check" texte="Oui" ton="vert" pointe onPress={() => appliquer(valider(phases, etatRef.current))} />
      </View>
    );
  } else if (phase.type === "termine") {
    reponses = <GrosBouton direct haut={76} icone="home" texte="Accueil" ton="accent" pointe onPress={() => router.replace("/")} />;
  }

  return (
    <EcranBase
      phrase={titre}
      voix={voixComplete}
      reglages={false}
      muet
      retour={false}
      sansBarre
      fond={alerteDouce ? "#FFF4D6" : undefined}
      droite={
        <Pressable
          onPress={() => setArret(true)}
          accessibilityRole="button"
          accessibilityLabel="Arrêter le trajet"
          style={{ width: 52, height: 52, borderRadius: 8, backgroundColor: COULEURS.blanc, borderWidth: 2, borderColor: COULEURS.ligne, alignItems: "center", justifyContent: "center" }}
        >
          <Icone nom="close" taille={30} couleur={COULEURS.encre} />
        </Pressable>
      }
      bas={
        <View style={{ gap: 10 }}>
          {reponses}
          {boutonsFixes}
        </View>
      }
    >
      <Progression trajet={trajet} courante={etapeCourante} />

      {sansPosition && !enMarche && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 8, backgroundColor: COULEURS.jaune }}>
          <Icone nom="location-off" taille={30} couleur={COULEURS.encre} />
          <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: COULEURS.encre }}>Position non autorisée : je ne peux pas vous suivre.</Text>
        </View>
      )}

      <Pressable
        onPress={reecouter}
        accessibilityRole="button"
        accessibilityLabel="Réécouter"
        style={{
          flex: 1,
          minHeight: 300,
          borderRadius: 12,
          backgroundColor: aide ? COULEURS.jaune : COULEURS.accentPale,
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          padding: 16,
        }}
      >
        {etape && phase.type !== "marcher" && !aide && <Badge etape={etape} />}

        {aPied && guide ? (
          <View style={{ alignItems: "center", gap: 6 }}>
            <View style={{ transform: [{ rotate: angleFleche + "deg" }] }}>
              <Icone nom="arrow-upward" taille={150} couleur={COULEURS.accent} />
            </View>
            <Text style={{ fontSize: 56, fontWeight: "700", color: COULEURS.encre }}>
              {guide.distanceVirage !== null && guide.type !== "hors"
                ? distanceCourte(Math.max(0, guide.distanceVirage))
                : distanceCourte(guide.distanceFin)}
            </Text>
            {guide.type !== "droit" && guide.type !== "hors" && guide.virage && (
              <Icone nom={symboleConsigne} taille={64} couleur={COULEURS.accent} />
            )}
            {guide.type === "hors" && <Icone nom="warning" taille={56} couleur={COULEURS.rouge} />}
          </View>
        ) : (
          <GrandRond
            icone={aide ? (etape?.type === "train" ? "business" : "support-agent") : symboleConsigne}
            fond={COULEURS.blanc}
            trait={aide ? COULEURS.encre : COULEURS.accent}
            taille={phase.type === "rouler" ? 110 : 150}
          />
        )}

        {phase.type === "attendre" && etape && etat.suggestion === null && (
          <View style={{ alignItems: "center", gap: 4 }}>
            {etape.direction ? <Text style={{ fontSize: 22, fontWeight: "700", color: COULEURS.encre }}>vers {etape.direction}</Text> : null}
            <Text style={{ fontSize: 30, fontWeight: "700", color: COULEURS.encre }}>{texteHeure(etape.departIso)}</Text>
          </View>
        )}

        {phase.type === "rouler" && etape && (
          <LigneDesArrets etape={etape} arretsPasses={etat.arretsPasses} nomArrivee={nomArrivee} />
        )}

        <Icone nom="volume-up" taille={30} couleur={COULEURS.accent} />
      </Pressable>

      {/* Outils de test : pour la développeuse, cachés par défaut */}
      <Pressable
        onPress={() => setOutils(!outils)}
        accessibilityRole="button"
        accessibilityLabel="Outils de test"
        style={{ alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, padding: 6 }}
      >
        <Icone nom="science" taille={18} couleur={COULEURS.gris} />
        <Text style={{ fontSize: 13, color: COULEURS.gris, fontWeight: "700" }}>Outils de test</Text>
      </Pressable>
      {outils && (
        <View style={{ backgroundColor: COULEURS.blanc, borderRadius: 8, padding: 12, gap: 6, borderWidth: 2, borderColor: COULEURS.ligne }}>
          <Text style={{ fontSize: 13, color: COULEURS.gris, textAlign: "center" }}>
            Simulation — phase : {phase.type}
            {etat.distanceCible !== null ? " — cible à " + Math.round(etat.distanceCible) + " m" : ""}
            {attendUneReponse ? " — j'attends une réponse" : ""}
          </Text>
          <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
            <Pressable onPress={() => setEnMarche(!enMarche)} style={{ padding: 10 }}>
              <Text style={{ fontSize: 17, fontWeight: "700", color: COULEURS.accent }}>{enMarche ? "Pause" : "Démarrer"}</Text>
            </Pressable>
            <Pressable onPress={() => setRythme((rythme + 1) % RYTHMES.length)} style={{ padding: 10 }}>
              <Text style={{ fontSize: 17, fontWeight: "700", color: COULEURS.accent }}>{NOMS_RYTHMES[rythme]}</Text>
            </Pressable>
            <Pressable onPress={recommencer} style={{ padding: 10 }}>
              <Text style={{ fontSize: 17, fontWeight: "700", color: COULEURS.accent }}>Recommencer</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => setBoussoleReelle(!boussoleReelle)} style={{ padding: 6, alignItems: "center" }}>
            <Text style={{ fontSize: 15, color: COULEURS.encre }}>
              Boussole : {boussoleReelle ? "du téléphone (tournez-vous !)" : "simulée"}
              {boussoleReelle && capTelephone !== null ? " — " + Math.round(capTelephone) + "°" : ""}
            </Text>
          </Pressable>
        </View>
      )}
    </EcranBase>
  );
}

// « Descendez ! » : l'écran entier change de couleur (jaune), un grand carré blanc avec le bus.
function AlerteDescente(props: { manque: boolean; titre: string; lieu: string; onRepeter: () => void; onAide: () => void }) {
  const marges = useSafeAreaInsets();
  const fond = props.manque ? ROUGE_PALE : JAUNE_FOND;
  return (
    <View style={{ flex: 1, backgroundColor: fond, paddingTop: marges.top }}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 22, padding: 20 }}>
        <View style={{ width: 190, height: 190, borderRadius: 30, backgroundColor: COULEURS.blanc, alignItems: "center", justifyContent: "center" }}>
          <Icone nom={props.manque ? "error" : "directions-bus"} taille={120} couleur={props.manque ? COULEURS.rouge : COULEURS.encre} />
        </View>
        <Text style={{ fontSize: 50, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>{props.titre}</Text>
        <View style={{ backgroundColor: COULEURS.blanc, borderRadius: 10, paddingHorizontal: 24, paddingVertical: 12 }}>
          <Text style={{ fontSize: 28, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>{props.lieu}</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 12, padding: 16, paddingBottom: Math.max(marges.bottom, 16) }}>
        <GrosBouton direct flex haut={76} icone="replay" texte="Répéter" ton="contour" onPress={props.onRepeter} />
        <GrosBouton direct flex haut={76} icone="sos" texte="Aide" ton="rouge" onPress={props.onAide} />
      </View>
    </View>
  );
}

export default function EcranGuidage() {
  const choix = trajetChoisi();
  if (choix === null) {
    return (
      <EcranBase phrase="Guidage" voix="Aucun trajet n'est choisi. Touchez la flèche pour revenir." sansBarre>
        <EtatPlein icone="info" titre="Aucun trajet choisi" />
      </EcranBase>
    );
  }
  return <Guide trajet={choix.trajet} nomDestination={choix.nomDestination} />;
}