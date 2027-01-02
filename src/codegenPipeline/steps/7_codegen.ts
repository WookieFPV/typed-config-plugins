import { file } from "bun";
import { getConfigPluginTypeCode } from "../codegen/codeTerminalOutput";
import { stepLogger } from "../utils/logger";

const { step } = stepLogger("Generate Plugin Type Code");

export const codeGeneration = step(async () => {
    const result = await getConfigPluginTypeCode();
    // A `.d.ts` on purpose: `skipLibCheck` then keeps `tsc` from failing whenever one of these several
    // hundred third-party packages is missing or broken. Such a package just falls back to `any`.
    await file("src/plugin/pluginTypes.d.ts").write(result);
});
