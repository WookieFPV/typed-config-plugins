import { appendFile } from "node:fs/promises";

/**
 * Records something that was worked around instead of failing the run. Ends up in the PR
 * description and the job summary, so a healed problem is still visible to a human.
 * Wrap package names in backticks: a bare `@scope` would notify that GitHub user.
 */
export const report = async (markdown: string): Promise<void> => {
    for (const path of [process.env.HEAL_REPORT_PATH, process.env.GITHUB_STEP_SUMMARY]) {
        if (path) await appendFile(path, `- ${markdown}\n`);
    }
};
