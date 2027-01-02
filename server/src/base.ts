// La base de données du serveur : uniquement pour les sauvegardes facultatives.
// Le serveur n'y range JAMAIS le secret de la personne, seulement son empreinte (voir secret.ts).
//
// Trois tables :
//  - sauvegardes          : une ligne par personne (identifiant, empreinte du secret, dates)
//  - lieux_sauvegardes    : ses lieux (plusieurs lignes par sauvegarde)
//  - contacts_sauvegardes : ses contacts de confiance (plusieurs lignes par sauvegarde)

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export type Base = DatabaseSync;

// « chemin » est le fichier de la base (sur le disque de l'hébergeur).
// Pour les tests, on donne ":memory:" : la base vit en mémoire et disparaît à la fin.
export function ouvrirBase(chemin: string): Base {
  if (chemin !== ":memory:") {
    // On crée le dossier s'il n'existe pas encore
    mkdirSync(dirname(chemin), { recursive: true });
  }
  const base = new DatabaseSync(chemin);

  // Quand on efface une sauvegarde, ses lieux et ses contacts partent avec elle (voir ON DELETE CASCADE)
  base.exec("PRAGMA foreign_keys = ON;");

  base.exec(`
    CREATE TABLE IF NOT EXISTS sauvegardes (
      id TEXT PRIMARY KEY NOT NULL,
      empreinte TEXT NOT NULL,
      cree_le TEXT NOT NULL,
      modifie_le TEXT NOT NULL,
      dernier_acces TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lieux_sauvegardes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sauvegarde_id TEXT NOT NULL REFERENCES sauvegardes(id) ON DELETE CASCADE,
      nom TEXT NOT NULL,
      adresse TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      icone TEXT
    );

    CREATE TABLE IF NOT EXISTS contacts_sauvegardes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sauvegarde_id TEXT NOT NULL REFERENCES sauvegardes(id) ON DELETE CASCADE,
      nom TEXT NOT NULL,
      telephone TEXT NOT NULL,
      icone TEXT NOT NULL DEFAULT 'coeur'
    );

    CREATE INDEX IF NOT EXISTS lieux_par_sauvegarde ON lieux_sauvegardes(sauvegarde_id);
    CREATE INDEX IF NOT EXISTS contacts_par_sauvegarde ON contacts_sauvegardes(sauvegarde_id);
  `);

  return base;
}