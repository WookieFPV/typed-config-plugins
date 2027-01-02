import { file } from "bun";
import { difference } from "es-toolkit/array";
import { getConfigPluginTypeCode } from "../codegen/codeTerminalOutput";
import { stepLogger } from "../utils/logger";
import { report } from "../utils/report";

const { step } = stepLogger("Generate Plugin Type Code");

const typedPlugins = (code: string) => [...code.matchAll(/^\s*"(.+?)":\s*(?:ConfigPluginOptions|FirstPluginOptions)<\s*\[?\s*typeof import/gm)].map((match) => match[1] as string);

/** Plugins that had types in `before`, but don't in `after`. */
export const findLostTypes = (before: string, after: string): string[] => difference(typedPlugins(before), typedPlugins(after));

export const codeGeneration = step(async () => {
    // A `.d.ts` on purpose: `skipLibCheck` then keeps `tsc` from failing whenever one of these several
    // hundred third-party packages is missing or broken. Such a package just falls back to `any`.
    const output = file("src/plugin/pluginTypes.d.ts");
    const before = await output.text();
    const result = await getConfigPluginTypeCode();
    await output.write(result);

    const lost = findLostTypes(before, result);
    if (lost.length) await report(`No usable types anymore, only the name still autocompletes: ${lost.map((name) => `\`${name}\``).join(", ")}`);
});
