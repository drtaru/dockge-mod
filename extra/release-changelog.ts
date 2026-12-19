// Moves the Unreleased entries of CHANGELOG.md to a release section.
// Run it before the publish workflow, in the commit that gets published:
//   npx tsx extra/release-changelog.ts [version]
// The version defaults to `<package.json version>-mod-<UTC date>`, with `-2`, `-3`
// for more releases on one day. This is the name the publish workflow computes.
import fs from "node:fs";

const UNRELEASED = "## [Unreleased]";

export function releaseChangelog(text : string, version : string, date : string) : string {
    const start = text.indexOf(UNRELEASED);
    const next = text.indexOf("\n## [", start + 1);
    if (start === -1 || next === -1) {
        throw new Error("CHANGELOG.md has no Unreleased section followed by a release");
    }
    if (!/^- /m.test(text.slice(start, next))) {
        throw new Error("The Unreleased section has no entries");
    }
    if (text.includes(`## [${version}]`)) {
        throw new Error(`${version} is already in CHANGELOG.md`);
    }

    const link = /^\[Unreleased\]: (.+)\/compare\/.+\.\.\.master$/m.exec(text);
    if (!link) {
        throw new Error("CHANGELOG.md has no [Unreleased] link");
    }
    const first = /^\[\d+\.\d+\.\d+-mod-.*\]: /m.exec(text);
    if (!first) {
        throw new Error("CHANGELOG.md has no release link");
    }

    const out = text.slice(0, start) + `${UNRELEASED}\n\n## [${version}] - ${date}${text.slice(start + UNRELEASED.length, next)}${text.slice(next)}`;
    return out
        .replace(link[0], `[Unreleased]: ${link[1]}/compare/${version}...master`)
        .replace(first[0], `[${version}]: ${link[1]}/releases/tag/${version}\n${first[0]}`);
}

function main() {
    const date = new Date().toISOString().slice(0, 10);
    const text = fs.readFileSync("CHANGELOG.md", "utf8");
    let version = process.argv[2];
    if (!version) {
        const base = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
        version = `${base}-mod-${date}`;
        for (let n = 2; text.includes(`## [${version}]`); n++) {
            version = `${base}-mod-${date}-${n}`;
        }
    }
    fs.writeFileSync("CHANGELOG.md", releaseChangelog(text, version, date));
    console.log(version);
}

if (process.argv[1]?.endsWith("release-changelog.ts")) {
    main();
}
