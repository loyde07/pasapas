// Les trois routes de la sauvegarde facultative :
//   PUT    /v1/sauvegardes/:identifiant   envoyer (créer ou remplacer) la sauvegarde
//   GET    /v1/sauvegardes/:identifiant   restaurer (sur un nouveau téléphone)
//   DELETE /v1/sauvegardes/:identifiant   effacer (droit à l'effacement, RGPD)
//
// Le secret voyage dans l'en-tête « x-secret », JAMAIS dans l'adresse : le journal écrit l'adresse,
// donc le secret n'y apparaît pas. (Le journal n'écrit d'ailleurs aucun en-tête.)

import express, { Router, type NextFunction, type Request, type Response } from "express";
import type { Base } from "./base.js";
import { calculerEmpreinte, lireIdentifiant, lireSecret, secretCorrespond } from "./secret.js";
import { lireDonnees } from "./donnees-sauvegarde.js";
import { ErreurDemande } from "./validation.js";

// Taille maximale d'une demande (50 lieux + 3 contacts tiennent largement dedans)
const TAILLE_MAX = "50kb";
// Protège le disque : au-delà, on refuse de créer de nouvelles sauvegardes
const MAX_SAUVEGARDES = 5000;

function erreur(statut: number, message: string): ErreurDemande {
  const e = new ErreurDemande(message);
  e.statut = statut;
  return e;
}

// Lit le corps JSON. Une demande trop grosse ou mal écrite donne un message clair, pas une erreur 500.
function lireCorps(req: Request, res: Response, suite: NextFunction) {
  express.json({ limit: TAILLE_MAX })(req, res, (e?: unknown) => {
    if (!e) return suite();
    const type = (e as { type?: string }).type;
    suite(type === "entity.too.large" ? erreur(413, "La demande est trop grande.") : erreur(400, "La demande n'est pas du JSON valide."));
  });
}

type LigneSauvegarde = { empreinte: string };

export function creerRoutesSauvegarde(base: Base): Router {
  const routes = Router();

  const maintenant = () => new Date().toISOString();

  function trouver(identifiant: string): LigneSauvegarde | undefined {
    return base.prepare("SELECT empreinte FROM sauvegardes WHERE id = ?").get(identifiant) as LigneSauvegarde | undefined;
  }

  // Le même message si l'identifiant n'existe pas ou si le secret est faux :
  // on ne révèle pas quelles sauvegardes existent.
  function verifier(identifiant: string, secret: string): void {
    const ligne = trouver(identifiant);
    if (!ligne || !secretCorrespond(secret, ligne.empreinte)) {
      throw erreur(401, "Identifiant ou secret incorrect.");
    }
  }

  function lireIdentifiants(req: Request) {
    return { identifiant: lireIdentifiant(req.params.identifiant), secret: lireSecret(req.get("x-secret")) };
  }

  // Tout ou rien : si une étape échoue, rien n'est changé.
  function enTransaction(travail: () => void) {
    base.exec("BEGIN");
    try {
      travail();
      base.exec("COMMIT");
    } catch (e) {
      base.exec("ROLLBACK");
      throw e;
    }
  }

  routes.put("/v1/sauvegardes/:identifiant", lireCorps, (req, res) => {
    const { identifiant, secret } = lireIdentifiants(req);
    const donnees = lireDonnees(req.body);
    const existe = trouver(identifiant);

    if (existe) {
      verifier(identifiant, secret);
    } else {
      const total = base.prepare("SELECT COUNT(*) AS n FROM sauvegardes").get() as { n: number };
      if (total.n >= MAX_SAUVEGARDES) throw erreur(503, "Le service de sauvegarde est complet. Réessayez plus tard.");
    }

    enTransaction(() => {
      const t = maintenant();
      if (existe) {
        base.prepare("UPDATE sauvegardes SET modifie_le = ?, dernier_acces = ? WHERE id = ?").run(t, t, identifiant);
        base.prepare("DELETE FROM lieux_sauvegardes WHERE sauvegarde_id = ?").run(identifiant);
        base.prepare("DELETE FROM contacts_sauvegardes WHERE sauvegarde_id = ?").run(identifiant);
      } else {
        base
          .prepare("INSERT INTO sauvegardes (id, empreinte, cree_le, modifie_le, dernier_acces) VALUES (?, ?, ?, ?, ?)")
          .run(identifiant, calculerEmpreinte(secret), t, t, t);
      }
      const lieu = base.prepare(
        "INSERT INTO lieux_sauvegardes (sauvegarde_id, nom, adresse, latitude, longitude, icone) VALUES (?, ?, ?, ?, ?, ?)"
      );
      for (const l of donnees.lieux) lieu.run(identifiant, l.nom, l.adresse, l.latitude, l.longitude, l.icone);
      const contact = base.prepare(
        "INSERT INTO contacts_sauvegardes (sauvegarde_id, nom, telephone, icone) VALUES (?, ?, ?, ?)"
      );
      for (const c of donnees.contacts) contact.run(identifiant, c.nom, c.telephone, c.icone);
    });

    res.status(existe ? 200 : 201).json({ ok: true });
  });

  routes.get("/v1/sauvegardes/:identifiant", (req, res) => {
    const { identifiant, secret } = lireIdentifiants(req);
    verifier(identifiant, secret);
    base.prepare("UPDATE sauvegardes SET dernier_acces = ? WHERE id = ?").run(maintenant(), identifiant);
    const lieux = base
      .prepare("SELECT nom, adresse, latitude, longitude, icone FROM lieux_sauvegardes WHERE sauvegarde_id = ? ORDER BY id")
      .all(identifiant);
    const contacts = base
      .prepare("SELECT nom, telephone, icone FROM contacts_sauvegardes WHERE sauvegarde_id = ? ORDER BY id")
      .all(identifiant);
    res.json({ lieux, contacts });
  });

  routes.delete("/v1/sauvegardes/:identifiant", (req, res) => {
    const { identifiant, secret } = lireIdentifiants(req);
    verifier(identifiant, secret);
    // Les lieux et les contacts partent avec (ON DELETE CASCADE, voir base.ts)
    base.prepare("DELETE FROM sauvegardes WHERE id = ?").run(identifiant);
    res.status(204).end();
  });

  return routes;
}