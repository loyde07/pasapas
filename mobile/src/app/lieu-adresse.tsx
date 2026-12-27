import * as Location from "expo-location";
import { router, Stack, useLocalSearchParams } from "expo-router";
import * as Speech from "expo-speech";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { chercherAdresses, Position, Resultat, texteDistance } from "../api/adresses";
import { IMAGES_LIEUX, ImageLieu } from "../constantes/images";
import BoutonMicro from "../composants/BoutonMicro";
import { parler as parlerEtAttendre } from "../voix/ecoute";
import EcranDoublon from "../composants/EcranDoublon";
import { ajouterLieu, Lieu, NouveauLieu, supprimerLieu, trouverDoublon } from "../db/lieux";

function dire(texte: string) {
  Speech.stop();
  Speech.speak(texte, { language: "fr-FR" });
}

async function positionDuTelephone(): Promise<Position | undefined> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return undefined;
    const p = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: p.coords.latitude, longitude: p.coords.longitude };
  } catch {
    return undefined;
  }
}

export default function LieuAdresse() {
  const { parler } = useLocalSearchParams<{ parler?: string }>();
  const modeVoix = parler === "1";
  const [aConfirmer, setAConfirmer] = useState(false);
  const [lancerAdresse, setLancerAdresse] = useState(0);
  const [nom, setNom] = useState("");
  const [adresse, setAdresse] = useState("");
  const [image, setImage] = useState<ImageLieu | null>(null);
  const [resultats, setResultats] = useState<Resultat[] | null>(null);
  const [choisi, setChoisi] = useState<Resultat | null>(null);
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [attente, setAttente] = useState<{ nouveau: NouveauLieu; ancien: Lieu } | null>(null);

  // Mode « avec ma voix » : on commence par l'image ou le nom, puis l'adresse
  useEffect(() => {
    if (modeVoix) dire("Choisis une image, ou dis le nom du lieu.");
    return () => {
      Speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function chercher(voix?: string, autres: string[] = []) {
    const recherche = voix ?? adresse;
    if (recherche.trim() === "") {
      setMessage("Écris une adresse");
      return;
    }
    setEnCours(true);
    setMessage("");
    setChoisi(null);
    setResultats(null);
    try {
      const position = await positionDuTelephone();
      let liste = await chercherAdresses(recherche, position);
      // Rien trouvé avec la première façon de comprendre : on essaie les autres
      if (voix !== undefined && liste.length === 0) {
        for (const autre of autres) {
          liste = await chercherAdresses(autre, position);
          if (liste.length > 0) break;
        }
      }
      // Adresse dite à voix haute : on propose la première, à confirmer
      if (voix !== undefined && liste.length > 0) {
        setResultats(liste);
        setChoisi(liste[0]);
        setAConfirmer(true);
        dire("J'ai trouvé " + liste.length + (liste.length > 1 ? " adresses" : " adresse") + ". La première est : " + liste[0].libelle + ". Touche celle qui convient, puis oui.");
        setEnCours(false);
        return;
      }
      setResultats(liste);
      if (liste.length === 0) {
        setMessage("Adresse introuvable. Essaie avec la rue et la ville.");
        dire("Aucun lieu trouvé.");
      } else if (liste.length === 1) {
        dire("J'ai trouvé un lieu. Touche pour l'écouter.");
      } else {
        dire(`J'ai trouvé ${liste.length} lieux. Touche pour les écouter.`);
      }
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
    setEnCours(false);
  }

  function surAdresseDite(dit: string, autres: string[]) {
    setAdresse(dit);
    chercher(dit, autres);
  }

  async function surNomDit(dit: string) {
    setNom(dit);
    if (modeVoix && choisi === null) {
      // Le nom est donné : on passe à l'adresse
      await parlerEtAttendre("Le nom est : " + dit + ".");
      setLancerAdresse((n) => n + 1);
    } else {
      dire("Le nom est : " + dit);
    }
  }

  async function surImageChoisie(i: ImageLieu) {
    setImage(i);
    if (modeVoix && choisi === null) {
      await parlerEtAttendre(i.nom + ".");
      setLancerAdresse((n) => n + 1);
    } else {
      dire(i.nom);
    }
  }

  function choisirResultat(r: Resultat) {
    setChoisi(r);
    dire(r.libelle);
  }

  async function sauver(n: NouveauLieu, aSupprimer: Lieu | null) {
    if (aSupprimer) await supprimerLieu(aSupprimer.id);
    await ajouterLieu(n.nom, n.adresse, n.latitude, n.longitude, n.icone);
    dire("Lieu enregistré : " + n.nom);
    router.navigate("/lieux");
  }

  async function enregistrer() {
    if (choisi === null) return;
    const nomFinal = nom.trim() !== "" ? nom.trim() : image?.nom ?? "";
    if (nomFinal === "") {
      setMessage("Écris un nom ou choisis une image");
      dire("Écris un nom ou choisis une image.");
      return;
    }
    try {
      const nouveau: NouveauLieu = {
        nom: nomFinal,
        adresse: choisi.libelle,
        latitude: choisi.latitude,
        longitude: choisi.longitude,
        icone: image?.id ?? null,
      };
      const ancien = await trouverDoublon(nomFinal);
      if (ancien) {
        setAttente({ nouveau, ancien });
      } else {
        await sauver(nouveau, null);
      }
    } catch (e) {
      setMessage("Problème : " + String(e));
    }
  }

  const champ = {
    borderWidth: 2,
    borderRadius: 16,
    padding: 16,
    fontSize: 24,
  } as const;

  if (aConfirmer && choisi !== null) {
    return (
      <View style={{ flex: 1, backgroundColor: "#E3F2FD" }}>
        <Stack.Screen options={{ title: "C'est bien cette adresse ?" }} />

        <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 24, fontWeight: "bold", textAlign: "center" }}>
            J'ai trouvé {resultats?.length ?? 1} {(resultats?.length ?? 1) > 1 ? "adresses" : "adresse"}.
            Touche celle qui convient.
          </Text>

          {resultats?.map((r, index) => (
            <Pressable
              key={index}
              onPress={() => {
                setChoisi(r);
                dire(r.libelle + (r.distanceKm !== null ? ", " + texteDistance(r.distanceKm) : ""));
              }}
              accessibilityRole="button"
              accessibilityLabel={r.libelle}
              style={{
                padding: 18,
                borderRadius: 20,
                borderWidth: 5,
                borderColor: choisi === r ? "#2E7D32" : "#BBDEFB",
                backgroundColor: choisi === r ? "#E8F5E9" : "#FFFFFF",
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 22, fontWeight: "bold" }}>
                {choisi === r ? "✔ " : ""}📍 🔊 {r.libelle}
              </Text>
              {r.distanceKm !== null && (
                <Text style={{ fontSize: 20 }}>{texteDistance(r.distanceKm)}</Text>
              )}
            </Pressable>
          ))}
        </ScrollView>

        <View style={{ flexDirection: "row", gap: 12, padding: 16, borderTopWidth: 1, borderColor: "#BBDEFB" }}>
          <Pressable
            onPress={() => {
              setAConfirmer(false);
              setChoisi(null);
              if (modeVoix) setTimeout(() => setLancerAdresse((n) => n + 1), 500);
              else dire("D'accord. Dis l'adresse encore une fois.");
            }}
            accessibilityRole="button"
            accessibilityLabel="Non, redire l'adresse"
            style={{ flex: 1, backgroundColor: "#757575", paddingVertical: 22, borderRadius: 24, alignItems: "center" }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "bold" }}>✖ Non</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setAConfirmer(false);
              if (nom.trim() !== "" || image !== null) dire("Parfait. Touche enregistrer.");
              else dire("Bien. Choisis une image, ou dis le nom du lieu.");
            }}
            accessibilityRole="button"
            accessibilityLabel="Oui, c'est celle-ci"
            style={{ flex: 2, backgroundColor: "#2E7D32", paddingVertical: 22, borderRadius: 24, alignItems: "center" }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "bold" }}>✔ Oui, celle-ci</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (attente) {
    return (
      <EcranDoublon
        ancien={attente.ancien}
        onRemplacer={() => sauver(attente.nouveau, attente.ancien)}
        onGarderLesDeux={() => sauver(attente.nouveau, null)}
        onAnnuler={() => {
          setAttente(null);
          dire("D'accord, je n'enregistre rien.");
        }}
      />
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 24, gap: 16 }}
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: "#FFFFFF" }}
    >
      <Stack.Screen options={{ title: modeVoix ? "Ajouter un lieu" : "Écrire l'adresse" }} />

      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Nom du lieu</Text>
      <TextInput
        value={nom}
        onChangeText={setNom}
        placeholder="Maison"
        style={champ}
      />
      <BoutonMicro petit="Dire le nom" invite="Dis le nom du lieu." onTexte={surNomDit} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {IMAGES_LIEUX.map((i) => (
          <Pressable
            key={i.id}
            onPress={() => surImageChoisie(i)}
            accessibilityRole="button"
            accessibilityLabel={i.nom}
            style={{
              padding: 10,
              borderRadius: 16,
              borderWidth: 3,
              borderColor: image?.id === i.id ? "#E91E63" : "#EEEEEE",
              backgroundColor: image?.id === i.id ? "#FCE4EC" : "#FAFAFA",
            }}
          >
            <Text style={{ fontSize: 36 }}>{i.emoji}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Adresse</Text>
      <BoutonMicro
        petit="Dire l'adresse"
        invite="Dis l'adresse. Par exemple : rue de la gare, Verviers."
        onTexte={surAdresseDite}
        lancer={lancerAdresse}
      />
      <TextInput
        value={adresse}
        onChangeText={setAdresse}
        placeholder="Rue, numéro, ville"
        style={champ}
      />

      <Pressable
        onPress={() => chercher()}
        disabled={enCours}
        accessibilityRole="button"
        accessibilityLabel="Chercher"
        style={{
          backgroundColor: enCours ? "#BDBDBD" : "#E91E63",
          paddingVertical: 20,
          borderRadius: 24,
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "bold" }}>
          {enCours ? "Un instant..." : "🔍 Chercher"}
        </Text>
      </Pressable>

      {message !== "" && (
        <Text style={{ fontSize: 22, color: "#B00020" }}>{message}</Text>
      )}

      {resultats?.map((r, index) => (
        <Pressable
          key={index}
          onPress={() => choisirResultat(r)}
          accessibilityRole="button"
          accessibilityLabel={r.libelle}
          style={{
            padding: 20,
            borderRadius: 20,
            borderWidth: 4,
            borderColor: choisi === r ? "#E91E63" : "#EEEEEE",
            backgroundColor: choisi === r ? "#FCE4EC" : "#FAFAFA",
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "bold" }}>
            🔊 {r.libelle}
          </Text>
        </Pressable>
      ))}

      {choisi !== null && (
        <Pressable
          onPress={enregistrer}
          accessibilityRole="button"
          accessibilityLabel="Enregistrer"
          style={{
            backgroundColor: "#2E7D32",
            paddingVertical: 24,
            borderRadius: 24,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 28, fontWeight: "bold" }}>
            ✔ Enregistrer
          </Text>
        </Pressable>
      )}
    </ScrollView>
  );
}