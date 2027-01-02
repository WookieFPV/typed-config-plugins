// Runs `tsc`, but ignores errors inside of plugins. Some ship their `.ts` sources, which
// `skipLibCheck` doesn't cover, and we can't fix those.

/** The errors in our own code. Lines look like `src/file.ts(1,2): error TS1234: ...`. */
export const findOwnErrors = (output: string): string[] => output.split("\n").filter((line) => /(^|: )error TS\d+: /.test(line) && !line.startsWith("node_modules/"));

export const runTypecheck = async (): Promise<{ ok: boolean; output: string }> => {
    const result = await Bun.$`tsc --pretty false`.nothrow().quiet();
    const output = `${result.text()}${result.stderr.toString()}`;
    const onlyPluginErrors = output.startsWith("node_modules/") && !findOwnErrors(output).length;
    return { ok: result.exitCode === 0 || onlyPluginErrors, output };
};

if (import.meta.main) {
    const { ok, output } = await runTypecheck();
    if (output) console.log(output);
    if (!ok) process.exit(1);
    if (output) console.log("Only plugins have type errors, ignoring them.");
}
