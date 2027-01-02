import { type ExportCheckResult, verifyExportType } from "./verifyExportType";

/**
 * The import of a file by its location, which skips the package's `exports`. Our types are published at
 * `node_modules/typed-config-plugins/dist`, so `../../` is the `node_modules` folder (`rootDirs` in
 * `tsconfig.json` and `external` in `tsup.config.ts` make that work in this repo).
 *
 * Only works if the plugin is installed next to us, which isn't the case with pnpm's default layout.
 */
export const importByLocation = (importPath: string) => `../../${importPath}`;

/** Like `verifyExportType`, but checks the file itself if the package's `exports` blocks the import. */
export const verifyPluginPath = (importPath: string, exportName: string | null, packageExport: boolean | undefined): ExportCheckResult => {
    const result = verifyExportType(importPath, exportName);
    if (result.valid || !result.moduleNotFound || !packageExport) return result;
    return verifyExportType(importByLocation(importPath), exportName);
};
