import * as Speech from "expo-speech";
import { speakFr } from "../voix/parole";
import { optionsVoix } from "../reglages";

// Le module de reconnaissance vocale n'existe que dans notre application Android
// (pas dans Expo Go sur iPhone). On le charge avec précaution pour ne pas planter.
let module_: any = null;
try {
  module_ = require("expo-speech-recognition").ExpoSpeechRecognitionModule;
} catch {
  module_ = null;
}

// Vrai si on peut écouter la voix sur ce téléphone.
export const voixDisponible: boolean = module_ !== null;

// Demande l'autorisation du micro (utilisé par le guide de démarrage).
export async function demanderMicro(): Promise<boolean> {
  if (module_ === null) return false;
  try {
    const p = await module_.requestPermissionsAsync();
    return !!p.granted;
  } catch {
    return false;
  }
}

// État actuel de l'autorisation du micro : "oui", "non" ou "?" (pas encore demandé).
export async function etatMicro(): Promise<"oui" | "non" | "?"> {
  if (module_ === null) return "non";
  try {
    const p = await module_.getPermissionsAsync();
    if (p.granted) return "oui";
    return p.canAskAgain === false ? "non" : "?";
  } catch {
    return "?";
  }
}

// L'application parle, et on attend la fin de la phrase.
export function parler(texte: string): Promise<void> {
  return new Promise((resolve) => {
    Speech.stop();
    const secours = setTimeout(resolve, 12000);
    const fini = () => {
      clearTimeout(secours);
      resolve();
    };
    speakFr(texte, {
      ...optionsVoix(),
      onDone: fini,
      onStopped: fini,
      onError: fini,
    });
  });
}

// Langue d'écoute : le français de Belgique d'abord (accent, noms de lieux belges).
// Si le téléphone ne sait pas l'écouter, on se rabat sur le français de France, et on s'en souvient.
const LANGUE_BELGE = "fr-BE";
const LANGUE_REPLI = "fr-FR";
let langueEcoute = LANGUE_BELGE;

function optionsEcoute(lang: string) {
  return {
    lang,
    interimResults: true,
    // Plusieurs façons de comprendre : utile quand il y a du bruit
    maxAlternatives: 3,
    continuous: false,
    // Modèle prévu pour des recherches courtes (noms de lieux), plutôt que pour des phrases libres
    androidIntentOptions: { EXTRA_LANGUAGE_MODEL: "web_search" },
  };
}

// Une seule écoute à la fois : si on touche un autre micro, le dernier touché gagne.
let numeroSession = 0;
let annulerPrecedente: (() => void) | null = null;

export function nouvelleSession(): number {
  numeroSession += 1;
  return numeroSession;
}

export function sessionEstCourante(n: number): boolean {
  return n === numeroSession;
}

export type ResultatEcoute = {
  texte: string | null; // ce que la personne a dit (null = rien compris)
  autres: string[]; // les autres façons dont le téléphone a pu comprendre (au cas où la première est fausse)
  erreur: "permission" | "indisponible" | "rien" | "autre" | "annule" | null;
};

// Écoute une seule phrase courte.
export async function ecouterUneFois(): Promise<ResultatEcoute> {
  if (module_ === null) return { texte: null, autres: [], erreur: "indisponible" };

  try {
    const permission = await module_.requestPermissionsAsync();
    if (!permission.granted) return { texte: null, autres: [], erreur: "permission" };
  } catch {
    return { texte: null, autres: [], erreur: "autre" };
  }

  // Une autre écoute est en cours : on l'arrête, et on laisse un instant au téléphone
  if (annulerPrecedente) {
    annulerPrecedente();
    await new Promise<void>((r) => setTimeout(r, 350));
  }

  return new Promise((resolve) => {
    const debut = Date.now();
    let dernier = "";
    let autres: string[] = [];
    let termine = false;
    const abonnements: { remove: () => void }[] = [];

    const arreterMinuteur = setTimeout(() => {
      try {
        module_.stop();
      } catch {}
    }, 10000);

    function resultat(): ResultatEcoute {
      return dernier !== ""
        ? { texte: dernier, autres, erreur: null }
        : { texte: null, autres: [], erreur: "rien" };
    }

    function annuler() {
      try {
        module_.abort();
      } catch {}
      finir({ texte: null, autres: [], erreur: "annule" });
    }

    function finir(r: ResultatEcoute) {
      if (termine) return;
      termine = true;
      if (annulerPrecedente === annuler) annulerPrecedente = null;
      clearTimeout(arreterMinuteur);
      abonnements.forEach((a) => a.remove());
      resolve(r);
    }

    abonnements.push(
      module_.addListener("result", (e: any) => {
        const t: string | undefined = e?.results?.[0]?.transcript;
        if (t) {
          dernier = t;
          autres = (e.results as any[])
            .slice(1)
            .map((x) => x?.transcript)
            .filter((x) => typeof x === "string" && x !== "" && x !== t);
        }
        if (e?.isFinal) finir(resultat());
      })
    );
    abonnements.push(
      module_.addListener("error", (e: any) => {
        // Le téléphone ne connaît pas le français de Belgique : on recommence avec celui de France.
        if (
          (e?.error === "language-not-supported" || e?.error === "language-unavailable") &&
          langueEcoute !== LANGUE_REPLI
        ) {
          langueEcoute = LANGUE_REPLI;
          try {
            module_.start(optionsEcoute(langueEcoute));
            return;
          } catch {}
        }
        if (dernier !== "") finir(resultat());
        else finir({ texte: null, autres: [], erreur: e?.error === "no-speech" ? "rien" : "autre" });
      })
    );
    abonnements.push(
      module_.addListener("end", () => {
        // Un « fin » qui arrive tout de suite vient de l'écoute précédente : on l'ignore
        if (Date.now() - debut < 500) return;
        finir(resultat());
      })
    );

    annulerPrecedente = annuler;
    try {
      module_.start(optionsEcoute(langueEcoute));
    } catch {
      finir({ texte: null, autres: [], erreur: "autre" });
    }
  });
}

// Arrête l'écoute tout de suite (si la personne touche encore le bouton).
export function arreterEcoute() {
  try {
    module_?.stop();
  } catch {}
}