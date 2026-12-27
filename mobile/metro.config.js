
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Permet de lire le fichier .wasm utilisé par expo-sqlite (version web)
config.resolver.assetExts.push("wasm");

module.exports = config;