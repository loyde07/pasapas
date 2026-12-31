import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { texteDuree, texteHeure } from "../api/heure";
import { chercherTrajets, Etape, estAPiedSeulement, Trajet, transportsDuTrajet } from "../api/itineraire";
import { phraseResume } from "../api/phrases";
import { positionDuTelephone } from "../api/position";
import { BoutonIcone, dire, EcranBase, EtatPlein, GrandRond, GrosBouton, Icone } from "../composants/Ui";
import { symboleEtape } from "../composants/pictos";
import { HEURE_TEST } from "../config";
import { couleursDuLieu, symboleDuLieu } from "../constantes/images";
import { choisirTrajet } from "../guidage/trajetEnCours";
import { trouverLieu } from "../db/lieux";
import { COULEURS } from "../theme";

type Etat = "chargement" | "recherche" | "resultats" | "aucun" | "erreur" | "sans-position";

type Destination = {
  nom: string;
  latitude: number;
  longitude: number;
  icone: string | null;
};

// Une étape en petit : marcheur + minutes, ou véhicule + numéro de ligne sur fond jaune.
function Puce(props: { e: Etape }) {
  const e = props.e;
  const vehicule = e.type !== "marche";
  return (
    <View
      style={{
        minWidth: 62,
        alignItems: "center",
        gap: 2,
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 8,
        backgroundColor: vehicule ? COULEURS.accentPale : COULEURS.blanc,
        borderWidth: vehicule ? 0 : 2,
        borderColor: COULEURS.ligne,
      }}
    >
      <Icone nom={symboleEtape(e.type)} taille={30} couleur={COULEURS.accent} />
      {vehicule && e.ligne ? (
        <View style={{ backgroundColor: COULEURS.jaune, borderRadius: 6, paddingHorizontal: 6 }}>
          <Text style={{ fontSize: 17, fontWeight: "700", color: COULEURS.encre }}>{e.ligne}</Text>
        </View>
      ) : null}
      <Text style={{ fontSize: 13, fontWeight: "700", color: COULEURS.encre }}>{texteDuree(e.dureeMin)}</Text>
    </View>
  );
}

export default function TrajetEcran() {
  const { id, nom, lat, lon } = useLocalSearchParams<{ id?: string; nom?: string; lat?: string; lon?: string }>();

  const [destination, setDestination] = useState<Destination | null>(null);
  const [etat, setEtat] = useState<Etat>("chargement");
  const [trajets, setTrajets] = useState<Trajet[]>([]);
  const [choisi, setChoisi] = useState<number | null>(null);

  async function chercher(dest: Destination) {
    setEtat("recherche");
    setChoisi(null);
    const position = await positionDuTelephone();
    if (position === undefined) {
      setEtat("sans-position");
      return;
    }
    try {
      const liste = await chercherTrajets(position, { latitude: dest.latitude, longitude: dest.longitude }, HEURE_TEST);
      setTrajets(liste);
      setEtat(liste.length === 0 ? "aucun" : "resultats");
    } catch {
      setEtat("erreur");
    }
  }

  useEffect(() => {
    async function preparer() {
      let dest: Destination | null = null;
      if (id) {
        const lieu = await trouverLieu(Number(id));
        if (lieu) dest = { nom: lieu.nom, latitude: lieu.latitude, longitude: lieu.longitude, icone: lieu.icone };
      } else if (nom && lat && lon) {
        dest = { nom, latitude: parseFloat(lat), longitude: parseFloat(lon), icone: null };
      }
      if (dest) {
        setDestination(dest);
        chercher(dest);
      }
    }
    preparer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, nom, lat, lon]);

  // Toucher un trajet : on l'écoute, on le sélectionne. Il ne se déplie pas.
  function toucher(index: number) {
    setChoisi(index);
    dire(
      phraseResume(trajets[index]) +
        " Touchez l'œil pour tout voir en détail, ou le bonhomme vert qui marche pour partir."
    );
  }

  function toutVoir() {
    if (choisi === null || destination === null) return;
    choisirTrajet(trajets[choisi], destination.nom);
    router.push("/trajet-detail");
  }

  function partir() {
    if (choisi === null || destination === null) return;
    const t = trajets[choisi];
    choisirTrajet(t, destination.nom);
    const transports = transportsDuTrajet(t)
      .map((x) => x.type + ":" + (x.reseau ?? ""))
      .join(",");
    if (transports === "") {
      router.push("/guidage"); // à pied seulement : pas de rappel de ticket
      return;
    }
    router.push({ pathname: "/rappels", params: { transports } });
  }

  const nomDest = destination?.nom ?? "";
  const c = couleursDuLieu(destination?.icone ?? null);

  const voix =
    etat === "resultats"
      ? trajets.length === 1
        ? "J'ai trouvé un trajet pour aller à " + nomDest + ". Touchez-le pour l'écouter."
        : "J'ai trouvé " + trajets.length + " trajets pour aller à " + nomDest + ". Touchez-en un pour l'écouter."
      : etat === "aucun"
      ? "Je n'ai pas trouvé de trajet."
      : etat === "erreur"
      ? "Je n'ai pas pu chercher. Vérifiez votre connexion."
      : etat === "sans-position"
      ? "Je ne trouve pas où vous êtes. Vérifiez que la position est allumée."
      : "Je pars de votre position. Je cherche votre trajet vers " + nomDest + ".";

  const probleme = etat === "aucun" || etat === "erreur" || etat === "sans-position";

  return (
    <EcranBase
      phrase={etat === "resultats" ? "Voici le trajet" : probleme ? "Oups" : "Je cherche…"}
      voix={voix}
      sansBarre={probleme || choisi !== null}
      bas={
        choisi !== null && etat === "resultats" ? (
          <View style={{ flexDirection: "row", gap: 12 }}>
            <BoutonIcone flex icone="visibility" libelle="Tout voir" explication="Bouton avec l'œil. Si vous touchez encore, vous voyez tout le trajet en détail." ton="contour" onPress={toutVoir} />
            <BoutonIcone flex icone="directions-walk" libelle="Partir" explication="Bouton vert avec le bonhomme qui marche. Si vous touchez encore, vous partez et je commence à vous guider." ton="vert" pointe onPress={partir} />
          </View>
        ) : probleme ? (
          <View style={{ gap: 10 }}>
            <GrosBouton icone="refresh" texte="Réessayer" ton="accent" onPress={() => destination && chercher(destination)} />
            <GrosBouton icone="search" texte="Un autre endroit" ton="contour" onPress={() => router.replace("/destination")} />
          </View>
        ) : undefined
      }
    >
      {/* Où je vais */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 10,
          borderRadius: 10,
          backgroundColor: destination?.icone ? c.fond : COULEURS.accentPale,
        }}
      >
        <GrandRond icone={symboleDuLieu(destination?.icone ?? null)} fond="rgba(255,255,255,0.78)" trait={c.trait} taille={56} />
        <Text style={{ flex: 1, fontSize: 24, fontWeight: "700", color: COULEURS.encre }} numberOfLines={2}>
          {nomDest}
        </Text>
        <Pressable
          onPress={() => dire("Vous allez à " + nomDest)}
          accessibilityRole="button"
          accessibilityLabel={"Écouter : " + nomDest}
          style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: COULEURS.blanc, alignItems: "center", justifyContent: "center" }}
        >
          <Icone nom="volume-up" taille={26} couleur={COULEURS.accent} />
        </Pressable>
      </View>

      {(etat === "chargement" || etat === "recherche") && (
        <EtatPlein icone="directions-bus" titre="" tourne />
      )}
      {etat === "aucun" && <EtatPlein icone="sentiment-dissatisfied" fond={COULEURS.jaune} trait={COULEURS.encre} titre="Aucun trajet trouvé" />}
      {etat === "erreur" && <EtatPlein icone="wifi-off" fond={COULEURS.jaune} trait={COULEURS.encre} titre="Pas de connexion" detail="Vérifiez Internet, puis réessayez." />}
      {etat === "sans-position" && (
        <EtatPlein icone="location-off" fond={COULEURS.jaune} trait={COULEURS.encre} titre="Je ne trouve pas où vous êtes" detail="Allumez la position du téléphone." />
      )}

      {etat === "resultats" &&
        trajets.map((t, index) => {
          const actif = choisi === index;
          const piedSeul = estAPiedSeulement(t);
          return (
            <Pressable
              key={index}
              onPress={() => toucher(index)}
              accessibilityRole="button"
              accessibilityState={{ selected: actif }}
              accessibilityLabel={phraseResume(t)}
              style={{
                padding: 12,
                borderRadius: 10,
                borderWidth: 3,
                borderColor: actif ? COULEURS.accent : COULEURS.ligne,
                backgroundColor: actif ? COULEURS.accentPale : COULEURS.blanc,
                gap: 10,
              }}
            >
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                {t.etapes.map((e, i) => (
                  <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    {i > 0 && <Icone nom="arrow-forward" taille={18} couleur={COULEURS.gris} />}
                    <Puce e={e} />
                  </View>
                ))}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Icone nom="flag" taille={30} couleur={COULEURS.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 28, fontWeight: "700", color: COULEURS.encre }}>
                    {texteHeure(t.arriveeIso)}
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: "700", color: COULEURS.gris }}>
                    {piedSeul ? "À pied · " : "Départ " + texteHeure(t.departIso) + " · "}
                    {texteDuree(t.dureeMin)}
                    {t.correspondances > 0 ? " · " + t.correspondances + " changement" + (t.correspondances > 1 ? "s" : "") : ""}
                  </Text>
                </View>
                <Pressable
                  onPress={() => dire(phraseResume(t))}
                  accessibilityRole="button"
                  accessibilityLabel="Écouter ce trajet"
                  style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: actif ? COULEURS.blanc : COULEURS.accentPale, alignItems: "center", justifyContent: "center" }}
                >
                  <Icone nom="volume-up" taille={28} couleur={COULEURS.accent} />
                </Pressable>
              </View>
            </Pressable>
          );
        })}
    </EcranBase>
  );
}