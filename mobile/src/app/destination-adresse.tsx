import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { adresseParlee, chercherAdresses, Resultat, texteDistance } from "../api/adresses";
import { positionDuTelephone } from "../api/position";
import BoutonMicro from "../composants/BoutonMicro";
import {
  Champ,
  dire,
  EcranBase,
  EtatPlein,
  GrosBouton,
  Icone,
  LigneChoix,
  Message,
} from "../composants/Ui";
import { COULEURS } from "../theme";

// Combien de lieux on propose au maximum
const MAX_LIEUX = 5;

// « Nom du lieu, rue, ville » → le nom d'un côté, l'adresse de l'autre
function separer(libelle: string): { titre: string; detail: string } {
  const parties = libelle.split(", ");
  return { titre: parties[0], detail: parties.slice(1).join(", ") };
}

// « Un autre endroit » : une adresse ou un lieu qui n'est pas enregistré.
// Voix ou écrit : les résultats sont présentés de la même façon, un lieu à la fois.
export default function DestinationAdresse() {
  const { q, v, a } = useLocalSearchParams<{ q?: string; v?: string; a?: string }>();
  const [texte, setTexte] = useState(q ?? "");
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [sansPosition, setSansPosition] = useState(false);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const dejaCherche = useRef(false);
  // US-301 : ce que le téléphone a compris, à vérifier avant d'afficher les résultats
  const [compris, setCompris] = useState<{ texte: string; autres: string[] } | null>(null);

  function verifier(texteDit: string, autres: string[]) {
    const propres = autres.filter((x) => x !== texteDit).slice(0, 2);
    setCompris({ texte: texteDit, autres: propres });
    setResultats(null);
    dire("J'ai compris : " + texteDit + ". Est-ce bien cela ? Touchez oui, ou non pour redire.");
  }

  // Ce que la voix dit pour un lieu : son nom, son adresse, sa distance
  function description(r: Resultat): string {
    const { titre, detail } = separer(r.libelle);
    return (
      titre +
      (detail !== "" ? ", " + adresseParlee(detail) : "") +
      (r.distanceKm !== null ? ", " + texteDistance(r.distanceKm) : "")
    );
  }

  function annoncer(liste: Resultat[], sansPos: boolean) {
    const pos = sansPos ? " Je ne sais pas où vous êtes : je ne peux pas dire la distance." : "";
    dire(
      (liste.length === 1 ? "J'ai trouvé un lieu." : "J'ai trouvé " + liste.length + " lieux.") +
        pos + " Touchez le petit haut-parleur pour écouter un lieu, et touchez le lieu pour le choisir."
    );
  }

  async function chercher(voix?: string, autres: string[] = []) {
    const recherche = voix ?? texte;
    if (recherche.trim() === "") {
      setMessage("Écrivez un lieu ou une adresse");
      dire("Écrivez un lieu ou une adresse.");
      return;
    }
    setEnCours(true);
    setMessage("");
    setResultats(null);
    setChoisi(null);
    try {
      const position = await positionDuTelephone();
      let liste = await chercherAdresses(recherche, position, MAX_LIEUX);
      // Rien trouvé avec la première façon de comprendre : on essaie les autres
      if (voix !== undefined && liste.length === 0) {
        for (const autre of autres) {
          liste = await chercherAdresses(autre, position, MAX_LIEUX);
          if (liste.length > 0) break;
        }
      }
      setResultats(liste);
      setSansPosition(position === undefined);
      if (liste.length === 0) {
        dire("Je n'ai rien trouvé. Essayez avec la rue et la ville.");
      } else {
        annoncer(liste, position === undefined);
      }
    } catch (e) {
      setMessage("Il y a eu un problème. Vérifiez la connexion.");
    }
    setEnCours(false);
  }

  // On arrive depuis « Où aller ? » avec un texte déjà dit : on vérifie, ou on cherche tout de suite.
  useEffect(() => {
    if (q && !dejaCherche.current) {
      dejaCherche.current = true;
      if (v === "1") verifier(q, a ? a.split("|") : []);
      else chercher(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─────────── « J'ai compris » : on vérifie avant de chercher ───────────
  if (compris !== null) {
    return (
      <EcranBase
        phrase="J'ai compris"
        voix={"J'ai compris : " + compris.texte + ". Est-ce bien cela ? Touchez le bouton vert pour chercher, ou le bouton blanc pour redire."}
        sansBarre
        bas={
          <View style={{ flexDirection: "row", gap: 12 }}>
            <GrosBouton
              flex
              haut={96}
              icone="check"
              texte="Oui"
              ton="vert"
              pointe
              onPress={() => {
                const c = compris;
                setCompris(null);
                setTexte(c.texte);
                chercher(c.texte, c.autres);
              }}
            />
            <GrosBouton
              flex
              haut={96}
              icone="close"
              texte="Non"
              ton="contour"
              onPress={() => {
                setCompris(null);
                setTexte("");
                dire("D'accord. Touchez le micro et redites où vous voulez aller.");
              }}
            />
          </View>
        }
      >
        <Pressable
          onPress={() => dire("J'ai compris : " + compris.texte)}
          accessibilityRole="button"
          accessibilityLabel={"Écouter : " + compris.texte}
          style={{ borderRadius: 12, backgroundColor: COULEURS.accentPale, padding: 24, gap: 10, alignItems: "center" }}
        >
          <Text style={{ fontSize: 16, fontWeight: "700", color: COULEURS.gris }}>Vous avez dit</Text>
          <Text style={{ fontSize: 34, fontWeight: "700", color: COULEURS.encre, textAlign: "center" }}>{compris.texte}</Text>
          <Icone nom="volume-up" taille={30} couleur={COULEURS.accent} />
        </Pressable>
        {compris.autres.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: COULEURS.gris }}>Ou peut-être</Text>
            {compris.autres.map((x) => (
              <LigneChoix key={x} icone="mic" titre={x} choisi={false} onPress={() => verifier(x, [])} onEcouter={() => dire(x)} />
            ))}
          </View>
        )}
      </EcranBase>
    );
  }

  // ─────────── Chercher (micro ou écrit) ───────────
  const voix = "Un autre endroit. Touchez le micro et dites l'adresse, ou écrivez-la dans la case blanche. Puis touchez Chercher.";

  return (
    <EcranBase
      phrase="Un autre endroit"
      voix={voix}
      sansBarre
      bas={
        choisi !== null ? (
          <View style={{ flexDirection: "row", gap: 12 }}>
            <GrosBouton
              flex
              haut={96}
              icone="check"
              texte="Oui"
              ton="vert"
              pointe
              confirmer={"Bouton vert, oui. Si vous touchez encore, je cherche le trajet pour aller à " + separer(choisi.libelle).titre + "."}
              onPress={() =>
                router.push({
                  pathname: "/trajet",
                  params: { nom: choisi.libelle, lat: String(choisi.latitude), lon: String(choisi.longitude) },
                })
              }
            />
            <GrosBouton flex haut={96} icone="close" texte="Non" ton="contour" onPress={() => { setChoisi(null); dire("D'accord. Choisissez un autre lieu."); }} />
          </View>
        ) : (
          <GrosBouton icone="search" texte="Chercher" ton="accent" charge={enCours} onPress={() => chercher()} />
        )
      }
    >
      <BoutonMicro petit="Dire l'adresse" invite="Dites le nom du lieu où vous voulez aller." onTexte={(dit, autres) => verifier(dit, autres)} />
      <Champ valeur={texte} onChange={setTexte} placeholder="Nom du lieu ou adresse" icone="search" onValider={() => chercher()} />
      <Message texte={message} />

      {resultats !== null && resultats.length === 0 && (
        <EtatPlein icone="search-off" titre="Rien trouvé" detail="Essayez avec la rue et la ville." />
      )}

      {sansPosition && resultats !== null && resultats.length > 0 && <Message texte="Position inconnue : pas de distance." />}

      {resultats?.map((r, i) => {
        const { titre, detail } = separer(r.libelle);
        return (
          <LigneChoix
            key={i}
            icone="place"
            titre={titre}
            detail={[detail, r.distanceKm !== null ? texteDistance(r.distanceKm) : ""].filter((x) => x !== "").join(" · ")}
            choisi={choisi === r}
            onEcouter={() => dire(description(r))}
            onPress={() => {
              setChoisi(r);
              dire(description(r) + ". Voulez-vous y aller ?");
            }}
          />
        );
      })}
    </EcranBase>
  );
}