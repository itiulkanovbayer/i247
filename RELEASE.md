Source SHA: [`a04c0f3`](https://github.com/maddevsio/i247/commit/a04c0f3160c6f97e32c0b607bd52138341c757d6)
Integration SHA: [`a04c0f3`](https://github.com/maddevsio/i247/commit/a04c0f3160c6f97e32c0b607bd52138341c757d6)

## Changes

- Bump package version to 0.1.3 ([PR #1102](https://github.com/maddevsio/i247/pull/1102), [issue #1101](https://github.com/maddevsio/i247/issues/1101), [`a04c0f3`](https://github.com/maddevsio/i247/commit/a04c0f3160c6f97e32c0b607bd52138341c757d6))
- Prepare releases from the approved dev version ([PR #1100](https://github.com/maddevsio/i247/pull/1100), [issue #1096](https://github.com/maddevsio/i247/issues/1096), [`758b2e5`](https://github.com/maddevsio/i247/commit/758b2e5208858fc0791b65c7b3f3c00bdc321e69))
- Check package source policy before CI dependency installation ([PR #1099](https://github.com/maddevsio/i247/pull/1099), [issue #1097](https://github.com/maddevsio/i247/issues/1097), [`3897ffe`](https://github.com/maddevsio/i247/commit/3897ffe250b84c8a569411b51b35138533f261f1))
- Merge main into dev to synchronize v0.1.2 metadata ([PR #1098](https://github.com/maddevsio/i247/pull/1098), [`50809ee`](https://github.com/maddevsio/i247/commit/50809eec5521a30d7ec98df49f5f27a9aa6dacdf))
- Use target installers for lean runtime packages ([PR #1095](https://github.com/maddevsio/i247/pull/1095), [issue #1094](https://github.com/maddevsio/i247/issues/1094), [`94f1d7f`](https://github.com/maddevsio/i247/commit/94f1d7f0b8f31bc2f3717b7886a16efc34f31dbc))
- Separate repository tooling from the published i247 runtime ([PR #1093](https://github.com/maddevsio/i247/pull/1093), [issue #1090](https://github.com/maddevsio/i247/issues/1090), [`be65917`](https://github.com/maddevsio/i247/commit/be659178cee40dfa3a08a14ff553c9c6df8f9bf0))
- Show i247 version and build origin ([PR #1092](https://github.com/maddevsio/i247/pull/1092), [issue #1089](https://github.com/maddevsio/i247/issues/1089), [`cadc31a`](https://github.com/maddevsio/i247/commit/cadc31adb939dcebd1410d16cf478ee6f50676ef))
- Validate release package contents and preserve source identity ([PR #1091](https://github.com/maddevsio/i247/pull/1091), [issue #1088](https://github.com/maddevsio/i247/issues/1088), [`c25cf1f`](https://github.com/maddevsio/i247/commit/c25cf1fab6f0194ccd27dc79c2fff9d51aea6493))

## Incompatible changes and migration

The v0.1.3 archive includes a lockfile. Its installer downloads the locked production dependencies from npm before validating and activating the candidate.

To upgrade from v0.1.2, use the installer attached to this release. The v0.1.2 updater expects a package with dependencies already bundled. Download `install-i247.sh` from the v0.1.3 assets and compare its SHA-256 with `installer.sha256` in the trusted `release.json`. Point the installer at the existing runtime and project config:

```sh
I247_RUNTIME=/path/to/runtime bash install-i247.sh --config /path/to/i247.yaml
/path/to/runtime/bin/i247 version --format json
```

Confirm the reported SHA matches this release. The installer reuses the existing config and state. If you need to revert the activation, run `/path/to/runtime/bin/i247 rollback --runtime /path/to/runtime`. Future explicit release and source updates delegate setup to the selected target.

Thanks to @i247-automation[bot] for contributing to this release!
