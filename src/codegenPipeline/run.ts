import { ingestGithubInputJson } from "./githubSearch/ingestGithubInputJson";
import { downloadAndMergeLists } from "./steps/1_merge_package_lists";
import { addNpmPackageName } from "./steps/2_add_npmPkg";
import { detectConfigPlugins } from "./steps/3_has_config_plugin";
import { updatePackagesPackageJsonFile } from "./steps/4_write_package_json_file";
import { rememberVersions, updatePlugins } from "./steps/4b_update_plugins";
import { findConfigPluginTypePath, rediscoverPluginTypes } from "./steps/5_find_plugin_types";
import { revalidatePluginTypes } from "./steps/5b_revalidate_plugin_types";
import { markUnpublishedPackages } from "./steps/5c_mark_unpublished";
import { findPublicEntries } from "./steps/5d_find_public_entries";
import { markRemovedPlugins } from "./steps/5e_mark_removed_plugins";
import { codeGeneration } from "./steps/7_codegen";
import { typecheck } from "./steps/8_Typecheck";
import { findTypedPlugins, updateCoverage } from "./steps/9_update_coverage";
import { promiseStep } from "./utils/logger";

await downloadAndMergeLists();

await addNpmPackageName();

await ingestGithubInputJson();

await detectConfigPlugins("onlyNew");

// The workflow starts without any plugins, but finding out which ones lose their types needs the old
// versions. Without them the list is only incomplete, so a failure here doesn't matter.
await promiseStep(Bun.$`bun install --frozen-lockfile --ignore-scripts`.quiet().nothrow(), "Install current versions");
const typedBefore = findTypedPlugins();

const restoreVersions = await rememberVersions();

await updatePackagesPackageJsonFile();

await updatePlugins(restoreVersions);

const newlyCheckedTypes = await findConfigPluginTypePath("onlyNew");

await revalidatePluginTypes(new Set(newlyCheckedTypes.map((dep) => dep.githubUrl)));

await rediscoverPluginTypes();

await markUnpublishedPackages();

await findPublicEntries();

await markRemovedPlugins();

await codeGeneration();

await promiseStep(Bun.$`bun run lint`.quiet(), "Format code");

await typecheck();

await updateCoverage(typedBefore);

process.exit(0);
