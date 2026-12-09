// Lance les tests du module avec les dépendances d’Alfred :
//   cd <Alfred> && pnpm exec vitest run --config <espace>/modules/reunions/.tests/vitest.config.mjs
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

// Les paquets viennent d’Alfred (dossier courant) : le module n’a pas de node_modules.
const alfred = process.cwd();
const require = createRequire(`${alfred}/package.json`);
const { default: react } = await import(pathToFileURL(require.resolve("@vitejs/plugin-react")).href);
const ici = fileURLToPath(new URL(".", import.meta.url));
const dep = (name) => `${alfred}/node_modules/${name}`;
export default {
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@alfred/kit", replacement: `${alfred}/src/kit/index.tsx` },
      { find: "@alfred/sdk", replacement: `${alfred}/src/sdk/index.ts` },
      ...["react-dom", "react", "lucide-react", "socle-ui", "@testing-library/react", "@testing-library/user-event", "@testing-library/jest-dom"].map(
        (name) => ({ find: new RegExp(`^${name}(/.*)?$`), replacement: `${dep(name)}$1` }),
      ),
    ],
  },
  server: { fs: { allow: [alfred, `${ici}..`] } },
  test: {
    root: alfred,
    dir: ici,
    include: [`${ici}*.test.tsx`],
    environment: "jsdom",
    setupFiles: [`${alfred}/tests/setup.ts`],
    css: false,
    // jsdom fournit `localStorage` aux tests ; celui, expérimental, de Node ne sert pas.
    execArgv: ["--no-experimental-webstorage"],
  },
};
