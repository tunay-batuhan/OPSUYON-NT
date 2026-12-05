const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Web panelinin saf modülleri (zod şemaları, biçimlendirme, hesaplar) kopyalanmadan kullanılır: @/lib/... → ../src/lib/...
// Uygulamanın kendi kodu: ~/... → ./src/...
config.watchFolders = [path.resolve(__dirname, "../src")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = withNativewind(config);
