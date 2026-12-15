# i247 v0.1.1

Integration SHA: 9d83cc3e5b695d4452fc41f3735d656eee73da52

## Changes

- Bootstrap and maintain pinned i247 release runtimes (#1073) (9d83cc3e5)
- Preserve decision checkout ownership across reassignment (#1072) (81fcbe00b)

## Incompatible changes and migration

Source checkouts no longer pull upstream during delivery. Use an explicit update to advance your installed revision. For a new installation, use the installer in this release, then run i247 hello from your project. Use i247 update --check to look for a release before explicitly updating.
