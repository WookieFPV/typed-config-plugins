import { describe, expect, it } from "bun:test";
import { apiUrl } from "../gitHub";

describe("apiUrl", () => {
    it("builds the contents URL", () => {
        expect(apiUrl("https://github.com/foo/bar.js", "package.json", undefined)).toBe("https://api.github.com/repos/foo/bar.js/contents/package.json");
        expect(apiUrl("https://github.com/foo/bar", "package.json", "packages/a/")).toBe("https://api.github.com/repos/foo/bar/contents/packages/a/package.json");
    });

    it.each(["https://evil.example/a/b", "https://evil.example/github.com/a", "https://github.com.evil.example/a/b", "https://github.com@evil.example/a/b", "http://github.com/a/b", "https://github.com/a"])(
        "never sends the token to %s",
        (url) => {
            expect(() => apiUrl(url, "package.json", undefined)).toThrow("Not a GitHub repository URL");
        },
    );
});
