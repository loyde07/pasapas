// US-101 — Le tutoriel audio et visuel.
// Proposé à la première ouverture. On peut l'interrompre, le reprendre, l'ignorer (croix),
// et le revoir à tout moment depuis Réglages (engrenage).
// Les textes sont dans src/textes.ts. Pendant que Navo parle, l'élément dont il parle s'allume en jaune.
import * as Speech from "expo-speech";
import { router, useLocalSearchParams } from "expo-router";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { speakFr } from "../voix/parole";
import { BoutonIcone, dire, EcranBase, GrandRond, GrosBouton, Icone, TuileLieu } from "../composants/Ui";
import { autorisationsFaites, marquerTutoFait, optionsVoix } from "../reglages";
import { EtapeTuto, Segment, TUTO, TUTO_ESSAI, voixTuto } from "../textes";
import { COULEURS } from "../theme";

const ETAPES: EtapeTuto[] = ["bienvenue", "boutons", "destination", "trajet", "aide", "essai1", "essai2", "fin"];

const VERT_PALE = "#DDF1E4";
const ROUGE_PALE = "#FBE3E3";
const ORANGE_PALE = "#FDEBD8";

// Un élément qui s'allume en jaune quand Navo en parle
function Surligne(props: { actif: boolean; children: ReactNode; large?: boolean }) {
  return (
    <View
      style={{
        padding: 6,
        borderRadius: 16,
        borderWidth: 4,
        borderColor: props.actif ? "#E0A800" : "transparent",
        backgroundColor: props.actif ? COULEURS.jaune : "transparent",
        alignSelf: props.large ? "stretch" : "auto",
      }}
    >
      {props.children}
    </View>
  );
}

function Carre(props: { icone: string; fond: string; trait: string; taille?: number; legende?: string }) {
  const t = props.taille ?? 92;
  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      <View
        style={{
          width: t,
          height: t,
          borderRadius: 14,
          backgroundColor: props.fond,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icone nom={props.icone} taille={Math.round(t * 0.58)} couleur={props.trait} />
      </View>
      {props.legende && <Text style={{ fontSize: 15, fontWeight: "700", color: COULEURS.gris }}>{props.legende}</Text>}
    </View>
  );
}

// Un petit « écran de téléphone » dessiné, pour montrer à quoi ressemble l'appli
function Ecran(props: { children: ReactNode; actif?: boolean }) {
  return (
    <Surligne actif={!!props.actif} large>
      <View
        style={{
          backgroundColor: COULEURS.fond,
          borderWidth: 3,
          borderColor: COULEURS.encre,
          borderRadius: 18,
          padding: 12,
          gap: 12,
          alignItems: "center",
        }}
      >
        {props.children}
      </View>
    </Surligne>
  );
}

export default function Bienvenue() {
  const { revoir } = useLocalSearchParams<{ revoir?: string }>();
  const [n, setN] = useState(0);
  const [parle, setParle] = useState(false);
  const [cible, setCible] = useState<string | null>(null);
  const [essai1, setEssai1] = useState(false);
  const [essai2, setEssai2] = useState<"" | "oui" | "non">("");
  const jeton = useRef(0);
  const etape = ETAPES[n];
  const on = (c: string) => cible === c;

  // La voix lit l'écran morceau par morceau, même si le « guide vocal » est éteint : c'est le tutoriel.
  function lireSegments(segments: Segment[]) {
    Speech.stop();
    const mien = ++jeton.current;
    setParle(true);
    const suite = (i: number) => {
      if (jeton.current !== mien) return;
      if (i >= segments.length) {
        setParle(false);
        setCible(null);
        return;
      }
      setCible(segments[i].cible ?? null);
      let passe = false;
      const apres = () => {
        if (passe) return;
        passe = true;
        if (jeton.current === mien) setTimeout(() => suite(i + 1), 350);
      };
      // filet de sécurité si la voix ne dit jamais « j'ai fini »
      setTimeout(apres, 6000 + segments[i].voix.length * 90);
      speakFr(segments[i].voix, { ...optionsVoix(), onDone: apres, onStopped: apres, onError: apres });
    };
    suite(0);
  }
  const lireTexte = (texte: string) => lireSegments([{ voix: texte }]);

  function arreter() {
    jeton.current++;
    Speech.stop();
    setParle(false);
    setCible(null);
  }

  useEffect(() => {
    setCible(null);
    lireSegments(TUTO[etape].segments);
    return () => {
      jeton.current++;
      Speech.stop();
    };
  }, [etape]);

  function sortir() {
    Speech.stop();
    if (revoir) {
      router.back();
      return;
    }
    marquerTutoFait();
    router.replace(autorisationsFaites() ? "/" : "/autorisations");
  }

  return (
    <EcranBase
      phrase={TUTO[etape].phrase}
      voix={voixTuto(etape)}
      muet
      retour={false}
      reglages={false}
      sansBarre
      droite={
        // UN SEUL bouton : il arrête la voix quand elle parle, et la relance quand elle est arrêtée
        <Surligne actif={on("hautparleur")}>
          <Pressable
            onPress={() => (parle ? arreter() : lireSegments(TUTO[etape].segments))}
            accessibilityRole="button"
            accessibilityLabel={parle ? "Arrêter la voix" : "Écouter encore"}
            style={{
              width: 52,
              height: 52,
              borderRadius: 8,
              backgroundColor: parle ? COULEURS.accent : COULEURS.blanc,
              borderWidth: 2,
              borderColor: parle ? COULEURS.accent : COULEURS.ligne,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icone nom={parle ? "pause" : "volume-up"} taille={32} couleur={parle ? COULEURS.blanc : COULEURS.accent} />
          </Pressable>
        </Surligne>
      }
      bas={
        <View style={{ flexDirection: "row", gap: 10 }}>
          <BoutonIcone icone="close" libelle="Quitter la présentation" ton="contour" mode="dit-agit" onPress={sortir} flex />
          {n > 0 && (
            <BoutonIcone icone="arrow-back" libelle="Écran précédent" ton="contour" mode="dit-agit" onPress={() => setN(n - 1)} flex />
          )}
          {etape === "fin" ? (
            <BoutonIcone icone="check" libelle="Terminer" ton="vert" mode="dit-agit" onPress={sortir} flex pointe />
          ) : (
            <BoutonIcone icone="arrow-forward" libelle="Écran suivant" ton="accent" mode="dit-agit" onPress={() => setN(n + 1)} flex pointe />
          )}
        </View>
      }
    >
      <Points n={n} />

      <View style={{ flexDirection: "row", alignSelf: "center", alignItems: "center", gap: 8, backgroundColor: COULEURS.accentPale, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 12 }}>
        <Icone nom="slideshow" taille={22} couleur={COULEURS.accent} />
        <Text style={{ fontSize: 16, fontWeight: "700", color: COULEURS.accent }}>Présentation de Navo</Text>
      </View>

      {etape === "bienvenue" && (
        <View style={{ gap: 20, alignItems: "center", paddingTop: 8 }}>
          <GrandRond icone="waving-hand" fond={COULEURS.accentPale} trait={COULEURS.accent} taille={170} />
          <Text style={{ fontSize: 34, fontWeight: "700", color: COULEURS.encre }}>Navo</Text>
        </View>
      )}

      {etape === "boutons" && (
        <View style={{ gap: 22, alignItems: "center", paddingTop: 8 }}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Surligne actif={on("croix")}>
              <Carre icone="close" fond={COULEURS.blanc} trait={COULEURS.accent} taille={80} legende="Quitter" />
            </Surligne>
            <Surligne actif={on("retour")}>
              <Carre icone="arrow-back" fond={COULEURS.blanc} trait={COULEURS.accent} taille={80} legende="Retour" />
            </Surligne>
            <Surligne actif={on("suite")}>
              <Carre icone="arrow-forward" fond={COULEURS.accent} trait={COULEURS.blanc} taille={80} legende="Suite" />
            </Surligne>
          </View>
          <Surligne actif={on("hautparleur")}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Carre icone="volume-up" fond={COULEURS.blanc} trait={COULEURS.accent} taille={72} />
              <Text style={{ fontSize: 18, fontWeight: "700", color: COULEURS.gris }}>= écouter encore</Text>
            </View>
          </Surligne>
        </View>
      )}

      {etape === "destination" && (
        <Ecran actif={on("ecran")}>
          <Text style={{ fontSize: 20, fontWeight: "700", color: COULEURS.encre }}>Où allez-vous ?</Text>
          <Surligne actif={on("lieux")}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Surligne actif={on("maison")}>
                <Carre icone="home" fond={ORANGE_PALE} trait="#C9772B" taille={92} legende="Maison" />
              </Surligne>
              <Carre icone="local-hospital" fond={ROUGE_PALE} trait={COULEURS.rouge} taille={92} legende="Hôpital" />
            </View>
          </Surligne>
          <Surligne actif={on("micro")}>
            <Carre icone="mic" fond={COULEURS.accent} trait={COULEURS.blanc} taille={104} legende="Parler" />
          </Surligne>
        </Ecran>
      )}

      {etape === "trajet" && (
        <Ecran actif={on("ecran")}>
          <Surligne actif={on("ligne")} large>
            <View style={{ backgroundColor: COULEURS.blanc, borderWidth: 2, borderColor: COULEURS.ligne, borderRadius: 10, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
              <Icone nom="directions-walk" taille={32} couleur={COULEURS.gris} />
              <Icone nom="arrow-forward" taille={20} couleur={COULEURS.gris} />
              <Icone nom="directions-bus" taille={32} couleur={COULEURS.accent} />
              <Icone nom="arrow-forward" taille={20} couleur={COULEURS.gris} />
              <Icone nom="directions-walk" taille={32} couleur={COULEURS.gris} />
            </View>
          </Surligne>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Surligne actif={on("oeil")}>
              <Carre icone="visibility" fond={COULEURS.blanc} trait={COULEURS.accent} taille={84} legende="Tout voir" />
            </Surligne>
            <Surligne actif={on("partir")}>
              <Carre icone="directions-walk" fond={VERT_PALE} trait={COULEURS.vert} taille={84} legende="Partir" />
            </Surligne>
          </View>
        </Ecran>
      )}

      {etape === "aide" && (
        <View style={{ gap: 20, alignItems: "center", paddingTop: 8 }}>
          <Carre icone="sos" fond={COULEURS.rouge} trait={COULEURS.blanc} taille={150} legende="Aide" />
          <View style={{ flexDirection: "row", gap: 14 }}>
            <Carre icone="call" fond={VERT_PALE} trait={COULEURS.vert} taille={80} legende="Un proche" />
            <Carre icone="local-hospital" fond={ROUGE_PALE} trait={COULEURS.rouge} taille={80} legende="112" />
          </View>
        </View>
      )}

      {etape === "essai1" && (
        <View style={{ gap: 20, alignItems: "center", paddingTop: 8 }}>
          <View style={{ alignSelf: "stretch", alignItems: "center" }}>
            <TuileLieu
              icone="home"
              nom="Maison"
              fond={ORANGE_PALE}
              trait="#C9772B"
              onEcouter={() => {
                setEssai1(true);
                lireTexte(TUTO_ESSAI.essai1Reponse);
              }}
              onPress={() => lireTexte(TUTO_ESSAI.essai1Tuile)}
            />
          </View>
          {essai1 && <Icone nom="check-circle" taille={56} couleur={COULEURS.vert} />}
        </View>
      )}

      {etape === "essai2" && (
        <View style={{ gap: 16, paddingTop: 8 }}>
          <Text style={{ fontSize: 26, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>Continuer ?</Text>
          <GrosBouton
            icone="check"
            texte="Oui"
            ton="vert"
            haut={92}
            pointe={essai2 === ""}
            confirmer={TUTO_ESSAI.essai2Explication}
            onPress={() => {
              setEssai2("oui");
              lireTexte(TUTO_ESSAI.essai2Oui);
            }}
          />
          <GrosBouton
            icone="close"
            texte="Non"
            ton="contour"
            haut={92}
            confirmer={TUTO_ESSAI.essai2NonExplication}
            onPress={() => {
              setEssai2("non");
              lireTexte(TUTO_ESSAI.essai2Non);
            }}
          />
          {essai2 === "oui" && (
            <View style={{ alignItems: "center" }}>
              <Icone nom="check-circle" taille={56} couleur={COULEURS.vert} />
            </View>
          )}
        </View>
      )}

      {etape === "fin" && (
        <View style={{ alignItems: "center", gap: 20, paddingTop: 8 }}>
          <Carre icone="settings" fond={COULEURS.accentPale} trait={COULEURS.accent} taille={130} legende="Réglages" />
        </View>
      )}
    </EcranBase>
  );
}

function Points(props: { n: number }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, paddingBottom: 10 }}>
      {ETAPES.map((_, i) => (
        <View
          key={i}
          style={{
            width: i === props.n ? 28 : 10,
            height: 10,
            borderRadius: 3,
            backgroundColor: i <= props.n ? COULEURS.accent : COULEURS.ligne,
          }}
        />
      ))}
    </View>
  );
}