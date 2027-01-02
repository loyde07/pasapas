// Écran « Sauvegarde » : garder une copie des lieux et des proches sur le serveur Navo,
// et les retrouver sur un nouveau téléphone (US-708).
//
// Cet écran ne fait que mener la conversation avec la personne. Le travail est dans :
// - sauvegarde/identite.ts : fabriquer et ranger l'identifiant et le secret (coffre du téléphone)
// - sauvegarde/serveur.ts  : envoyer, retrouver, effacer (parle au serveur)
// - sauvegarde/donnees.ts  : lire et remplacer les lieux et les proches du téléphone
// - sauvegarde/qr.ts, AfficheQr.tsx, ScanQr.tsx : le QR code (l'afficher, le lire)
//
// Principes :
// - La sauvegarde est FACULTATIVE. Rien n'est envoyé avant que la personne ait dit oui (écran « accord »).
// - Chaque action importante se fait en deux touchers (comme dans Réglages) : le premier explique.
// - Les réglages (voix, position, tutoriel) ne sont pas sauvegardés : ils restent propres à chaque téléphone.
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { dire, EcranBase, GrosBouton, Icone } from "../composants/Ui";
import { useGuideVocal } from "../reglages";
import { AfficheQr } from "../sauvegarde/AfficheQr";
import { compterDonneesLocales, lireDonneesLocales, remplacerDonneesLocales } from "../sauvegarde/donnees";
import {
  enregistrerIdentite,
  identiteValide,
  lireIdentite,
  obtenirOuCreerIdentite,
  oublierIdentite,
  type Identite,
} from "../sauvegarde/identite";
import { identiteDepuisQr, texteDuQr } from "../sauvegarde/qr";
import { ScanQr } from "../sauvegarde/ScanQr";
import { effacerSauvegarde, envoyerSauvegarde, ErreurSauvegarde, recupererSauvegarde } from "../sauvegarde/serveur";
import { COULEURS } from "../theme";

// Les « pages » de cet écran. Une seule est visible à la fois.
type Page = "accueil" | "accord" | "code" | "lire" | "retrouver" | "attente";

// Pour chaque page : la consigne courte affichée, et ce que la voix dit.
const TEXTES: Record<Page, { phrase: string; voix: string }> = {
  accueil: {
    phrase: "Sauvegarde",
    voix:
      "Ici, vous gardez une copie de vos lieux et de vos proches. Si vous changez de téléphone, vous pourrez les retrouver. C'est facultatif. Vous pouvez tout effacer quand vous voulez.",
  },
  accord: {
    phrase: "Votre accord",
    voix:
      "Voulez-vous que Navo garde une copie de vos lieux et de vos proches ? Si vous changez de téléphone, vous les retrouverez. Vous pouvez tout effacer quand vous voulez.",
  },
  code: {
    phrase: "Votre code",
    voix:
      "Voici votre code. Sur un nouveau téléphone, touchez Retrouver mes données, puis montrez ce code à la caméra. Attention : ce code ouvre votre sauvegarde. Ne le montrez à personne d'autre.",
  },
  lire: {
    phrase: "Lire le code",
    voix: "Montrez à la caméra le code de votre ancien téléphone.",
  },
  retrouver: {
    phrase: "Retrouver",
    voix:
      "Le code est bon. Retrouver vos données remplace les lieux et les proches de ce téléphone. Voulez-vous continuer ?",
  },
  attente: {
    phrase: "Un instant",
    voix: "Un instant, s'il vous plaît. Cela peut prendre une minute.",
  },
};

const nombreLieux = (n: number) => n + (n > 1 ? " lieux" : " lieu");
const nombreProches = (n: number) => n + (n > 1 ? " proches" : " proche");

function messageErreur(e: unknown): string {
  return e instanceof ErreurSauvegarde ? e.message : "Un problème est survenu. Réessayez.";
}

export default function Sauvegarde() {
  const guideVocal = useGuideVocal();
  const [page, setPage] = useState<Page>("accueil");
  const [identite, setIdentite] = useState<Identite | null>(null);
  const [compte, setCompte] = useState({ lieux: 0, contacts: 0 });
  const [message, setMessage] = useState("");
  // Le code lu par la caméra, en attente du « oui » de la personne
  const [aRetrouver, setARetrouver] = useState<Identite | null>(null);

  // Lit ce qu'il y a sur le téléphone : une identité existe-t-elle ? combien de lieux et de proches ?
  async function rafraichir() {
    try {
      setIdentite(await lireIdentite());
      setCompte(await compterDonneesLocales());
    } catch {
      setIdentite(null);
    }
  }

  useEffect(() => {
    rafraichir();
  }, []);

  // À chaque changement de page, la voix dit la consigne (si la voix automatique est active).
  useEffect(() => {
    if (guideVocal) dire(TEXTES[page].voix);
  }, [page]);

  // Revient à l'accueil avec un message, affiché ET dit à voix haute.
  async function terminer(texte: string) {
    setMessage(texte);
    dire(texte);
    setPage("accueil");
    await rafraichir();
  }

  // Envoie la sauvegarde
  async function sauvegarder(id: Identite) {
    setPage("attente");
    try {
      const d = await lireDonneesLocales();
      await envoyerSauvegarde(id, d);
      await terminer("Sauvegarde faite : " + nombreLieux(d.lieux.length) + " et " + nombreProches(d.contacts.length) + ".");
    } catch (e) {
      await terminer(messageErreur(e));
    }
  }

  // Premier bouton. Sans identité, on demande d'abord l'accord.
  async function toucherSauvegarder() {
    setMessage("");
    if (identite === null) {
      setPage("accord");
      return;
    }
    await sauvegarder(identite);
  }

  // La personne dit oui : seulement maintenant on fabrique l'identifiant et le secret.
  async function accepter() {
    setPage("attente");
    try {
      const id = await obtenirOuCreerIdentite();
      setIdentite(id);
      await sauvegarder(id);
    } catch (e) {
      await terminer(messageErreur(e));
    }
  }

  // Efface la sauvegarde (sur le serveur), puis l'identité du téléphone.
  async function effacer() {
    if (identite === null) return;
    setPage("attente");
    try {
      await effacerSauvegarde(identite);
      await oublierIdentite();
      await terminer("Votre sauvegarde est effacée.");
    } catch (e) {
      if (e instanceof ErreurSauvegarde && e.code === "refuse") {
        // Le serveur ne connaît plus cette sauvegarde : on oublie aussi le code ici.
        await oublierIdentite();
        await terminer("Il n'y avait plus de sauvegarde. Le code est effacé de ce téléphone.");
      } else {
        await terminer(messageErreur(e));
      }
    }
  }

  // La caméra a lu un code : est-ce un code Navo valide ?
  function codeLu(texte: string) {
    const id = identiteDepuisQr(texte);
    if (id === null || !identiteValide(id.identifiant, id.secret)) {
      const refus = "Ce code n'est pas un code Navo. Essayez encore.";
      setMessage(refus);
      dire(refus);
      return;
    }
    setMessage("");
    setARetrouver(id);
    setPage("retrouver");
  }

  // La personne a dit oui : on retrouve la sauvegarde.
  // Ordre sûr : 1) demander au serveur (vérifie le code), 2) remplacer les données, 3) ranger le code.
  async function retrouver() {
    if (aRetrouver === null) return;
    setPage("attente");
    try {
      const d = await recupererSauvegarde(aRetrouver);
      await remplacerDonneesLocales(d);
      await enregistrerIdentite(aRetrouver);
      await terminer("Données retrouvées : " + nombreLieux(d.lieux.length) + " et " + nombreProches(d.contacts.length) + ".");
    } catch (e) {
      await terminer(messageErreur(e));
    }
    setARetrouver(null);
  }

  const t = TEXTES[page];

  return (
    <EcranBase phrase={t.phrase} voix={t.voix} muet>
      {page === "accueil" && (
        <>
          <Ligne
            ok={identite !== null}
            oui="La sauvegarde est activée"
            non="Vous n'avez pas encore de sauvegarde"
          />
          <Text style={{ fontSize: 18, color: COULEURS.encre }}>
            Sur ce téléphone : {nombreLieux(compte.lieux)} et {nombreProches(compte.contacts)}.
          </Text>
          {message !== "" && <Text style={{ fontSize: 20, fontWeight: "700", color: COULEURS.encre }}>{message}</Text>}

          <GrosBouton
            haut={72}
            icone="cloud-upload"
            texte="Sauvegarder maintenant"
            ton="vert"
            confirmer="Bouton vert. Si vous touchez encore, Navo garde une copie de vos lieux et de vos proches."
            onPress={toucherSauvegarder}
          />
          {identite !== null && (
            <GrosBouton
              haut={72}
              icone="qr-code"
              texte="Montrer mon code"
              ton="accent"
              confirmer="Si vous touchez encore, votre code s'affiche. Ne le montrez à personne d'autre."
              onPress={() => {
                setMessage("");
                setPage("code");
              }}
            />
          )}
          <GrosBouton
            haut={72}
            icone="qr-code-scanner"
            texte="Retrouver mes données"
            ton="contour"
            confirmer="Si vous touchez encore, la caméra s'ouvre pour lire le code de votre ancien téléphone."
            onPress={() => {
              setMessage("");
              setPage("lire");
            }}
          />
          {identite !== null && (
            <GrosBouton
              haut={72}
              icone="delete"
              texte="Effacer ma sauvegarde"
              ton="rouge"
              confirmer="Bouton rouge. Si vous touchez encore, votre sauvegarde est effacée. Vos lieux et vos proches restent sur ce téléphone."
              onPress={() => {
                setMessage("");
                effacer();
              }}
            />
          )}
        </>
      )}

      {page === "accord" && (
        <>
          <Texte>Voulez-vous que Navo garde une copie de vos lieux et de vos proches ?</Texte>
          <Texte>Si vous changez de téléphone, vous les retrouverez.</Texte>
          <Texte>Vous pouvez tout effacer quand vous voulez.</Texte>
          <GrosBouton
            haut={72}
            icone="check"
            texte="J'accepte"
            ton="vert"
            confirmer="Bouton vert. Si vous touchez encore, vous acceptez, et Navo garde une copie de vos lieux et de vos proches."
            onPress={accepter}
          />
          <GrosBouton haut={72} icone="close" texte="Non, merci" ton="contour" onPress={() => setPage("accueil")} />
        </>
      )}

      {page === "code" && identite !== null && (
        <>
          <AfficheQr texte={texteDuQr(identite)} />
          <View style={{ flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: COULEURS.accentPale, borderRadius: 10, padding: 12 }}>
            <Icone nom="lock" taille={28} couleur={COULEURS.accent} />
            <Text style={{ flex: 1, fontSize: 18, color: COULEURS.encre }}>
              Ce code ouvre votre sauvegarde. Ne le montrez à personne d'autre. Ne le photographiez pas.
            </Text>
          </View>
          <GrosBouton haut={72} icone="close" texte="Fermer" ton="contour" onPress={() => setPage("accueil")} />
        </>
      )}

      {page === "lire" && (
        <>
          {message !== "" && <Text style={{ fontSize: 20, fontWeight: "700", color: COULEURS.rouge }}>{message}</Text>}
          <ScanQr onLu={codeLu} onAnnuler={() => setPage("accueil")} />
        </>
      )}

      {page === "retrouver" && (
        <>
          <Texte>Retrouver vos données remplace ce qu'il y a sur ce téléphone.</Texte>
          <Texte>Maintenant : {nombreLieux(compte.lieux)} et {nombreProches(compte.contacts)}.</Texte>
          <GrosBouton
            haut={72}
            icone="cloud-download"
            texte="Oui, retrouver"
            ton="vert"
            confirmer="Bouton vert. Si vous touchez encore, vos lieux et vos proches de ce téléphone sont remplacés par ceux de la sauvegarde."
            onPress={retrouver}
          />
          <GrosBouton
            haut={72}
            icone="close"
            texte="Non, annuler"
            ton="contour"
            onPress={() => {
              setARetrouver(null);
              setPage("accueil");
            }}
          />
        </>
      )}

      {page === "attente" && (
        <View style={{ alignItems: "center", gap: 14, paddingVertical: 30 }}>
          <ActivityIndicator size="large" color={COULEURS.accent} />
          <Text style={{ fontSize: 20, color: COULEURS.encre }}>Un instant…</Text>
        </View>
      )}
    </EcranBase>
  );
}

function Texte(props: { children: React.ReactNode }) {
  return <Text style={{ fontSize: 20, color: COULEURS.encre }}>{props.children}</Text>;
}

function Ligne(props: { ok: boolean; oui: string; non: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Icone nom={props.ok ? "check-circle" : "cancel"} taille={32} couleur={props.ok ? COULEURS.vert : COULEURS.rouge} />
      <Text style={{ flex: 1, fontSize: 18, color: COULEURS.encre }}>{props.ok ? props.oui : props.non}</Text>
    </View>
  );
}