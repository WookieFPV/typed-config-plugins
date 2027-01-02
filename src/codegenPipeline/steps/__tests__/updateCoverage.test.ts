import { describe, expect, it } from "bun:test";
import { compareCoverage, findCoverage, readCoverage, writeCoverage } from "../9_update_coverage";

describe("coverage", () => {
    it("treats imports that don't resolve as name only", () => {
        expect(findCoverage("src/codegenPipeline/steps/__tests__/fixtures/coverage.d.ts")).toEqual({ typed: ["typed", "withoutOptions"], nameOnly: ["unresolved", "untyped"] });
    });

    it("updates the README and reads the numbers back", async () => {
        const readme = await Bun.file("README.md").text();
        const updated = writeCoverage(readme, { typed: 12, nameOnly: 3 });
        expect(updated).toContain("| **Total** | **15** |");
        expect(readCoverage(updated)).toEqual({ typed: 12, nameOnly: 3 });
        expect(writeCoverage(updated, readCoverage(readme) ?? { typed: 0, nameOnly: 0 })).toBe(readme);
    });

    it("shows what changed", () => {
        const table = compareCoverage({ typed: 10, nameOnly: 5 }, { typed: 12, nameOnly: 4 });
        expect(table).toContain("| Name and options | 10 | 12 | +2 |");
        expect(table).toContain("| Name only | 5 | 4 | -1 |");
        expect(table).toContain("| **Total** | 15 | 16 | +1 |");
        expect(compareCoverage(undefined, { typed: 1, nameOnly: 1 })).toContain("| **Total** | ? | 2 | - |");
    });
});
