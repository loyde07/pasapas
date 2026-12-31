import { MaterialIcons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect } from "expo-router";
import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { ActivityIndicator, Animated, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { guideVocalAllume, optionsVoix } from "../reglages";
import { COULEURS } from "../theme";

type NomIcone = keyof typeof MaterialIcons.glyphMap;

// ───────── Un pictogramme ─────────
export function Icone(props: { nom: string; taille?: number; couleur?: string }) {
  return (
    <MaterialIcons
      name={props.nom as NomIcone}
      size={props.taille ?? 32}
      color={props.couleur ?? COULEURS.accent}
    />
  );
}

// ───────── Dire une phrase tout de suite (toucher un bouton, une carte…) ─────────
export function dire(texte: string) {
  Speech.stop();
  speakFr(texte, { ...optionsVoix() });
}

// ───────── Toucher un bouton : l'appli dit ce que c'est, puis fait l'action ─────────
// (pour que la personne sache toujours ce qu'elle touche, même sans lire)
let occupe = false;
export function direPuisAgir(texte: string, action: () => void) {
  if (occupe) return;
  occupe = true;
  let fait = false;
  let minuteur: ReturnType<typeof setTimeout> | null = null;
  const aller = () => {
    if (fait) return;
    fait = true;
    occupe = false;
    if (minuteur) clearTimeout(minuteur);
    action();
  };
  minuteur = setTimeout(aller, 700); // on n'attend pas la fin de la phrase : 0,7 seconde au plus
  Speech.stop();
  speakFr(texte, { ...optionsVoix(), onDone: aller, onStopped: aller, onError: aller });
}

// ───────── Le « double appui » : 1er toucher = j'explique, 2e toucher = je fais ─────────
// Principe d'accessibilité de toute l'appli : une personne qui ne lit pas doit pouvoir
// entendre à quoi sert un bouton ET ce qui va se passer, avant de valider.
// Un seul bouton peut être « armé » à la fois ; il se désarme tout seul après un moment.
let desarmerLAutre: (() => void) | null = null;

export function useDoubleAppui(explication: string, action: () => void, delaiMs: number = 15000) {
  const [arme, setArme] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const armeLe = useRef(0); // heure du 1er toucher (pour ignorer un rebond du doigt)

  const desarmer = useCallback(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    setArme(false);
  }, []);

  useEffect(
    () => () => {
      if (minuteur.current) clearTimeout(minuteur.current);
      if (desarmerLAutre === desarmer) desarmerLAutre = null;
    },
    [desarmer]
  );

  function toucher() {
    if (!arme) {
      if (desarmerLAutre && desarmerLAutre !== desarmer) desarmerLAutre();
      desarmerLAutre = desarmer;
      setArme(true);
      armeLe.current = Date.now();
      dire(explication + " Pour valider, touchez encore ce bouton.");
      if (minuteur.current) clearTimeout(minuteur.current);
      minuteur.current = setTimeout(desarmer, delaiMs);
      return;
    }
    // 2e toucher : on n'attend PAS la fin de l'explication (quand on connaît le bouton, deux touchers suffisent).
    // Seul un rebond du doigt (moins d'un quart de seconde) est ignoré.
    if (Date.now() - armeLe.current < 250) return;
    desarmer();
    if (desarmerLAutre === desarmer) desarmerLAutre = null;
    Speech.stop();
    action();
  }
  return { arme, toucher };
}

// Petite pastille « touchez encore » sur un bouton armé
function PastilleArme(props: { gauche?: boolean }) {
  return (
    <View
      style={{
        position: "absolute",
        top: -10,
        ...(props.gauche ? { left: -10 } : { right: -10 }),
        width: 34,
        height: 34,
        borderRadius: 8,
        backgroundColor: COULEURS.encre,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icone nom="touch-app" taille={22} couleur={COULEURS.blanc} />
    </View>
  );
}

// ───────── La voix d'un écran ─────────
// - À l'ouverture de l'écran : la voix parle SEULEMENT si le guide vocal est allumé.
// - repeter() : la voix parle toujours (quand on touche le bouton ▶).
// - parle : vrai pendant que la voix parle (sert au halo).
export function useNarration(texte: string, auto: boolean = true) {
  const [parle, setParle] = useState(false);
  const jeton = useRef(0);

  const dire = useCallback(() => {
    Speech.stop();
    const mien = ++jeton.current;
    setParle(true);
    const fini = () => {
      if (jeton.current === mien) setParle(false);
    };
    speakFr(texte, { ...optionsVoix(), onDone: fini, onStopped: fini, onError: fini });
  }, [texte]);

  useFocusEffect(
    useCallback(() => {
      if (auto && guideVocalAllume()) dire();
      return () => {
        jeton.current++;
        Speech.stop();
        setParle(false);
      };
    }, [dire, auto])
  );

  return { parle, repeter: dire };
}

const ContexteVoix = createContext(false);

// ───────── « Touchez ici » : la pastille sur le bon bouton + le halo quand la voix en parle ─────────
export function Repere(props: { pointe?: boolean; children: ReactNode; flex?: boolean }) {
  const parle = useContext(ContexteVoix);
  const halo = !!props.pointe && parle;
  const pulse = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (!halo) {
      pulse.setValue(0.3);
      return;
    }
    const boucle = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    );
    boucle.start();
    return () => boucle.stop();
  }, [halo, pulse]);

  return (
    <View style={props.flex ? { flex: 1 } : undefined}>
      {props.children}
      {halo && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -5,
            left: -5,
            right: -5,
            bottom: -5,
            borderWidth: 4,
            borderColor: COULEURS.accent,
            borderRadius: 12,
            opacity: pulse,
          }}
        />
      )}
      {props.pointe && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: -12,
            right: -8,
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: COULEURS.accent,
            borderWidth: 3,
            borderColor: COULEURS.blanc,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialIcons name="touch-app" size={20} color={COULEURS.blanc} />
        </View>
      )}
    </View>
  );
}

// ───────── Un gros bouton ─────────
export type Ton = "accent" | "contour" | "vert" | "rouge";

const TONS: Record<Ton, { fond: string; texte: string; bord: string }> = {
  accent: { fond: COULEURS.accent, texte: COULEURS.blanc, bord: COULEURS.accent },
  contour: { fond: COULEURS.blanc, texte: COULEURS.accent, bord: COULEURS.ligne },
  vert: { fond: COULEURS.vert, texte: COULEURS.blanc, bord: COULEURS.vert },
  rouge: { fond: COULEURS.rouge, texte: COULEURS.blanc, bord: COULEURS.rouge },
};

export function GrosBouton(props: {
  icone: string;
  texte: string;
  ton?: Ton;
  onPress: () => void;
  pointe?: boolean;
  flex?: boolean;
  haut?: number;
  charge?: boolean; // vrai = petit rond qui tourne, le bouton ne répond plus
  direct?: boolean; // vrai = agit tout de suite, sans dire son nom avant (urgence, répéter…)
  dit?: string; // ce que la voix dit en le touchant (par défaut : son texte)
  confirmer?: string; // DOUBLE APPUI : explication dite au 1er toucher ; l'action se fait au 2e toucher
}) {
  const t = TONS[props.ton ?? "accent"];
  const double = useDoubleAppui(props.confirmer ?? "", props.onPress);
  const arme = props.confirmer !== undefined && double.arme;

  const quandOnTouche = props.charge
    ? undefined
    : props.confirmer !== undefined
    ? double.toucher
    : props.direct
    ? props.onPress
    : () => direPuisAgir(props.dit ?? props.texte, props.onPress);

  return (
    <Repere pointe={props.pointe} flex={props.flex}>
      <Pressable
        onPress={quandOnTouche}
        accessibilityRole="button"
        accessibilityLabel={props.texte}
        style={{
          minHeight: props.haut ?? 64,
          backgroundColor: t.fond,
          borderColor: arme ? COULEURS.encre : t.bord,
          borderWidth: arme ? 4 : 2,
          borderRadius: 8,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
        }}
      >
        {props.charge ? (
          <ActivityIndicator size="large" color={t.texte} />
        ) : (
          <Icone nom={props.icone} taille={34} couleur={t.texte} />
        )}
        <Text style={{ color: t.texte, fontSize: 22, fontWeight: "700", flexShrink: 1 }}>
          {props.texte}
        </Text>
        {arme && <PastilleArme />}
      </Pressable>
    </Repere>
  );
}

// ───────── Un bouton avec un seul grand dessin (sans texte) ─────────
// mode « deux-temps » : le 1er toucher dit ce que c'est, le 2e toucher fait l'action.
// mode « dit-agit » : dit ce que c'est, puis fait l'action. mode « direct » : fait l'action (qui parle déjà).
export function BoutonIcone(props: {
  icone: string;
  libelle: string; // ce que la voix dit : « Tout voir »
  explication?: string; // en mode double appui : ce qui va se passer (par défaut : le libellé)
  ton?: Ton;
  onPress: () => void;
  mode?: "deux-temps" | "dit-agit" | "direct";
  pointe?: boolean;
  flex?: boolean;
  haut?: number;
}) {
  const t = TONS[props.ton ?? "accent"];
  const mode = props.mode ?? "deux-temps";
  const double = useDoubleAppui(props.explication ?? props.libelle + ".", props.onPress);
  const arme = mode === "deux-temps" && double.arme;

  function toucher() {
    if (mode === "direct") return props.onPress();
    if (mode === "dit-agit") return direPuisAgir(props.libelle, props.onPress);
    double.toucher();
  }

  return (
    <Repere pointe={props.pointe} flex={props.flex}>
      <Pressable
        onPress={toucher}
        accessibilityRole="button"
        accessibilityLabel={props.libelle}
        style={{
          minHeight: props.haut ?? 76,
          backgroundColor: t.fond,
          borderColor: arme ? COULEURS.encre : t.bord,
          borderWidth: arme ? 4 : 2,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icone nom={props.icone} taille={46} couleur={t.texte} />
        {arme && <PastilleArme />}
      </Pressable>
    </Repere>
  );
}

// ───────── Un petit bouton « Écouter » (haut-parleur) ─────────
export function BoutonEcouter(props: { libelle: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityLabel={props.libelle}
      style={{
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: COULEURS.accentPale,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icone nom="volume-up" taille={26} couleur={COULEURS.accent} />
    </Pressable>
  );
}

// ───────── Un lieu : grande carte pastel, grand rond blanc, un seul mot ─────────
// Le petit haut-parleur en haut à droite dit le nom du lieu.
export function TuileLieu(props: {
  icone: string;
  nom: string;
  fond: string;
  trait: string;
  onPress: () => void;
  onEcouter: () => void;
  confirmer?: string; // DOUBLE APPUI : explication dite au 1er toucher ; l'action se fait au 2e toucher
}) {
  const double = useDoubleAppui(props.confirmer ?? "", props.onPress);
  const arme = props.confirmer !== undefined && double.arme;
  return (
    <View style={{ width: "48%", height: 164 }}>
      <Pressable
        onPress={props.confirmer !== undefined ? double.toucher : props.onPress}
        accessibilityRole="button"
        accessibilityLabel={props.nom}
        style={{
          flex: 1,
          borderRadius: 10,
          borderWidth: arme ? 4 : 0,
          borderColor: COULEURS.encre,
          backgroundColor: props.fond,
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        }}
      >
        <View
          style={{
            width: 92,
            height: 92,
            borderRadius: 14,
            backgroundColor: "rgba(255,255,255,0.78)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icone nom={props.icone} taille={54} couleur={props.trait} />
        </View>
        <Text style={{ fontSize: 21, fontWeight: "700", color: COULEURS.encre }} numberOfLines={1}>
          {props.nom}
        </Text>
        {arme && <PastilleArme gauche />}
      </Pressable>
      <View style={{ position: "absolute", top: 6, right: 6 }}>
        <BoutonEcouter libelle={"Écouter : " + props.nom} onPress={props.onEcouter} />
      </View>
    </View>
  );
}

// ───────── Un grand rond avec un pictogramme dedans ─────────
export function GrandRond(props: { icone: string; fond: string; trait: string; taille?: number }) {
  const t = props.taille ?? 130;
  return (
    <View
      style={{
        width: t,
        height: t,
        borderRadius: Math.round(t * 0.2),
        backgroundColor: props.fond,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "center",
      }}
    >
      <Icone nom={props.icone} taille={Math.round(t * 0.58)} couleur={props.trait} />
    </View>
  );
}

// ───────── La flèche « retour » : douce, ronde, aux couleurs de l'appli ─────────
export function BoutonRetour(props: { onPress?: () => void }) {
  return (
    <Pressable
      onPress={() =>
        direPuisAgir("Retour", () => {
          if (props.onPress) props.onPress();
          else if (router.canGoBack()) router.back();
          else router.replace("/");
        })
      }
      accessibilityRole="button"
      accessibilityLabel="Retour"
      style={{
        width: 48,
        height: 48,
        borderRadius: 10,
        backgroundColor: COULEURS.accentPale,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icone nom="arrow-back" taille={28} couleur={COULEURS.accent} />
    </Pressable>
  );
}

// ───────── Un champ pour écrire (avec son pictogramme) ─────────
export function Champ(props: {
  valeur: string;
  onChange: (t: string) => void;
  placeholder: string;
  icone?: string;
  clavier?: "default" | "phone-pad";
  onValider?: () => void;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 60,
        backgroundColor: COULEURS.blanc,
        borderWidth: 2,
        borderColor: COULEURS.ligne,
        borderRadius: 8,
        paddingHorizontal: 14,
      }}
    >
      {props.icone && <Icone nom={props.icone} taille={28} couleur={COULEURS.accent} />}
      <TextInput
        value={props.valeur}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        placeholderTextColor={COULEURS.gris}
        keyboardType={props.clavier ?? "default"}
        returnKeyType={props.onValider ? "search" : "done"}
        onSubmitEditing={props.onValider}
        style={{ flex: 1, fontSize: 22, color: COULEURS.encre, paddingVertical: 12 }}
      />
    </View>
  );
}

// ───────── Un petit titre au-dessus d'un champ ─────────
export function Etiquette(props: { texte: string; icone?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
      {props.icone && <Icone nom={props.icone} taille={22} couleur={COULEURS.gris} />}
      <Text style={{ fontSize: 18, fontWeight: "700", color: COULEURS.encre }}>{props.texte}</Text>
    </View>
  );
}

// ───────── Une image à choisir (rond pastel + dessin + nom) ─────────
export function PastilleImage(props: {
  icone: string;
  nom: string;
  fond: string;
  trait: string;
  choisi: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: props.choisi }}
      accessibilityLabel={props.nom}
      style={{ width: "22.5%", alignItems: "center", gap: 4 }}
    >
      <View
        style={{
          width: 68,
          height: 68,
          borderRadius: 14,
          backgroundColor: props.fond,
          alignItems: "center",
          justifyContent: "center",
          borderWidth: 4,
          borderColor: props.choisi ? COULEURS.accent : "transparent",
        }}
      >
        <Icone nom={props.icone} taille={36} couleur={props.trait} />
        {props.choisi && (
          <View
            style={{
              position: "absolute",
              right: -6,
              top: -6,
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: COULEURS.accent,
              borderWidth: 2,
              borderColor: COULEURS.blanc,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icone nom="check" taille={16} couleur={COULEURS.blanc} />
          </View>
        )}
      </View>
      <Text style={{ fontSize: 13, fontWeight: "700", color: COULEURS.encre }} numberOfLines={1}>
        {props.nom}
      </Text>
    </Pressable>
  );
}

// ───────── Une ligne à choisir (adresse trouvée, etc.) : toucher = écouter + choisir ─────────
export function LigneChoix(props: {
  icone: string;
  titre: string;
  detail?: string;
  choisi: boolean;
  onPress: () => void;
  onEcouter?: () => void;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: props.choisi }}
      accessibilityLabel={props.titre}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 12,
        borderRadius: 10,
        borderWidth: 3,
        borderColor: props.choisi ? COULEURS.accent : COULEURS.ligne,
        backgroundColor: props.choisi ? COULEURS.accentPale : COULEURS.blanc,
      }}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 14,
          backgroundColor: props.choisi ? COULEURS.blanc : COULEURS.accentPale,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icone nom={props.choisi ? "check" : props.icone} taille={30} couleur={COULEURS.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 19, fontWeight: "700", color: COULEURS.encre }}>{props.titre}</Text>
        {props.detail !== undefined && props.detail !== "" && (
          <Text style={{ fontSize: 15, color: COULEURS.gris, fontWeight: "600" }}>{props.detail}</Text>
        )}
      </View>
      <BoutonEcouter libelle={"Écouter : " + props.titre} onPress={props.onEcouter ?? props.onPress} />
    </Pressable>
  );
}

// ───────── Une grande carte-action pastel : grand rond, un mot, petit haut-parleur ─────────
export function CarteAction(props: {
  icone: string;
  titre: string;
  fond: string;
  trait: string;
  onPress: () => void;
  onEcouter: () => void;
  haut?: number;
}) {
  return (
    <View style={{ height: props.haut ?? 170 }}>
      <Pressable
        onPress={() => direPuisAgir(props.titre, props.onPress)}
        accessibilityRole="button"
        accessibilityLabel={props.titre}
        style={{
          flex: 1,
          borderRadius: 12,
          backgroundColor: props.fond,
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        }}
      >
        <GrandRond icone={props.icone} fond="rgba(255,255,255,0.78)" trait={props.trait} taille={92} />
        <Text style={{ fontSize: 24, fontWeight: "700", color: COULEURS.encre }}>{props.titre}</Text>
      </Pressable>
      <View style={{ position: "absolute", top: 8, right: 8 }}>
        <BoutonEcouter libelle={"Écouter : " + props.titre} onPress={props.onEcouter} />
      </View>
    </View>
  );
}

// ───────── Un message qui occupe l'écran (chargement, rien trouvé, pas de connexion…) ─────────
export function EtatPlein(props: {
  icone: string;
  fond?: string;
  trait?: string;
  titre: string;
  detail?: string;
  tourne?: boolean;
}) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 18, paddingVertical: 30 }}>
      <GrandRond icone={props.icone} fond={props.fond ?? COULEURS.accentPale} trait={props.trait ?? COULEURS.accent} taille={150} />
      {props.tourne && <ActivityIndicator size="large" color={COULEURS.accent} />}
      {props.titre !== "" && (
        <Text style={{ fontSize: 26, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>
          {props.titre}
        </Text>
      )}
      {props.detail !== undefined && props.detail !== "" && (
        <Text style={{ fontSize: 15, color: COULEURS.gris, textAlign: "center" }}>{props.detail}</Text>
      )}
    </View>
  );
}

// ───────── Un petit message d'erreur doux (jamais agressif) ─────────
export function Message(props: { texte: string }) {
  if (props.texte === "") return null;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 12,
        borderRadius: 8,
        backgroundColor: COULEURS.jaune,
      }}
    >
      <Icone nom="info" taille={26} couleur={COULEURS.encre} />
      <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: COULEURS.encre }}>{props.texte}</Text>
    </View>
  );
}

// ───────── La barre du bas : toujours la même, toujours au même endroit ─────────
function ElementBarre(props: { icone: string; texte: string; onPress: () => void; couleur?: string }) {
  // Retour visuel : le bouton s'enfonce et se colore pendant l'appui, et reste coloré un instant après
  // (le temps que la voix dise son nom et que l'écran change).
  const [pris, setPris] = useState(false);
  const c = props.couleur ?? COULEURS.gris;
  return (
    <Pressable
      onPress={() => {
        setPris(true);
        setTimeout(() => setPris(false), 900);
        direPuisAgir(props.texte, props.onPress);
      }}
      accessibilityRole="button"
      accessibilityLabel={props.texte}
      style={({ pressed }) => {
        const actif = pressed || pris;
        return {
          flex: 1,
          alignItems: "center",
          gap: 2,
          paddingTop: 6,
          paddingBottom: 4,
          borderRadius: 14,
          backgroundColor: actif ? COULEURS.accentPale : "transparent",
          transform: [{ scale: actif ? 0.92 : 1 }],
        };
      }}
    >
      {({ pressed }) => {
        const actif = pressed || pris;
        const couleur = actif && !props.couleur ? COULEURS.accent : c;
        return (
          <>
            <Icone nom={props.icone} taille={30} couleur={couleur} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: couleur }}>{props.texte}</Text>
          </>
        );
      }}
    </Pressable>
  );
}

function BarreAssistant(props: { onMicro?: () => void }) {
  const marges = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-end",
        paddingHorizontal: 10,
        paddingTop: 8,
        paddingBottom: Math.max(marges.bottom, 12),
        backgroundColor: COULEURS.blanc,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        elevation: 10,
        shadowColor: COULEURS.encre,
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: -4 },
      }}
    >
      <ElementBarre icone="home" texte="Accueil" onPress={() => router.navigate("/")} />
      <ElementBarre icone="place" texte="Mes lieux" onPress={() => router.navigate("/lieux")} />
      <Pressable
        onPress={() => direPuisAgir("Parler", props.onMicro ?? (() => router.push("/destination")))}
        accessibilityRole="button"
        accessibilityLabel="Parler"
        style={({ pressed }) => ({
          width: 76,
          height: 76,
          marginTop: -30,
          borderRadius: 38,
          backgroundColor: pressed ? COULEURS.encre : COULEURS.accent,
          borderWidth: 5,
          borderColor: COULEURS.blanc,
          alignItems: "center",
          justifyContent: "center",
          elevation: pressed ? 1 : 6,
          transform: [{ scale: pressed ? 0.92 : 1 }],
        })}
      >
        <Icone nom="mic" taille={36} couleur={COULEURS.blanc} />
      </Pressable>
      <ElementBarre icone="group" texte="Proches" onPress={() => router.push("/contact")} />
      <ElementBarre icone="sos" texte="Aide" onPress={() => router.push("/aide")} couleur={COULEURS.rouge} />
    </View>
  );
}

// ───────── La page type ─────────
// - en haut : le nom de l'appli + les réglages (le guide vocal se règle dans Réglages)
// - le bandeau de l'assistant : une consigne très courte + un bouton ▶ pour réécouter
// - le contenu
// - la barre du bas (ou vos propres boutons avec « bas »)
export function EcranBase(props: {
  phrase: string; // la consigne courte affichée (1 à 3 mots)
  voix: string; // ce que la voix dit en entier
  children: ReactNode;
  bas?: ReactNode; // remplace la barre du bas
  sansBarre?: boolean;
  onMicro?: () => void;
  fond?: string;
  titre?: string;
  droite?: ReactNode; // remplace le bouton ▶ du bandeau (ex. croix « Arrêter »)
  retour?: boolean; // flèche « retour » en haut à gauche (vrai par défaut)
  muet?: boolean; // vrai = l'écran ne parle pas tout seul à l'ouverture (il gère sa voix lui-même)
  reglages?: boolean; // engrenage « Réglages » en haut à droite (vrai par défaut)
}) {
  const marges = useSafeAreaInsets();
  const { parle, repeter } = useNarration(props.voix, !props.muet);

  return (
    <ContexteVoix.Provider value={parle}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1, backgroundColor: props.fond ?? COULEURS.fond, paddingTop: marges.top }}>
        <View
          style={{
            height: 60,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            {props.retour !== false && <BoutonRetour />}
            <Text style={{ fontSize: 20, fontWeight: "700", color: COULEURS.accent }}>
              {props.titre ?? "Navo"}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {props.reglages !== false && (
            <Pressable
              onPress={() => direPuisAgir("Réglages", () => router.push("/parametres"))}
              accessibilityRole="button"
              accessibilityLabel="Réglages"
              style={{
                width: 48,
                height: 48,
                borderRadius: 8,
                backgroundColor: COULEURS.blanc,
                borderWidth: 2,
                borderColor: COULEURS.ligne,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icone nom="settings" taille={26} couleur={COULEURS.accent} />
            </Pressable>
          )}
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            paddingHorizontal: 16,
            paddingTop: 6,
            paddingBottom: 10,
          }}
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              backgroundColor: COULEURS.accent,
              borderWidth: 6,
              borderColor: COULEURS.accentPale,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icone nom="record-voice-over" taille={26} couleur={COULEURS.blanc} />
          </View>
          <Text style={{ flex: 1, fontSize: 28, fontWeight: "700", color: COULEURS.encre, lineHeight: 32 }}>
            {props.phrase}
          </Text>
          {props.droite ?? (
            <Pressable
              onPress={repeter}
              accessibilityRole="button"
              accessibilityLabel="Réécouter"
              style={{
                width: 52,
                height: 52,
                borderRadius: 8,
                backgroundColor: COULEURS.blanc,
                borderWidth: 2,
                borderColor: COULEURS.ligne,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icone nom="play-arrow" taille={34} couleur={COULEURS.accent} />
            </Pressable>
          )}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 14, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {props.children}
        </ScrollView>

        {props.bas ? (
          <View
            style={{
              gap: 10,
              padding: 16,
              paddingBottom: Math.max(marges.bottom, 16),
              backgroundColor: COULEURS.blanc,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}
          >
            {props.bas}
          </View>
        ) : props.sansBarre ? null : (
          <BarreAssistant onMicro={props.onMicro} />
        )}
      </View>
    </ContexteVoix.Provider>
  );
}