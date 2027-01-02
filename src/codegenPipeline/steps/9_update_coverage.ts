import { appendFile } from "node:fs/promises";
import { difference, partition } from "es-toolkit/array";
import ts from "typescript";
import { loadCompilerOptions } from "../searchTypes/verifyExportType";
import { packageListFile } from "../storage/mainPackageList";
import { stepLogger } from "../utils/logger";
import { report } from "../utils/report";

const { logger, step } = stepLogger("Update Coverage");

export type Coverage = { typed: number; nameOnly: number };

const README = "README.md";
const PLUGIN_TYPES = "src/plugin/pluginTypes.d.ts";
const ROWS = { typed: "Autocomplete for the plugin name _and_ its options", nameOnly: "Autocomplete for the plugin name only[^1]" };
const BLOCK = /(<!-- coverage:start[^>]*-->\n)[\s\S]*?(<!-- coverage:end -->)/;

/**
 * Uses the type checker instead of looking at the generated code: an import that can't be resolved
 * looks typed there, but ends up as `any` and accepts every option.
 */
export const findCoverage = (fileName: string): { typed: string[]; nameOnly: string[] } => {
    const program = ts.createProgram([fileName], loadCompilerOptions());
    const checker = program.getTypeChecker();
    const members =
        program
            .getSourceFile(fileName)
            ?.statements.filter(ts.isInterfaceDeclaration)
            .flatMap((declaration) => [...declaration.members]) ?? [];
    const nameOf = ({ name }: ts.TypeElement) => (name && (ts.isStringLiteral(name) || ts.isIdentifier(name)) ? name.text : "unknown");
    const [nameOnly, typed] = partition(members, (member) => (checker.getTypeAtLocation(member).flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) !== 0);
    return { typed: typed.map(nameOf), nameOnly: nameOnly.map(nameOf) };
};

/** The plugins that have types with the versions installed right now. Missing ones count as untyped. */
export const findTypedPlugins = (): string[] => findCoverage(PLUGIN_TYPES).typed;

export const writeCoverage = (readme: string, { typed, nameOnly }: Coverage): string => {
    const table = ["| What you get | Plugins |", "| --- | ---: |", `| ${ROWS.typed} | ${typed} |`, `| ${ROWS.nameOnly} | ${nameOnly} |`, `| **Total** | **${typed + nameOnly}** |`];
    return readme.replace(BLOCK, (_, start, end) => `${start}\n${table.join("\n")}\n\n${end}`);
};

export const readCoverage = (readme: string): Coverage | undefined => {
    const block = readme.match(BLOCK)?.[0] ?? "";
    const count = (label: string) =>
        Number(
            block
                .split("\n")
                .find((line) => line.startsWith(`| ${label} |`))
                ?.match(/(\d+) \|$/)?.[1] ?? Number.NaN,
        );
    const coverage = { typed: count(ROWS.typed), nameOnly: count(ROWS.nameOnly) };
    return Number.isNaN(coverage.typed + coverage.nameOnly) ? undefined : coverage;
};

/** The table for the PR description. */
export const compareCoverage = (before: Coverage | undefined, now: Coverage): string => {
    const row = (label: string, count: (coverage: Coverage) => number) => {
        const change = before ? count(now) - count(before) : 0;
        return `| ${label} | ${before ? count(before) : "?"} | ${count(now)} | ${change > 0 ? `+${change}` : change || "-"} |`;
    };
    return [
        "| Plugins | Before | Now | Change |",
        "| --- | ---: | ---: | ---: |",
        row("Name and options", ({ typed }) => typed),
        row("Name only", ({ nameOnly }) => nameOnly),
        row("**Total**", ({ typed, nameOnly }) => typed + nameOnly),
        "",
    ].join("\n");
};

export const updateCoverage = step(async (typedBefore: string[]) => {
    const readme = await Bun.file(README).text();
    // Packages that dropped their plugin are only listed for older versions, so they say nothing about our coverage.
    const removed = (await packageListFile.load()).filter((dep) => dep.pluginRemoved).map((dep) => dep.npmPkg);
    const coverage = findCoverage(PLUGIN_TYPES);
    const typed = difference(coverage.typed, removed);
    const nameOnly = difference(coverage.nameOnly, removed);
    const now = { typed: typed.length, nameOnly: nameOnly.length };
    await Bun.write(README, writeCoverage(readme, now));

    const comparison = compareCoverage(readCoverage(readme), now);
    logger.log(`\n${comparison}`);
    for (const path of [process.env.UPDATE_COVERAGE_PATH, process.env.GITHUB_STEP_SUMMARY]) {
        if (path) await appendFile(path, `${comparison}\n`);
    }

    const lost = difference(typedBefore, [...typed, ...removed]);
    if (lost.length) await report(`No usable types in the latest version, only the name still autocompletes: ${lost.map((name) => `\`${name}\``).join(", ")}`);
});
