import { describe, expect, it } from "vitest";
import { releaseChangelog } from "../../extra/release-changelog";

const BASE = "https://github.com/o/r";
const text = `# Changelog

## [Unreleased]

### Fixed

- A fix.

## [1.0.0-mod-2026-01-01] - 2026-01-01

### Added

- Old.

[Unreleased]: ${BASE}/compare/abc...master
[1.0.0-mod-2026-01-01]: ${BASE}/releases/tag/1.0.0-mod-2026-01-01
`;

describe("releaseChangelog", () => {
    it("moves the entries to a release section and fixes the links", () => {
        const out = releaseChangelog(text, "1.0.0-mod-2026-02-02", "2026-02-02");
        expect(out).toContain("## [Unreleased]\n\n## [1.0.0-mod-2026-02-02] - 2026-02-02\n\n### Fixed\n\n- A fix.");
        expect(out).toContain(`[Unreleased]: ${BASE}/compare/1.0.0-mod-2026-02-02...master\n[1.0.0-mod-2026-02-02]: ${BASE}/releases/tag/1.0.0-mod-2026-02-02\n[1.0.0-mod-2026-01-01]:`);
    });

    it("refuses an empty Unreleased section and a repeated version", () => {
        const empty = text.replace("### Fixed\n\n- A fix.\n\n", "");
        expect(() => releaseChangelog(empty, "v", "d")).toThrow("no entries");
        expect(() => releaseChangelog(text, "1.0.0-mod-2026-01-01", "d")).toThrow("already");
    });
});
