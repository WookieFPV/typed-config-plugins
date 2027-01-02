import { ingestGithubInputJson } from "./githubSearch/ingestGithubInputJson";
import { downloadAndMergeLists } from "./steps/1_merge_package_lists";
import { addNpmPackageName } from "./steps/2_add_npmPkg";
import { detectConfigPlugins } from "./steps/3_has_config_plugin";
import { updatePackagesPackageJsonFile } from "./steps/4_write_package_json_file";
import { repairInstalls } from "./steps/4b_repair_installs";
import { findConfigPluginTypePath } from "./steps/5_find_plugin_types";
import { revalidatePluginTypes } from "./steps/5b_revalidate_plugin_types";
import { markUnpublishedPackages } from "./steps/5c_mark_unpublished";
import { findPublicEntries } from "./steps/5d_find_public_entries";
import { codeGeneration } from "./steps/7_codegen";
import { typecheck } from "./steps/8_Typecheck";
import { promiseStep } from "./utils/logger";

await downloadAndMergeLists();

await addNpmPackageName();

await ingestGithubInputJson();

await detectConfigPlugins("onlyNew");

await updatePackagesPackageJsonFile();

await promiseStep(Bun.$`bun i --ignore-scripts`.quiet(), "Bun install --ignore-scripts");

await repairInstalls();

const newlyCheckedTypes = await findConfigPluginTypePath("onlyNew");

await revalidatePluginTypes(new Set(newlyCheckedTypes.map((dep) => dep.githubUrl)));

await markUnpublishedPackages();

await findPublicEntries();

await codeGeneration();

await promiseStep(Bun.$`bun run lint`.quiet(), "Format code");

await typecheck();

process.exit(0);
