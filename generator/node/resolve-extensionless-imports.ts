/**
 * Lets Node's native TypeScript support run this repo's code, whose relative imports
 * leave off the `.ts` extension (as the bundler and Vitest allow).
 * Use with `node --import ./generator/node/resolve-extensionless-imports.ts <script>`.
 */
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const isRelative = specifier.startsWith("./") || specifier.startsWith("../");
      const isNotFound = (error as { code?: string }).code === "ERR_MODULE_NOT_FOUND";
      if (isRelative && isNotFound) return nextResolve(`${specifier}.ts`, context);
      throw error;
    }
  },
});
