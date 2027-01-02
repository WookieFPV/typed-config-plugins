import { describe, expect, it } from "bun:test";
import { lockedVersionStatus, parseLockedVersions } from "../lockedVersion";

describe("lockedVersionStatus", () => {
    const packument = { versions: { "1.1.1": {} }, "dist-tags": { latest: "1.1.1" } };
    const fail = (code: string) => () => Promise.reject(Object.assign(new Error(code), { code }));

    it("tells a removed version, a removed package and a registry problem apart", async () => {
        expect(await lockedVersionStatus("a", "1.1.1", async () => packument)).toEqual({ status: "available" });
        expect(await lockedVersionStatus("a", "1.1.0", async () => packument)).toEqual({ status: "versionRemoved", latest: "1.1.1" });
        expect(await lockedVersionStatus("a", "1.1.0", fail("E404"))).toEqual({ status: "packageRemoved" });
        expect(await lockedVersionStatus("a", "1.1.0", fail("E503"))).toEqual({ status: "unknown" });
        expect(await lockedVersionStatus("a", "1.1.0", async () => ({}))).toEqual({ status: "unknown" });
        expect(await lockedVersionStatus("a", undefined, async () => packument)).toEqual({ status: "unknown" });
    });

    it("reads locked versions from bun.lock", () => {
        const locked = parseLockedVersions('{ "packages": { "@s/a": ["@s/a@1.2.0", "", {}, "sha512-x"], "b": ["b@2.0.0", "", {}, "sha512-y"], } }');
        expect([...locked]).toEqual([
            ["@s/a", "1.2.0"],
            ["b", "2.0.0"],
        ]);
    });
});
