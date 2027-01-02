import { downgradeLines, GENERATED_FILE, parseTscErrors } from "../heal/generatedTypes";
import { report } from "../heal/report";
import { stepLogger } from "../utils/logger";

const { logger, step } = stepLogger("Typecheck");

const MAX_ATTEMPTS = 3;
// A few broken packages are normal. Many at once means the install or the codegen itself is broken,
// and dropping that many types would be worse than a failed run.
const MAX_DOWNGRADES = 15;
const PLUGIN_TESTS = "src/plugin/__tests__/";

const runTsc = async () => {
    const res = await Bun.$`tsc`.nothrow().quiet();
    if (res.exitCode === 0) return [];
    const errors = parseTscErrors(res.text());
    if (!errors.length) throw new Error(`tsc failed without a readable error: ${res.text()}${res.stderr}`);
    return errors;
};

// Packages that still don't typecheck are emitted as `unknown` for this run. That isn't saved to
// `rn-packages.json`, so the next run tries their real types again.
export const typecheck = step(async () => {
    let downgraded = 0;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const errors = await runTsc();
        if (!errors.length) return;
        logger.warn(`tsc errors:\n${errors.map(({ raw }) => raw).join("\n")}`);

        const unfixable = errors.filter(({ file }) => file !== GENERATED_FILE && !file.startsWith(PLUGIN_TESTS));
        if (unfixable.length) throw new Error("Typecheck failed outside of the generated types - see tsc output above.");

        const generated = errors.filter(({ file }) => file === GENERATED_FILE);
        if (!generated.length) {
            // The hand-written tests pin the types of a few plugins. When a plugin changes those, the
            // PR is still worth opening: its own CI stays red until someone adjusts the test.
            for (const { raw } of errors) await report(`**Needs a manual fix**, a test no longer matches a plugin's types: \`${raw.replaceAll("`", "'")}\``);
            return;
        }

        const { source, plugins } = downgradeLines(
            await Bun.file(GENERATED_FILE).text(),
            generated.map(({ line }) => line),
            "The types of this package are currently broken",
        );
        downgraded += plugins.length;
        if (!plugins.length || downgraded > MAX_DOWNGRADES) throw new Error(`Typecheck failed after codegen (${generated.length} errors) - see tsc output above.`);

        await Bun.write(GENERATED_FILE, source);
        for (const plugin of plugins) await report(`\`${plugin}\`: types don't compile, using \`unknown\` until the next update`);
    }
    throw new Error("Typecheck still fails after dropping the broken types - see tsc output above.");
});
