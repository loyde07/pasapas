import * as Location from "expo-location";
import { permissionPosition } from "../api/position";
import * as SQLite from "expo-sqlite";
import * as TaskManager from "expo-task-manager";

// Nom de la tâche qui tourne en arrière-plan
export const NOM_TACHE_SUIVI = "suivi-position";

export type PointSuivi = {
  id: number;
  instant: number; // millisecondes depuis 1970
  latitude: number;
  longitude: number;
  precision: number | null;
  vitesse: number | null;
};

async function ouvrirBase() {
  const db = await SQLite.openDatabaseAsync("pasapas.db");
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS points_suivi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      instant INTEGER NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      precision REAL,
      vitesse REAL
    );
  `);
  return db;
}

// Cette tâche est appelée par Android à chaque nouvelle position,
// même quand l'écran est éteint. Elle doit être définie au démarrage de l'app.
TaskManager.defineTask(NOM_TACHE_SUIVI, async ({ data, error }) => {
  if (error) return;
  const { locations } = data as { locations: Location.LocationObject[] };
  if (!locations || locations.length === 0) return;
  try {
    const db = await ouvrirBase();
    for (const l of locations) {
      await db.runAsync(
        "INSERT INTO points_suivi (instant, latitude, longitude, precision, vitesse) VALUES (?, ?, ?, ?, ?)",
        [
          l.timestamp,
          l.coords.latitude,
          l.coords.longitude,
          l.coords.accuracy ?? null,
          l.coords.speed ?? null,
        ]
      );
    }
  } catch {
    // On ignore : un point perdu n'arrête pas le suivi
  }
});

export type ResultatDemarrage = "ok" | "refus-position" | "refus-arriere-plan";

export async function demarrerSuivi(): Promise<ResultatDemarrage> {
  const premier = await permissionPosition();
  if (premier.status !== "granted") return "refus-position";

  // Android demande ici de choisir « Toujours autoriser »
  const second = await Location.requestBackgroundPermissionsAsync();
  if (second.status !== "granted") return "refus-arriere-plan";

  await Location.startLocationUpdatesAsync(NOM_TACHE_SUIVI, {
    accuracy: Location.Accuracy.High,
    timeInterval: 5000, // une position toutes les 5 secondes au maximum
    distanceInterval: 5, // ou tous les 5 mètres
    foregroundService: {
      notificationTitle: "Suivi du trajet",
      notificationBody: "L'application suit ta position pour t'aider.",
    },
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  });
  return "ok";
}

export async function arreterSuivi(): Promise<void> {
  const actif = await Location.hasStartedLocationUpdatesAsync(NOM_TACHE_SUIVI);
  if (actif) await Location.stopLocationUpdatesAsync(NOM_TACHE_SUIVI);
}

export async function suiviActif(): Promise<boolean> {
  return Location.hasStartedLocationUpdatesAsync(NOM_TACHE_SUIVI);
}

export async function compterPoints(): Promise<number> {
  const db = await ouvrirBase();
  const ligne = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM points_suivi");
  return ligne?.n ?? 0;
}

export async function derniersPoints(nombre: number): Promise<PointSuivi[]> {
  const db = await ouvrirBase();
  return db.getAllAsync<PointSuivi>(
    "SELECT * FROM points_suivi ORDER BY instant DESC LIMIT ?",
    [nombre]
  );
}

export async function premierPoint(): Promise<PointSuivi | null> {
  const db = await ouvrirBase();
  return db.getFirstAsync<PointSuivi>("SELECT * FROM points_suivi ORDER BY instant ASC LIMIT 1");
}

export async function effacerPoints(): Promise<void> {
  const db = await ouvrirBase();
  await db.runAsync("DELETE FROM points_suivi");
}