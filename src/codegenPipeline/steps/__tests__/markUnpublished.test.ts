import { describe, expect, it } from "bun:test";
import { type NpmPackageStatus, npmPackageStatus } from "../../npmRegistry/npmPackageStatus";
import type { RnDepPersist } from "../../utils/types";
import { markUnpublished } from "../5c_mark_unpublished";

const dep: RnDepPersist = {
    githubUrl: "https://github.com/example/example",
    npmPkg: "example",
    hasConfigPlugin: true,
    types: { path: "example/plugin/build/index", valid: true },
};

const check = (input: RnDepPersist, installed: boolean, status: NpmPackageStatus) => markUnpublished(input, { installed: () => installed, status: async () => status });

describe("markUnpublished", () => {
    it("flags a package that is gone from npm and keeps its recorded types", async () => {
        expect(await check(dep, false, "unpublished")).toEqual({ ...dep, unpublished: true });
    });

    it("leaves a package alone when only its install failed", async () => {
        expect(await check(dep, false, "published")).toBe(dep);
    });

    it("changes nothing when the registry gives no clear answer", async () => {
        const flagged = { ...dep, unpublished: true };
        expect(await check(dep, false, "unknown")).toBe(dep);
        expect(await check(flagged, false, "unknown")).toBe(flagged);
    });

    it("clears the flag once the package is back", async () => {
        const result = await check({ ...dep, unpublished: true }, false, "published");
        expect(result.unpublished).toBeUndefined();
        expect(result.types).toEqual(dep.types);
    });

    it("doesn't ask the registry about installed packages", async () => {
        const status = async (): Promise<NpmPackageStatus> => {
            throw new Error("should not be called");
        };
        expect(await markUnpublished(dep, { installed: () => true, status })).toBe(dep);
    });
});

describe("npmPackageStatus", () => {
    it("only treats a 404 as unpublished", async () => {
        const fail = (code: string) => () => Promise.reject(Object.assign(new Error(code), { code }));
        expect(await npmPackageStatus("example", async () => ({}))).toBe("published");
        expect(await npmPackageStatus("example", fail("E404"))).toBe("unpublished");
        expect(await npmPackageStatus("example", fail("E503"))).toBe("unknown");
        expect(await npmPackageStatus("example", fail("ETIMEDOUT"))).toBe("unknown");
    });
});
