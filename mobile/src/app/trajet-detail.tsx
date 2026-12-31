import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { texteDuree, texteHeure } from "../api/heure";
import { transportsDuTrajet } from "../api/itineraire";
import { elementsDuTrajet, phraseDetail, phraseElement, type Element } from "../api/phrases";
import { BoutonIcone, dire, EcranBase, EtatPlein, Icone } from "../composants/Ui";
import { symboleEtape } from "../composants/pictos";
import { trajetChoisi } from "../guidage/trajetEnCours";
import { COULEURS } from "../theme";

// Une carte du détail. Toucher la carte lit son contenu à voix haute.
function Carte(props: { fond: string; bord: string; icone: string; trait: string; parole: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={() => dire(props.parole)}
      accessibilityRole="button"
      accessibilityLabel={props.parole}
      style={{
        flexDirection: "row",
        gap: 12,
        backgroundColor: props.fond,
        borderColor: props.bord,
        borderWidth: 2,
        borderRadius: 10,
        padding: 12,
      }}
    >
      <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.8)", alignItems: "center", justifyContent: "center" }}>
        <Icone nom={props.icone} taille={32} couleur={props.trait} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>{props.children}</View>
      <Icone nom="volume-up" taille={24} couleur={COULEURS.gris} />
    </Pressable>
  );
}

const T = { fontSize: 18, fontWeight: "700", color: COULEURS.encre } as const;
const G = { fontSize: 24, fontWeight: "700", color: COULEURS.encre } as const;

// « Tout voir » : le trajet en détail, étape par étape.
export default function TrajetDetail() {
  const choix = trajetChoisi();

  if (choix === null) {
    return (
      <EcranBase phrase="Tout voir" voix="Aucun trajet n'est choisi. Touchez la flèche pour revenir." sansBarre>
        <EtatPlein icone="info" titre="Aucun trajet choisi" />
      </EcranBase>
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

  const tout = phraseDetail(trajet, nomDestination);

  return (
    <EcranBase
      phrase="Tout voir"
      voix={"Voici le trajet en détail. Touchez une carte pour l'écouter. Le bouton vert avec le bonhomme qui marche sert à partir."}
      sansBarre
      bas={
        <View style={{ flexDirection: "row", gap: 12 }}>
          <BoutonIcone flex icone="volume-up" libelle="Tout écouter" ton="contour" mode="direct" onPress={() => dire(tout)} />
          <BoutonIcone flex icone="directions-walk" libelle="Partir" explication="Bouton vert avec le bonhomme qui marche. Si vous touchez encore, vous partez et je commence à vous guider." ton="vert" pointe onPress={demarrer} />
        </View>
      }
    >
      {/* Le résumé */}
      <Pressable
        onPress={() => dire(tout)}
        accessibilityRole="button"
        accessibilityLabel="Écouter le résumé"
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 10, backgroundColor: COULEURS.accentPale }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 32, fontWeight: "700", color: COULEURS.encre }}>
            {texteHeure(trajet.departIso)}  →  {texteHeure(trajet.arriveeIso)}
          </Text>
          <Text style={{ fontSize: 17, fontWeight: "700", color: COULEURS.gris }}>
            {texteDuree(trajet.dureeMin)}
            {trajet.correspondances > 0 ? " · " + trajet.correspondances + " changement" + (trajet.correspondances > 1 ? "s" : "") : ""}
          </Text>
        </View>
        <Icone nom="volume-up" taille={30} couleur={COULEURS.accent} />
      </Pressable>

      {elements.map((el, i) => {
        const parole = phraseElement(el, nomDestination);

        if (el.genre === "changement") {
          return (
            <Carte key={i} fond={COULEURS.jaune} bord="#F2CF6B" icone="swap-horiz" trait={COULEURS.encre} parole={parole}>
              <Text style={G}>Changement</Text>
              <Text style={T}>{el.minutes < 1 ? "Tout de suite" : "Attendez " + texteDuree(el.minutes)}</Text>
              <Text style={T}>{el.lieu}</Text>
            </Carte>
          );
        }

        const e = el.etape;
        if (e.type === "marche") {
          return (
            <Carte key={i} fond={COULEURS.blanc} bord={COULEURS.ligne} icone="directions-walk" trait={COULEURS.accent} parole={parole}>
              <Text style={G}>
                {texteDuree(e.dureeMin)}
                {e.distanceM !== null ? " · " + e.distanceM + " m" : ""}
              </Text>
              <Text style={T}>Jusqu'à {e.versNom === "END" ? nomDestination : e.versNom}</Text>
            </Carte>
          );
        }

        return (
          <Carte key={i} fond={COULEURS.accentPale} bord="#C9C9F5" icone={symboleEtape(e.type)} trait={COULEURS.accent} parole={parole}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              {e.ligne ? (
                <View style={{ backgroundColor: COULEURS.jaune, borderRadius: 8, paddingHorizontal: 10 }}>
                  <Text style={{ fontSize: 28, fontWeight: "700", color: COULEURS.encre }}>{e.ligne}</Text>
                </View>
              ) : null}
              {e.direction ? <Text style={{ ...T, flex: 1 }}>vers {e.direction}</Text> : null}
            </View>
            {el.attenteMin !== null && el.attenteMin >= 1 && <Text style={T}>Attendez {texteDuree(el.attenteMin)}</Text>}
            <Text style={T}>
              {texteHeure(e.departIso)} · {e.depuisNom}
            </Text>
            <Text style={T}>
              {texteHeure(e.arriveeIso)} · {e.versNom}
            </Text>
            <Text style={{ fontSize: 15, fontWeight: "700", color: COULEURS.gris }}>
              {texteDuree(e.dureeMin)}
              {e.arrets.length > 0 ? " · " + e.arrets.length + " arrêt" + (e.arrets.length > 1 ? "s" : "") + " avant le vôtre" : ""}
              {" · "}
              {e.type === "train" ? "ticket à acheter avant de monter" : "ticket nécessaire"}
            </Text>
          </Carte>
        );
      })}

      <Carte
        fond="#DFF3D9"
        bord="#B9E3AE"
        icone="flag"
        trait={COULEURS.vert}
        parole={"Vous arrivez à " + nomDestination + ", à " + texteHeure(trajet.arriveeIso).replace(":", " heures ") + "."}
      >
        <Text style={G}>{nomDestination}</Text>
        <Text style={T}>Arrivée à {texteHeure(trajet.arriveeIso)}</Text>
      </Carte>
    </EcranBase>
  );
}