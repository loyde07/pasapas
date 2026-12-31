import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { adresseParlee, ADRESSE_INCONNUE } from "../api/adresses";
import { memeNom, nomSimple } from "../api/noms";
import BoutonMicro from "../composants/BoutonMicro";
import { Champ, dire, EcranBase, EtatPlein, GrandRond, GrosBouton, Icone, TuileLieu } from "../composants/Ui";
import { parler } from "../voix/ecoute";
import { couleursDuLieu, symboleDuLieu } from "../constantes/images";
import { Lieu, listerLieux } from "../db/lieux";
import { COULEURS } from "../theme";

// « Où voulez-vous aller ? » : on parle, on touche un lieu, ou on écrit.
export default function Destination() {
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [choisi, setChoisi] = useState<Lieu | null>(null);
  const [candidats, setCandidats] = useState<Lieu[] | null>(null); // plusieurs lieux correspondent : on les présente séparément
  const [texte, setTexte] = useState("");

  useFocusEffect(
    useCallback(() => {
      listerLieux().then(setLieux);
      setChoisi(null);
      setCandidats(null);
    }, [])
  );

  function choisir(lieu: Lieu) {
    setChoisi(lieu);
    dire("Vous voulez aller à " + lieu.nom + " ? Touchez le grand bouton vert pour dire oui.");
  }

  async function chercherEcrit(t: string, autres: string[] = [], parle = false) {
    const dit = t.trim();
    if (dit === "") {
      dire("Écrivez un lieu, ou touchez le micro et parlez.");
      return;
    }
    // US-208 : on cherche TOUS les lieux enregistrés qui correspondent au nom dit (« aller chez Rosie » → Rosie)
    const variantes = [dit, ...autres];
    let trouves = lieux.filter((l) => variantes.some((v) => memeNom(l.nom, v)));
    if (trouves.length === 0) {
      trouves = lieux.filter((l) => {
        const n = nomSimple(l.nom);
        return n.length >= 3 && variantes.some((v) => nomSimple(v).includes(n));
      });
    }
    if (trouves.length === 1) {
      choisir(trouves[0]);
      return;
    }
    if (trouves.length > 1) {
      setCandidats(trouves);
      dire(
        "J'ai trouvé " + trouves.length + " lieux : " + trouves.map((l) => l.nom).join(", ") +
          ". Touchez celui que vous voulez."
      );
      return;
    }
    // Aucun lieu enregistré ne correspond : on le dit, puis on cherche une adresse
    await parler("Ce n'est pas un de vos lieux.");
    router.push({
      pathname: "/destination-adresse",
      params: parle ? { q: dit, v: "1", a: autres.join("|") } : { q: dit },
    });
  }

  // ─────────── Plusieurs lieux correspondent : on les présente un par un ───────────
  if (candidats !== null && choisi === null) {
    return (
      <EcranBase
        phrase="Lequel ?"
        voix={"J'ai trouvé " + candidats.length + " lieux : " + candidats.map((l) => l.nom).join(", ") + ". Touchez celui que vous voulez. Touchez le petit haut-parleur pour entendre son nom."}
        bas={<GrosBouton direct haut={72} icone="close" texte="Aucun de ceux-là" ton="contour" onPress={() => { setCandidats(null); dire("D'accord. Dites encore le nom du lieu."); }} />}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 }}>
          {candidats.map((l) => {
            const c = couleursDuLieu(l.icone);
            return (
              <TuileLieu
                key={l.id}
                icone={symboleDuLieu(l.icone)}
                nom={l.nom}
                fond={c.fond}
                trait={c.trait}
                onEcouter={() => dire(l.nom)}
                onPress={() => choisir(l)}
              />
            );
          })}
        </View>
      </EcranBase>
    );
  }

  // ─────────── « C'est là ? » ───────────
  if (choisi !== null) {
    const c = couleursDuLieu(choisi.icone);
    const inconnue = choisi.adresse === ADRESSE_INCONNUE;
    return (
      <EcranBase
        phrase="C'est là ?"
        voix={"Vous voulez aller à " + choisi.nom + " ? Touchez le grand bouton vert pour dire oui, ou le bouton blanc pour dire non."}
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
              confirmer={"Bouton vert, oui. Si vous touchez encore, je cherche le trajet pour aller à " + choisi.nom + "."}
              onPress={() => router.push({ pathname: "/trajet", params: { id: String(choisi.id) } })}
            />
            <GrosBouton flex haut={96} icone="close" texte="Non" ton="contour" onPress={() => { setChoisi(null); dire("D'accord. Choisissez un autre lieu."); }} />
          </View>
        }
      >
        <Pressable
          onPress={() => dire(choisi.nom + ". " + (inconnue ? "" : adresseParlee(choisi.adresse)))}
          accessibilityRole="button"
          accessibilityLabel={"Écouter : " + choisi.nom}
          style={{
            flex: 1,
            minHeight: 260,
            borderRadius: 12,
            backgroundColor: c.fond,
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            padding: 20,
          }}
        >
          <GrandRond icone={symboleDuLieu(choisi.icone)} fond="rgba(255,255,255,0.78)" trait={c.trait} taille={150} />
          <Text style={{ fontSize: 38, fontWeight: "700", color: COULEURS.encre }}>{choisi.nom}</Text>
          {!inconnue && (
            <Text style={{ fontSize: 16, fontWeight: "600", color: COULEURS.gris, textAlign: "center" }}>
              {choisi.adresse}
            </Text>
          )}
          <Icone nom="volume-up" taille={30} couleur={c.trait} />
        </Pressable>
      </EcranBase>
    );
  }

  // ─────────── « Parlez » ───────────
  const voix =
    "Où voulez-vous aller ? Touchez le grand micro et dites le nom du lieu. " +
    (lieux.length > 0
      ? "Par exemple, dites : aller chez, puis le nom d'un de vos lieux. "
      : "Vous n'avez pas encore de lieu enregistré. ") +
    "Pour écrire, touchez la case blanche.";

  return (
    <EcranBase phrase="Parlez" voix={voix}>
      <BoutonMicro invite="Où voulez-vous aller ? Dites le nom du lieu." onTexte={(dit, autres) => chercherEcrit(dit, autres, true)} />

      {lieux.length === 0 && (
        <EtatPlein icone="place" titre="Aucun lieu enregistré" detail="Vous pouvez en ajouter pour y aller plus vite." />
      )}

      <Champ
        valeur={texte}
        onChange={setTexte}
        placeholder="Ou écrire un lieu, une adresse…"
        icone="edit"
        onValider={() => chercherEcrit(texte)}
      />
      {lieux.length === 0 && (
        <GrosBouton icone="add" texte="Ajouter un lieu" ton="vert" haut={64} onPress={() => router.push("/ajouter-lieu")} />
      )}
    </EcranBase>
  );
}