/**
 * Lets Node's native TypeScript support run this repo's code, whose relative imports
 * leave off the `.ts` extension and import a folder's `index.ts` by the folder (as the bundler and Vitest allow).
 * Use with `node --import ./generator/node/resolve-extensionless-imports.ts <script>`.
 */
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const isRelative =
        specifier === "." || specifier === ".." || specifier.startsWith("./") || specifier.startsWith("../");
      const code = (error as { code?: string }).code;
      if (isRelative && code === "ERR_MODULE_NOT_FOUND") return nextResolve(`${specifier}.ts`, context);
      if (isRelative && code === "ERR_UNSUPPORTED_DIR_IMPORT") return nextResolve(`${specifier}/index.ts`, context);
      throw error;
    }
  },
});
