# Maintainers

This document covers maintainer-only workflow notes that do not belong in the public project README.

## Release updates

GitHub Releases are the main user-facing update channel for EchoSEO.

- Ask interested users to watch the repo and enable release notifications.
- Do not treat stars as a contact list; GitHub does not expose a way to message stargazers directly.

## Versions

- EchoSEO's own versions start at `v0.2.0`. `v0.0.1` to `v0.0.23` are the history shared with `every-app/open-seo`, and higher `v0.0.x` and `v0.1.x` tags in a local clone come from `git fetch upstream`. Do not reuse those numbers, and never push the upstream tags to `origin`: each `v*` tag there publishes a Docker image.
- `version` in `package.json` is what the settings page and the MCP server show.
- Use a patch release for fixes and a minor release for features while the project is below `1.0`.
- `link-index` and `link-index-cc-main-*` are data releases that installs download. Do not delete them.

## Cutting a release

1. On a branch, set `version` in `package.json`.
2. Collect the changes since the last release. Always pass `--from`, because the default can pick an upstream tag:

   ```sh
   pnpm -s release:notes -- --from v0.2.0 --to HEAD
   ```

3. Write `release-notes/vX.Y.Z.md` from that list. Say what changed for someone who uses EchoSEO, how to upgrade and what is not tested. Keep the `Full Changelog` line and end it with the new tag.
4. Open a pull request and merge it when CI passes.
5. Publish from the merge commit. This creates the tag:

   ```sh
   git switch main && git pull --ff-only
   gh release create vX.Y.Z --target "$(git rev-parse HEAD)" --title vX.Y.Z --notes-file release-notes/vX.Y.Z.md --latest
   ```

6. The tag starts `.github/workflows/docker-image.yml`. When it finishes, check that a signed-out machine can pull the image. If it answers `denied`, the package is private in the GitHub package settings:

   ```sh
   docker logout ghcr.io && docker pull ghcr.io/ventra-rocket/echoseo:vX.Y.Z
   ```

## OpenCode slash command

For convenience inside OpenCode, use:

```text
/release-notes
```

The command definition lives at `.opencode/command/release-notes.md` and forwards any extra arguments to the same generator script.
