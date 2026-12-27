import * as SQLite from "expo-sqlite";
import { memeNom } from "../api/noms";

export type Lieu = {
  id: number;
  nom: string;
  adresse: string;
  latitude: number;
  longitude: number;
  icone: string | null;
};

let base: SQLite.SQLiteDatabase | null = null;

async function ouvrirBase() {
  if (base) return base;
  const db = await SQLite.openDatabaseAsync("pasapas.db");
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS lieux (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      adresse TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      icone TEXT
    );
  `);
  const colonnes = await db.getAllAsync<{ name: string }>(
    "PRAGMA table_info(lieux)"
  );
  if (!colonnes.some((c) => c.name === "icone")) {
    await db.execAsync("ALTER TABLE lieux ADD COLUMN icone TEXT");
  }
  base = db;
  return db;
}

export async function listerLieux(): Promise<Lieu[]> {
  const db = await ouvrirBase();
  return db.getAllAsync<Lieu>("SELECT * FROM lieux ORDER BY id");
}

export async function ajouterLieu(
  nom: string,
  adresse: string,
  latitude: number,
  longitude: number,
  icone: string | null = null
) {
  const db = await ouvrirBase();
  await db.runAsync(
    "INSERT INTO lieux (nom, adresse, latitude, longitude, icone) VALUES (?, ?, ?, ?, ?)",
    [nom, adresse, latitude, longitude, icone]
  );
}

export async function supprimerLieu(id: number) {
  const db = await ouvrirBase();
  await db.runAsync("DELETE FROM lieux WHERE id = ?", [id]);
}

export async function trouverLieu(id: number): Promise<Lieu | null> {
  const db = await ouvrirBase();
  return db.getFirstAsync<Lieu>("SELECT * FROM lieux WHERE id = ?", [id]);
}



export async function modifierLieu(
  id: number,
  nom: string,
  adresse: string,
  latitude: number,
  longitude: number,
  icone: string | null
) {
  const db = await ouvrirBase();
  await db.runAsync(
    "UPDATE lieux SET nom = ?, adresse = ?, latitude = ?, longitude = ?, icone = ? WHERE id = ?",
    [nom, adresse, latitude, longitude, icone, id]
  );
}



// Les infos d'un lieu avant qu'il soit enregistré (il n'a pas encore d'id).
export type NouveauLieu = {
  nom: string;
  adresse: string;
  latitude: number;
  longitude: number;
  icone: string | null;
};

// Cherche un lieu déjà enregistré avec le même nom.
// `sauf` = le lieu qu'on est en train de modifier (il ne compte pas comme doublon).
export async function trouverDoublon(nom: string, sauf: number | null = null): Promise<Lieu | null> {
  const tous = await listerLieux();
  return tous.find((l) => l.id !== sauf && memeNom(l.nom, nom)) ?? null;
}