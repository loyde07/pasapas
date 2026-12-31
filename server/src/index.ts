// Point de départ du serveur : lit les réglages et écoute les demandes.
//
// Réglages (variables d'environnement, voir .env.example) :
//   PORT           port d'écoute (3000 par défaut)
//   CONTACT        adresse e-mail écrite dans le User-Agent, demandée par Nominatim
//   TRUST_PROXY    "1" si le serveur est derrière un hébergeur ou un proxy https
//   LIMITE_MINUTE  nombre de demandes par minute et par appareil (120 par défaut)

import { creerApp } from "./app.js";
import { creerAmont } from "./amont.js";

const port = Number(process.env.PORT ?? 3000);
const limite = Number(process.env.LIMITE_MINUTE ?? 120);

const app = creerApp({
  amont: creerAmont({ contact: process.env.CONTACT }),
  limiteParMinute: Number.isFinite(limite) && limite > 0 ? limite : 120,
  faireConfianceProxy: process.env.TRUST_PROXY === "1" ? 1 : undefined,
});

const serveur = app.listen(port, "0.0.0.0", () => {
  console.log("Serveur Navo prêt sur le port " + port);
});

// Arrêt propre (Docker envoie SIGTERM)
function arreter() {
  console.log("Arrêt du serveur…");
  serveur.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on("SIGTERM", arreter);
process.on("SIGINT", arreter);