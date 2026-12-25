import * as SQLite from "expo-sqlite";

export type Lieu = {
  id: number;
  nom: string;
  adresse: string;
  latitude: number;
  longitude: number;
};

let base: SQLite.SQLiteDatabase | null = null;

async function ouvrirBase() {
  if (base) return base;
  base = await SQLite.openDatabaseAsync("pasapas.db");
  await base.execAsync(`
    CREATE TABLE IF NOT EXISTS lieux (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      adresse TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL
    );
  `);
  return base;
}

export async function listerLieux(): Promise<Lieu[]> {
  const db = await ouvrirBase();
  return db.getAllAsync<Lieu>("SELECT * FROM lieux ORDER BY id");
}

export async function ajouterLieu(
  nom: string,
  adresse: string,
  latitude: number,
  longitude: number
) {
  const db = await ouvrirBase();
  await db.runAsync(
    "INSERT INTO lieux (nom, adresse, latitude, longitude) VALUES (?, ?, ?, ?)",
    [nom, adresse, latitude, longitude]
  );
}

export async function supprimerLieu(id: number) {
  const db = await ouvrirBase();
  await db.runAsync("DELETE FROM lieux WHERE id = ?", [id]);
}