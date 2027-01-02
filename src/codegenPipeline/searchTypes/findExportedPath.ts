import { readPackageJson } from "./readPackageJson";

const withoutExtension = (file: string) => file.replace(/(\.d)?\.[cm]?[jt]sx?$/, "");

const targetsOf = (value: unknown): string[] => {
    if (typeof value === "string") return [value];
    return value && typeof value === "object" ? Object.values(value).flatMap(targetsOf) : [];
};

/** The `exports` of a package by subpath, or `undefined` if it doesn't restrict its imports. */
const exportsBySubpath = (npmPkg: string): Record<string, unknown> | undefined => {
    const exportsMap = readPackageJson(npmPkg)?.exports;
    if (exportsMap === undefined || exportsMap === null) return undefined;
    // `"exports": "./index.js"` and `"exports": { "import": ... }` are both short for the `.` subpath.
    const hasSubpaths = typeof exportsMap === "object" && Object.keys(exportsMap).some((key) => key.startsWith("."));
    return hasSubpaths ? (exportsMap as Record<string, unknown>) : { ".": exportsMap };
};

/** Whether the package itself declares `importPath` (e.g. `pkg/app.plugin`) as importable. */
export const isDeclaredExport = (npmPkg: string, importPath: string): boolean => Object.hasOwn(exportsBySubpath(npmPkg) ?? {}, `.${importPath.slice(npmPkg.length)}`);

/**
 * Finds the import that leads to an internal file, e.g. `expo-build-properties` for
 * `expo-build-properties/build/withBuildProperties`, which can't be imported directly.
 */
export const findExportedPath = (npmPkg: string, internalPath: string): string | undefined => {
    const file = `.${withoutExtension(internalPath).slice(npmPkg.length)}`;
    const subpath = Object.entries(exportsBySubpath(npmPkg) ?? {}).find(([key, value]) => !key.includes("*") && targetsOf(value).some((target) => withoutExtension(target) === file))?.[0];
    return subpath && `${npmPkg}${subpath.slice(1)}`;
};
