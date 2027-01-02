import { isDeclaredExport } from "./findExportedPath";
import { isUsingExportPackageJson } from "./isUsingExportPackageJson";

// Drives the "Package uses `exports`..." comment in codegen - only
// appropriate when the recorded `path` reaches past what the package's `exports` map actually
// allows external tools to import. When the package declares `path` itself (e.g. its `app.plugin`
// entry), that risk doesn't apply: a plain import is the correct, honest output.
export const computePackageExportFlag = (npmPkg: string, path: string | undefined): boolean | undefined => {
    if (!path || !isUsingExportPackageJson(npmPkg)) return undefined;
    return isDeclaredExport(npmPkg, path) ? undefined : true;
};
