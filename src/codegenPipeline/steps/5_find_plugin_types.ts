import { mapAsync } from "es-toolkit/array";
import { computePackageExportFlag } from "../searchTypes/computePackageExportFlag";
import { findBestConfigPluginTypePathCombined } from "../searchTypes/findPluginTypePathCombined";
import { verifyPluginPath } from "../searchTypes/verifyPluginPath";
import { packageListFile } from "../storage/mainPackageList";
import { stepLogger } from "../utils/logger";
import { normalizeErrorPaths } from "../utils/normalizeErrorPaths";
import type { RnDepPersist } from "../utils/types";
import { isInstalled } from "./5c_mark_unpublished";

const { logger, step } = stepLogger("Find Config Plugin Type Path");

// A `.d.ts` file existing on disk doesn't mean it ships the export we're about to reference
// (e.g. `typeof import("...")["default"]`). We verify that with the real TypeScript checker so
// broken packages get flagged here instead of surfacing as a `tsc` failure after codegen.
//
// A manually pinned `override.path` (added when auto-discovery gets it wrong) is what codegen
// actually emits (see `codeTerminalOutput.ts`: `override.path ?? types?.path`), so it - not the
// freshly auto-discovered `typePath` - is what must be validated here.
export const checkValidity = (dep: RnDepPersist, typePath: string, packageExport: boolean | undefined): { valid: boolean; error?: string; exportName: string } => {
    const overrideName = dep?.types?.override?.name;
    const overrideValid = dep?.types?.override?.valid;
    if (overrideValid !== undefined) return { valid: overrideValid, exportName: overrideName ?? "default" };

    const effectivePath = dep?.types?.override?.path ?? typePath;
    const exportName = overrideName ?? "default";
    const result = verifyPluginPath(effectivePath, exportName, packageExport);
    if (result.valid) return { valid: true, exportName };

    // Some packages declare their plugin via `export = ConfigPlugin<...>` instead of a `default`
    // export (e.g. `expo-gradle-jvmargs`) - `["default"]` never resolves for those, so retry
    // against the bare module type before giving up. Skipped when a human pinned an explicit
    // export name - that pin is authoritative, not something to second-guess.
    if (overrideName === undefined) {
        const bareResult = verifyPluginPath(effectivePath, null, packageExport);
        if (bareResult.valid) return { valid: true, exportName: "" };
    }

    return { valid: false, error: result.error, exportName };
};

const mapPluginTypes = async (dep: RnDepPersist): Promise<RnDepPersist> => {
    // A pinned override (`ignore`, or an explicit `valid`) is a human's standing decision about
    // this package - respect it the same way step 5b's revalidation does, instead of letting a
    // `full` re-scan silently overwrite it with a fresh (and possibly worse) auto-discovered result.
    if (dep.types?.path && (dep.types?.override?.ignore || dep.types?.override?.valid !== undefined)) return dep;

    try {
        const typePath = await findBestConfigPluginTypePathCombined(dep.npmPkg);
        const effectivePath = dep?.types?.override?.path ?? typePath;
        const packageExport = computePackageExportFlag(dep.npmPkg, effectivePath);
        const { valid, error, exportName } = checkValidity(dep, typePath, packageExport);
        return {
            ...dep,
            types: {
                ...dep.types,
                path: typePath,
                error,
                packageExport,
                valid,
                exportName,
            },
        };
    } catch (err) {
        // A thrown error (fs/resolve failures) names the file it choked on by absolute path - same
        // machine-dependent-diff problem as the checker diagnostics above.
        const msg = normalizeErrorPaths(err instanceof Error ? err.message : "unknown error message");
        return { ...dep, types: { ...dep.types, path: undefined as unknown as string, valid: false, error: msg } };
    }
};

export const findConfigPluginTypePath = step(async (type: "onlyNew" | "full" = "onlyNew"): Promise<Array<RnDepPersist>> => {
    const packagesToCheck = await packageListFile.load(type === "full" ? "withPlugin" : "withPluginWithoutTypePath");
    if (packagesToCheck.length) logger.log(`Find Config Plugin: ${packagesToCheck.length}`);

    const fulfilled = await mapAsync(packagesToCheck, mapPluginTypes, { concurrency: 20 });

    // Plain replace-by-key rather than `packageListFile.update()` - `mapPluginTypes` already
    // returns a complete `types` object, and `update()`'s deep merge silently keeps a stale field
    // (e.g. a leftover `packageExport: true`) whenever the freshly computed value is `undefined`
    // (see the same workaround in `5b_revalidate_plugin_types.ts`).
    const byKey = new Map(fulfilled.map((dep) => [dep.githubUrl, dep]));
    const allPackages = await packageListFile.load();
    const merged = allPackages.map((dep) => byKey.get(dep.githubUrl) ?? dep);
    await packageListFile.save(merged);

    return fulfilled;
});

// An update can move a plugin's types, which leaves the recorded path (or a pinned `override.path`)
// broken or blocked by the package's `exports`. Search again without that pin, and only switch if the
// result really resolves, so an entry can get better here but never worse.
export const rediscover = async (dep: RnDepPersist, search: (dep: RnDepPersist) => Promise<RnDepPersist> = mapPluginTypes): Promise<RnDepPersist> => {
    const { types } = dep;
    if (!types?.path || types.override?.ignore || types.override?.valid !== undefined) return dep;
    if (types.valid && !types.packageExport) return dep;

    const { path: _path, ...rest } = types.override ?? {};
    const override = Object.keys(rest).length ? rest : undefined;
    const found = await search({ ...dep, types: { ...types, override } });
    if (!found.types?.valid) return dep;
    // A blocked path only works for some users, so it can replace a broken one, but not another blocked one.
    if (found.types.packageExport && types.valid) return dep;

    const previousPath = (!types.valid && types.previousPath) || (types.override?.path ?? types.path);
    return previousPath === found.types.path ? found : { ...found, types: { ...found.types, previousPath } };
};

export const rediscoverPluginTypes = step(async () => {
    const packages = await packageListFile.load();
    const isCandidate = (dep: RnDepPersist) => !!dep.npmPkg && !dep.ignore && !!dep.hasConfigPlugin && isInstalled(dep.npmPkg);
    const checked = await mapAsync(packages, async (dep) => (isCandidate(dep) ? rediscover(dep) : dep), { concurrency: 20 });

    const changed = checked.filter((dep, i) => dep !== packages[i]);
    if (!changed.length) return;
    logger.log(`Found new type paths: ${changed.map((dep) => dep.npmPkg).join(", ")}`);
    await packageListFile.save(checked);
});
