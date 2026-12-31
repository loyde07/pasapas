// ─────────────────────────────────────────────────────────────────────────────
// LES TEXTES DU TUTORIEL, DES AUTORISATIONS ET DES RÉGLAGES
// Tout ce que Navo dit (« voix ») ou affiche (« phrase ») dans ces écrans est ICI.
// Tu peux modifier les mots entre guillemets, sans toucher au reste.
// Conseils pour que la voix soit plus claire :
//  - des phrases courtes, avec un point à la fin ;
//  - pas de parenthèses, pas de guillemets, pas d'abréviations ;
//  - les chiffres en lettres si la voix se trompe ;
//  - un mot qui est mal prononcé : voir la liste dans src/voix/parole.ts.
// ─────────────────────────────────────────────────────────────────────────────

export type EtapeTuto = "bienvenue" | "boutons" | "destination" | "trajet" | "aide" | "essai1" | "essai2" | "fin";

// Chaque écran du tutoriel est dit en plusieurs morceaux (« segments »).
// « cible » = l'élément de l'écran qui s'allume en jaune pendant que Navo en parle.
// Cibles possibles : ecran, lieux, maison, micro (accueil) ; ligne, oeil, partir (trajet) ;
// croix, retour, suite, hautparleur (boutons).
export type Segment = { voix: string; cible?: string };

export const TUTO: Record<EtapeTuto, { phrase: string; segments: Segment[] }> = {
  bienvenue: {
    phrase: "Bienvenue",
    segments: [
      { voix: "Bonjour, et bienvenue sur Navo !" },
      {
        voix:
          "Navo est une application qui vous aide à vous déplacer en bus, en tram, en métro ou en train. Vous n'avez pas besoin de savoir lire. Je vous parle, et je vous montre des dessins.",
      },
      {
        voix:
          "Là, vous êtes dans la présentation. Je vais vous montrer, pas à pas, comment utiliser Navo. Cela dure environ deux minutes.",
      },
      { voix: "Pour commencer, touchez la grande flèche bleue, en bas à droite de l'écran." },
    ],
  },
  boutons: {
    phrase: "Les boutons",
    segments: [
      { voix: "Regardez en bas de l'écran. Il y a trois boutons. Je les dessine ici pour vous les montrer." },
      { voix: "Le premier, avec la croix : il sert à quitter la présentation.", cible: "croix" },
      { voix: "Le deuxième, avec la flèche vers la gauche : il sert à revenir à l'écran d'avant.", cible: "retour" },
      {
        voix: "Le troisième, la grande flèche bleue : il sert à aller à l'écran suivant. C'est celui que vous touchez pour continuer.",
        cible: "suite",
      },
      {
        voix:
          "Et en haut à droite, il y a le bouton avec le haut-parleur. Touchez-le si vous voulez que je m'arrête de parler, ou que je répète ce que j'ai dit.",
        cible: "hautparleur",
      },
    ],
  },
  destination: {
    phrase: "Où aller",
    segments: [
      {
        voix:
          "Voici l'écran d'accueil de Navo. C'est le premier écran que vous voyez chaque fois que vous ouvrez l'application. Il sert à choisir où vous voulez aller.",
        cible: "ecran",
      },
      {
        voix: "Ici, ces dessins sont vos lieux. Un lieu, c'est un endroit où vous allez souvent. Par exemple, la maison, ou l'hôpital.",
        cible: "lieux",
      },
      {
        voix: "Si vous voulez aller dans un de ces lieux, touchez son dessin. Par exemple, touchez la maison : je cherche alors le trajet pour rentrer chez vous.",
        cible: "maison",
      },
      {
        voix:
          "Et si vous voulez aller ailleurs, dans un endroit qui n'est pas dans vos lieux ? Alors touchez le grand bouton bleu avec le micro. Puis dites à voix haute où vous voulez aller. Par exemple : la gare, ou le supermarché.",
        cible: "micro",
      },
      { voix: "Je chercherai l'endroit, et je vous demanderai si c'est le bon." },
    ],
  },
  trajet: {
    phrase: "Le trajet",
    segments: [
      {
        voix: "Quand vous avez choisi où aller, je vous propose des trajets pour y arriver. Voici à quoi ressemble cet écran.",
        cible: "ecran",
      },
      {
        voix:
          "Cette bande, c'est un trajet. Regardez les petits dessins : d'abord vous marchez, puis vous prenez le bus, puis vous marchez encore.",
        cible: "ligne",
      },
      { voix: "Si vous touchez cette bande, je vous raconte ce trajet avec ma voix.", cible: "ligne" },
      {
        voix: "En dessous, il y a deux boutons. D'abord, le bouton avec l'œil. Touchez-le pour voir tout le trajet en détail.",
        cible: "oeil",
      },
      {
        voix:
          "Ensuite, le bouton vert avec le bonhomme qui marche. Touchez-le pour partir. Je vous guiderai alors avec ma voix, et avec une grande flèche qui montre le chemin.",
        cible: "partir",
      },
    ],
  },
  aide: {
    phrase: "De l'aide",
    segments: [
      {
        voix:
          "Troisième chose : demander de l'aide. Si vous avez un souci, touchez le bouton rouge Aide, en bas de l'écran. Vous pouvez appeler un proche, ou le cent douze.",
      },
    ],
  },
  essai1: {
    phrase: "Essayez",
    segments: [
      {
        voix:
          "Maintenant, à vous d'essayer. Je vous montre un dessin de lieu, comme sur l'écran d'accueil. Pour entendre son nom, touchez le petit haut-parleur, en haut à droite du dessin de la maison. Touchez-le une seule fois.",
      },
    ],
  },
  essai2: {
    phrase: "Essayez encore",
    segments: [
      {
        voix:
          "Deuxième essai. Pour les choses importantes, comme partir ou appeler quelqu'un, je ne veux pas que vous le fassiez par erreur. Alors il faut toucher deux fois le même bouton.",
      },
      {
        voix:
          "Voici une question : voulez-vous continuer la présentation ? La première fois que vous touchez le bouton vert, j'explique ce qu'il va faire. Vous écoutez tranquillement. Si vous êtes d'accord, vous touchez le même bouton une deuxième fois. Essayez.",
      },
    ],
  },
  fin: {
    phrase: "C'est fini",
    segments: [
      {
        voix:
          "La présentation est terminée. Si vous voulez la revoir, ou changer des réglages, touchez l'engrenage en haut de l'écran. Touchez le bouton vert pour continuer.",
      },
    ],
  },
};

export function voixTuto(e: EtapeTuto): string {
  return TUTO[e].segments.map((x) => x.voix).join(" ");
}

export const TUTO_ESSAI = {
  essai1Reponse:
    "Maison. Vous avez entendu son nom ? Le petit haut-parleur sert toujours à écouter. Bravo ! Touchez la flèche bleue pour continuer.",
  essai1Tuile:
    "Si c'était un vrai lieu, vous seriez parti vers la maison. Pour seulement écouter le nom, touchez le petit haut-parleur, en haut à droite du dessin.",
  essai2Explication: "Bouton vert, oui. Si vous le touchez encore, vous dites oui, et vous continuez.",
  essai2NonExplication: "Bouton blanc, non. Si vous le touchez encore, vous dites non.",
  essai2Oui:
    "Bravo ! Vous avez touché deux fois, et c'est fait. C'est comme ça que vous validerez vos choix dans Navo. Touchez la flèche bleue pour continuer.",
  essai2Non: "Vous avez dit non. Ce n'est pas grave, c'était un essai. Touchez maintenant le bouton vert, deux fois.",
};

export type CleAutorisation = "position" | "micro" | "notifications";

export const AUTORISATIONS: Record<
  CleAutorisation,
  {
    phrase: string;
    question: string;
    accepte: string;
    refuse: string;
    expliqueOui: string;
    expliqueNon: string;
  }
> = {
  position: {
    phrase: "Votre position",
    question:
      "Pour vous guider, j'ai besoin de connaître votre position. Elle sert à calculer votre trajet et à vous guider pendant que vous marchez ou que vous êtes dans le bus. Je ne l'utilise que si vous êtes d'accord. Vous pouvez changer d'avis à tout moment, dans les réglages. Voulez-vous m'autoriser à utiliser votre position ?",
    accepte: "Merci. J'utiliserai votre position pour vous guider. Touchez la flèche pour continuer.",
    refuse:
      "D'accord. Sans votre position, je ne peux plus calculer un trajet depuis l'endroit où vous êtes, ni vous guider pendant le trajet, ni enregistrer l'endroit où vous êtes. Pour changer d'avis, touchez l'engrenage en haut de l'écran, puis Réglages. Touchez la flèche pour continuer.",
    expliqueOui: "Bouton vert. Si vous touchez encore, vous autorisez Navo à utiliser votre position pour vous guider.",
    expliqueNon:
      "Bouton blanc. Si vous touchez encore, vous refusez. Navo n'utilisera pas votre position, et ne pourra pas vous guider.",
  },
  micro: {
    phrase: "Votre voix",
    question:
      "Pour que vous puissiez me parler, j'ai besoin du micro. Je n'écoute que quand vous touchez le bouton avec le micro. Voulez-vous m'autoriser à utiliser le micro ?",
    accepte: "Merci. Je peux vous écouter quand vous touchez le micro. Touchez la flèche pour continuer.",
    refuse:
      "D'accord. Sans le micro, vous ne pourrez plus me parler pour dire où aller. Vous pourrez toucher les dessins, ou écrire. Pour changer d'avis, touchez l'engrenage en haut, puis Réglages. Touchez la flèche pour continuer.",
    expliqueOui: "Bouton vert. Si vous touchez encore, vous autorisez Navo à utiliser le micro, pour que vous puissiez lui parler.",
    expliqueNon: "Bouton blanc. Si vous touchez encore, vous refusez. Vous ne pourrez pas parler à Navo.",
  },
  notifications: {
    phrase: "Les alertes",
    question:
      "Pour vous prévenir quand c'est bientôt à vous de descendre, même quand l'écran est éteint, j'ai besoin d'envoyer des alertes. Voulez-vous m'autoriser à envoyer des alertes ?",
    accepte: "Merci. Je vous préviendrai à temps. Touchez la flèche pour continuer.",
    refuse:
      "D'accord. Sans les alertes, je ne pourrai pas vous prévenir quand l'écran est éteint. Gardez l'écran allumé pendant le trajet. Pour changer d'avis, touchez l'engrenage en haut, puis Réglages. Touchez la flèche pour continuer.",
    expliqueOui: "Bouton vert. Si vous touchez encore, vous autorisez Navo à envoyer des alertes, même quand l'écran est éteint.",
    expliqueNon: "Bouton blanc. Si vous touchez encore, vous refusez. Navo ne pourra pas vous prévenir quand l'écran est éteint.",
  },
};

export const REGLAGES = {
  phrase: "Réglages",
  voix:
    "Ici, vous réglez Navo. D'abord la voix. Touchez moins ou plus, pour le volume et pour la vitesse. Je dis une phrase d'exemple à chaque fois. Pensez à monter le volume du téléphone, surtout dans la rue. Plus bas, vous choisissez si Navo peut utiliser votre position et votre micro. Enfin, vous pouvez revoir la présentation.",
  exempleVoix: "Dans cent mètres, tournez à gauche.",
  rappelVolume: "Montez aussi le volume du téléphone.",
  retirerPosition: "Bouton blanc. Si vous touchez encore, vous retirez votre accord. Navo n'utilisera plus votre position, et ne pourra plus vous guider.",
  donnerPosition: "Bouton vert. Si vous touchez encore, vous autorisez Navo à utiliser votre position pour vous guider.",
  autoriserMicro: "Bouton vert. Si vous touchez encore, vous autorisez Navo à utiliser le micro, pour que vous puissiez lui parler.",
  reglagesTelephone:
    "Si vous touchez encore, vous ouvrez les réglages du téléphone. Navo se met de côté pour un moment.",
  revoirPresentation: "Si vous touchez encore, vous revoyez la présentation de Navo.",
  positionRetiree: "Vous avez retiré votre accord. Je n'utilise plus votre position.",
  positionDonnee: "Merci. Je peux utiliser votre position pour vous guider.",
  positionRefusee: "Le téléphone refuse. Touchez le bouton Réglages du téléphone, pour autoriser la position.",
  microDonne: "Merci. Je peux vous écouter.",
  microRefuse: "Le téléphone refuse. Touchez le bouton Réglages du téléphone, pour autoriser le micro.",
};