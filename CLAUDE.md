A primary goal of this project is to keep drop-in compatibility with Dockge: the 1.5.0 release (what users run) and upstream master at the base commit. Never make a change that breaks that promise. If I ask for a change that breaks it, require double confirmation.

- New state goes in `mod_*` tables through `backend/migrations-mod/` (ledger `mod_knex_migrations`). Never change Dockge tables, the Dockge migration ledger, or the argument order and answer shape of an existing socket event. New socket fields and events only add data.
- `test/backend/database-dockge-150.test.ts` covers a database created by Dockge 1.5.0.
- Where 1.5.0 and upstream master disagree, 1.5.0 wins. The one known case is the `serviceStatusList` answer: 1.5.0 expects a string per service, master an array. dockge-mod sends the 1.5.0 shape plus `containerList`, so an upstream-master primary cannot show the containers of a dockge-mod agent. The README states this.

Write README files, commit messages, changelogs, documentation, and comments in plain, succinct, clear English.

Group related work into one commit, then push. Do not make one large mixed commit.

# Changelog

Keep a Changelog format. Keep entries short, and reference the commit hash where it helps.

- Changelogs are for humans, not machines.
- Put new entries under `## [Unreleased]`. A release moves them to `## [<tag>] - YYYY-MM-DD`. The tag is the image version that the publish workflow prints: `<package.json version>-mod-<YYYY-MM-DD>`, with `-2`, `-3` for more releases on one day.
- The latest changes come first.
- Group entries by type: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`.
  - `Fixed`: the behavior was wrong and is now correct.
  - `Changed`: the behavior worked as intended and now works differently.
  - `Security`: the change addresses a vulnerability.
- Only list changes that a user of a release can see. A fix to a feature that was never released is not an entry.

# Releases

The publish workflow (`workflow_dispatch`) builds and pushes the image. On the default branch it also needs a changelog section for the version and then creates the git tag and GitHub Release from it.

- Before you publish, run `npx tsx extra/release-changelog.ts` in the commit that gets published. It moves `## [Unreleased]` to `## [<version>] - <UTC date>` and fixes the links. The publish run fails early if the section is missing, for example when the UTC date changed. Pass the version as an argument to fix that.
- Do not create the tag by hand. The workflow does it.

# CVE check

When asked to check CVEs, do these steps without asking again:

1. Create a branch. Read `docker/Dockerfile` for the manually patched packages: expat (Forky), curl, git, OpenSSH, the Compose rebuild, and the pinned base images.
2. For each one, check whether Debian Trixie now ships a fix (security-tracker.debian.org JSON), and whether upstream has a newer release. Read the release notes before you bump a version. Git: check the release notes and the source of the tarball, because the Debian tracker and NVD lag behind upstream fixes.
3. Bump what has a fix: Node.js, Go, curl, the Docker CLI, and the Compose module pins. Update the digest, the checksum, and every other place that names the version (`package.json`, `package-lock.json`, `README.md`, `.github/workflows/ci.yml`).
4. Verify. Build the image, start it, and run the healthcheck. Check `docker compose up`, `down`, and `git clone` over HTTPS inside it. Run `check-ts`, `lint`, and `npm test` in the pinned Node image (a different local Node can lack the pty build). Scan the image with `aquasec/trivy` and list what is left: Critical and High only, unfixed ones too.
5. Add `Security` entries under `[Unreleased]` in `CHANGELOG.md`, commit, push, and open a PR. Merge only when the user says so.
6. Report the CVEs that are fixed and the ones that stay open, with severity. Leave the decision to fix those by hand to the user.
7. Release: run the changelog step above before the publish run.
