// Transitous donne toutes les heures en UTC (terminées par un Z).
// La Belgique est à UTC+1 en hiver et UTC+2 en été.
// L'heure d'été commence le dernier dimanche de mars à 01:00 UTC
// et se termine le dernier dimanche d'octobre à 01:00 UTC.

function dernierDimanche(annee: number, mois: number): Date {
  // dernier jour du mois, à 01:00 UTC
  const d = new Date(Date.UTC(annee, mois + 1, 0, 1, 0, 0));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d;
}

export function decalageBelgique(d: Date): number {
  const annee = d.getUTCFullYear();
  const debutEte = dernierDimanche(annee, 2); // mars
  const finEte = dernierDimanche(annee, 9); // octobre
  return d >= debutEte && d < finEte ? 2 : 1;
}

export function enHeureBelge(iso: string): { heures: number; minutes: number } {
  const d = new Date(iso);
  const decale = new Date(d.getTime() + decalageBelgique(d) * 3600 * 1000);
  return { heures: decale.getUTCHours(), minutes: decale.getUTCMinutes() };
}

function deuxChiffres(n: number): string {
  return n < 10 ? "0" + n : String(n);
}

// Pour l'écran : 08:28
export function texteHeure(iso: string): string {
  const h = enHeureBelge(iso);
  return deuxChiffres(h.heures) + ":" + deuxChiffres(h.minutes);
}

// Pour la voix : « 8 heures 28 »
export function heureParlee(iso: string): string {
  const h = enHeureBelge(iso);
  if (h.heures === 0 && h.minutes === 0) return "minuit";
  const mot = h.heures === 1 ? "heure" : "heures";
  return h.heures + " " + mot + (h.minutes > 0 ? " " + h.minutes : "");
}

// Pour l'écran : 29 min  /  1 h 05
export function texteDuree(minutes: number): string {
  if (minutes < 60) return minutes + " min";
  const h = Math.floor(minutes / 60);
  return h + " h " + deuxChiffres(minutes % 60);
}

// Pour la voix : « 29 minutes »  /  « 1 heure 5 »
export function dureeParlee(minutes: number): string {
  if (minutes < 60) return minutes + (minutes > 1 ? " minutes" : " minute");
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h + (h > 1 ? " heures" : " heure") + (m > 0 ? " " + m : "");
}