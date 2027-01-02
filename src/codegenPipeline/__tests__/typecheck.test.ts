import { describe, expect, it } from "bun:test";
import { findOwnErrors } from "../typecheck";

describe("findOwnErrors", () => {
    it("ignores errors inside of plugins", () => {
        expect(findOwnErrors("node_modules/a/plugin/src/index.ts(25,43): error TS2345: Argument of type 'x'.\n  Type 'undefined' is not assignable.\n")).toEqual([]);
    });

    it("keeps our own errors and config errors", () => {
        const own = "src/plugin/plugin.ts(1,2): error TS2307: Cannot find module.";
        const config = "error TS5023: Unknown compiler option 'foo'.";
        expect(findOwnErrors(`node_modules/a/index.ts(1,1): error TS1: x\n${own}\n${config}\n`)).toEqual([own, config]);
    });
});
