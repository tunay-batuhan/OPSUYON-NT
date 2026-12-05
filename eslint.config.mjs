import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-e2e/**",
    ".next-dev-yerel/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Ayrı paketler: eşdeğerlik testleri ve Expo uygulaması kendi ayarlarını kullanır.
    "tests-e2e/**",
    "uygulama/**",
  ]),
]);

export default eslintConfig;
