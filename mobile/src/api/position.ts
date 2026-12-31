import * as Location from "expo-location";
import { consentPosition } from "../reglages";
import { Position } from "./adresses";

// Seule porte d'entrée pour demander la position : sans l'accord de la personne
// (donné dans le guide ou dans Réglages), l'application n'utilise JAMAIS la position.
export async function permissionPosition(): Promise<{ status: string }> {
  if (consentPosition() !== "oui") return { status: "denied" };
  return Location.requestForegroundPermissionsAsync();
}

export async function positionDuTelephone(): Promise<Position | undefined> {
  try {
    const permission = await permissionPosition();
    if (permission.status !== "granted") return undefined;
    const p = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { latitude: p.coords.latitude, longitude: p.coords.longitude };
  } catch {
    return undefined;
  }
}