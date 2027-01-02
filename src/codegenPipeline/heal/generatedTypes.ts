// Text-level repairs for the generated `src/plugin/pluginTypes.ts`: every plugin sits on its own
// line, so one broken third-party package can be downgraded to `unknown` without touching the rest.

export const GENERATED_FILE = "src/plugin/pluginTypes.ts";

export type TscError = { file: string; line: number; raw: string };

const TSC_ERROR = /^(.+?)\((\d+),\d+\): error TS\d+: /;

export const parseTscErrors = (output: string): TscError[] =>
    output.split("\n").flatMap((raw) => {
        const match = TSC_ERROR.exec(raw);
        return match?.[1] ? [{ file: match[1].replaceAll("\\", "/"), line: Number(match[2]), raw: raw.trim() }] : [];
    });

const PLUGIN_LINE = /^(\s*)("[^"]+"): ConfigPluginOptions</;
const SUPPRESSION = /^\s*\/\/ @ts-expect-error/;
const IMPORTED_PACKAGE = /typeof import\("((?:@[^/"]+\/)?[^/"]+)/;

/** Replaces the plugins on the given (1-based) lines with `unknown`. Lines that aren't a plugin are skipped. */
export const downgradeLines = (source: string, lineNumbers: number[], reason: string): { source: string; plugins: string[] } => {
    const lines = source.split("\n");
    const plugins: string[] = [];

    // An unused `@ts-expect-error` is reported on the comment, the plugin it belongs to is one below.
    const targets = new Set(lineNumbers.map((line) => (SUPPRESSION.test(lines[line - 1] ?? "") ? line : line - 1)));

    // Bottom-up, so that replacing a line doesn't shift the ones still to come.
    for (const index of [...targets].sort((a, b) => b - a)) {
        const [, indent, name] = PLUGIN_LINE.exec(lines[index] ?? "") ?? [];
        if (indent === undefined || !name) continue;
        const start = SUPPRESSION.test(lines[index - 1] ?? "") ? index - 1 : index;
        lines.splice(start, index - start + 1, `${indent}// ${reason}:`, `${indent}${name}: ConfigPluginOptions<unknown>;`);
        plugins.unshift(JSON.parse(name));
    }
    return { source: lines.join("\n"), plugins };
};

/** The npm packages the generated file imports types from, with the (1-based) lines importing them. */
export const importedPackages = (source: string): Map<string, number[]> => {
    const result = new Map<string, number[]>();
    for (const [index, line] of source.split("\n").entries()) {
        const npmPkg = IMPORTED_PACKAGE.exec(line)?.[1];
        if (npmPkg) result.set(npmPkg, [...(result.get(npmPkg) ?? []), index + 1]);
    }
    return result;
};
