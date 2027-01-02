import { sortBy, uniq, uniqBy } from "es-toolkit/array";
import { importByLocation } from "../searchTypes/verifyPluginPath";
import { packageListFile } from "../storage/mainPackageList";
import type { RnDep } from "../utils/types";

// `name` empty means the module uses `export = ConfigPlugin<...>` (see `checkValidity`'s bare
// module retry) - the whole module type IS the plugin, so there's no property to index into.
// `importPath` is missing if the latest version has no types, then only the fallbacks are left.
const line = (pkgName: string, importPath: string | undefined, name: string, types: RnDep["types"]) => {
    const pluginAt = (path: string) => `typeof import("${path}")${name ? `["${name}"]` : ""}`;
    const plugins = [
        importPath && pluginAt(importPath),
        ...(types?.publicEntries ?? []).map((entry) => `typeof import("${entry}")`),
        importPath && types?.packageExport && pluginAt(importByLocation(importPath)),
        types?.previousPath && pluginAt(types.previousPath),
    ];
    return `"${pkgName}": FirstPluginOptions<[${uniq(plugins.filter(Boolean)).join(", ")}]>;`;
};
const linesUntyped = (pkgName: string, reason = "This package doesn't ship types for its config plugin") => [`// ${reason}:`, `"${pkgName}": ConfigPluginOptions<unknown>;`];

const REMOVED_REASON = "The latest version has no config plugin";
const TYPES_DROPPED_REASON = "The latest version has no types for its config plugin, but older ones do";
const UNPUBLISHED_REASON = "This package was removed from npm";
const PACKAGE_EXPORT_ERROR = "Package uses `exports` in `package.json`, which breaks this import";

// Raw TS diagnostic messages embed package-specific paths (module specifier, absolute file path,
// suggested `@types/...` name), so two packages failing for the *same* underlying reason never
// produce an identical error string and can't be grouped in the `Errors:` summary below. Collapse
// each known diagnostic shape back to its category so packages failing identically group together,
// the same way the hand-written `PACKAGE_EXPORT_ERROR` message already does.
const TS_ERROR_CATEGORIES: Array<[RegExp, string]> = [
    [/^Could not find a declaration file for module '.*'\. '.*' implicitly has an 'any' type\./, "Could not find a declaration file for module (implicitly has an 'any' type - no .d.ts shipped)"],
    [/^Property '.*' does not exist on type 'typeof import\(.*\)'\.$/, "Property does not exist on module's type (no matching export)"],
    [/^Cannot find module '.*' or its corresponding type declarations\.$/, "Cannot find module or its corresponding type declarations"],
];

const normalizeTsError = (error: string): string => TS_ERROR_CATEGORIES.find(([pattern]) => pattern.test(error))?.[1] ?? error;

export const getConfigPluginTypeCode = async (): Promise<string> => {
    const packages = await packageListFile.load("withPluginAndTypes");
    const packageList = uniqBy(sortBy(packages, ["npmPkg"]), (pkg) => pkg.npmPkg);

    const errors = new Map<string, string[]>();
    const lines: string[] = [];

    const addError = (pkg: string, error: string) => {
        errors.set(error, [...(errors.get(error) ?? []), pkg]);
    };

    // The comment (if any) explaining why this package's import doesn't resolve. Also records why, once per package - not once per emitted alias.
    const problemComment = (types: RnDep["types"], npmPkg: string): string | undefined => {
        if (types?.packageExport) {
            addError(npmPkg, PACKAGE_EXPORT_ERROR);
            return `// ${PACKAGE_EXPORT_ERROR}:`;
        }
        if (types?.override?.ignore || (!types?.valid && !types?.override?.path)) {
            return "// Invalid types or not exported:";
        }
        return undefined;
    };

    for (const { githubUrl, npmPkg, types, unpublished, pluginRemoved } of packageList) {
        if (!npmPkg) {
            addError(githubUrl, "no npmPkg:");
            continue;
        }
        if (unpublished) {
            lines.push(...linesUntyped(npmPkg, UNPUBLISHED_REASON));
            addError(npmPkg, UNPUBLISHED_REASON);
            continue;
        }
        const override = types?.override ?? {};
        const path = override.path ?? types?.path;

        if (types?.path && override.path === types.path) addError(npmPkg, "Redundant path override");
        if (types?.valid && override.ignore && !types.packageExport) addError(npmPkg, "Redundant ignore override");

        const isBroken = (!override.path && types?.error) || !path;
        if (pluginRemoved) addError(npmPkg, REMOVED_REASON);
        else if (isBroken) addError(npmPkg, types?.error ? normalizeTsError(types.error) : "unknown Error");

        if (isBroken && !types?.previousPath) {
            lines.push(...linesUntyped(npmPkg, pluginRemoved ? REMOVED_REASON : undefined));
            continue;
        }

        const exportName = override.name ?? types?.exportName ?? "default";
        const brokenReason = pluginRemoved ? REMOVED_REASON : TYPES_DROPPED_REASON;
        const comment = isBroken || pluginRemoved ? `// ${brokenReason}:` : problemComment(types, npmPkg);
        for (const name of [npmPkg, ...(override.alias ?? [])]) {
            if (comment) lines.push(comment);
            lines.push(line(name, isBroken ? undefined : path, exportName, types));
        }
    }

    return `
import type { ConfigPluginOptions, FirstPluginOptions } from "./types";

// This file is auto-generated by the codegenCli

export interface ThirdPartyAutomatedPlugins {

    ${lines.join("\n    ")}

    /* Errors:
${JSON.stringify([...errors.entries()], null, 2)}
    */
}
`;
};
