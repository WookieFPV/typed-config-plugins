import { expect, it } from "bun:test";
import { findLostTypes } from "../7_codegen";

it("finds plugins that are no longer typed", () => {
    const typed = (name: string) => `    "${name}": ConfigPluginOptions<typeof import("${name}/plugin")["default"]>;`;
    const before = [
        typed("kept"),
        typed("@scope/lost"),
        '    "multiple": FirstPluginOptions<[typeof import("multiple/a")["default"], typeof import("multiple/expo")]>;',
        '    "never": ConfigPluginOptions<unknown>;',
    ].join("\n");
    const after = [typed("kept"), '    "@scope/lost": ConfigPluginOptions<unknown>;', `    "new": FirstPluginOptions<\n        [typeof import("new/plugin")["default"], typeof import("new/expo")]\n    >;`].join("\n");
    expect(findLostTypes(before, after)).toEqual(["@scope/lost", "multiple"]);
});
