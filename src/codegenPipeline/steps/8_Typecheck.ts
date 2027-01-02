import { stepLogger } from "../utils/logger";
import { report } from "../utils/report";

const { logger, step } = stepLogger("Typecheck");

const PLUGIN_TEST_ERROR = /^src\/plugin\/__tests__\/.+: error TS\d+: /;

export const typecheck = step(async () => {
    const res = await Bun.$`tsc`.nothrow().quiet();
    if (res.exitCode === 0) return;
    logger.warn(`tsc errors:\n${res.text()}`);

    // The hand-written tests pin the types of a few plugins. When a plugin changes those, the PR is
    // still worth opening: its own CI stays red until someone adjusts the test.
    const errors = res
        .text()
        .split("\n")
        .filter((line) => line.includes(": error TS"));
    if (!errors.length || !errors.every((line) => PLUGIN_TEST_ERROR.test(line))) throw new Error("Typecheck failed - see tsc output above.");
    for (const error of errors) await report(`**Needs a manual fix**, a test no longer matches a plugin's types: \`${error.replaceAll("`", "'")}\``);
});
