# Dockerfile du serveur Navo
# Image de base : Node.js 22 sur Alpine (une version très légère de Linux)
FROM node:22-alpine
LABEL maintainer="Loyde Mayala-Luneko"

# Dossier de travail dans le container
WORKDIR /app

# 1. On copie la liste des outils, puis on les installe
COPY package.json package-lock.json ./
RUN npm ci

# 2. On copie le code, puis on le traduit de TypeScript en JavaScript (dossier dist)
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# 3. On enlève les outils de développement : le serveur n'en a plus besoin
RUN npm prune --omit=dev

# 4. Le dossier où le serveur range la base des sauvegardes.
# On le crée ici (en administrateur) et on le donne à l'utilisateur « node » :
# sans cela, « node » n'aurait pas le droit d'y écrire. Chez l'hébergeur, un disque persistant est monté à cet endroit.
RUN mkdir /donnees && chown node:node /donnees

# Réglages du serveur (le port d'écoute et le dossier des données)
ENV NODE_ENV=production
ENV PORT=3000
ENV DOSSIER_DONNEES=/donnees

# Le serveur ne tourne pas en administrateur (root), mais avec l'utilisateur « node »
USER node

# Le serveur écoute sur le port 3000 (documentation : ne publie pas le port)
EXPOSE 3000

# Commande lancée au démarrage du container
CMD ["node", "dist/index.js"]