Source SHA: [`aa4553b`](https://github.com/maddevsio/i247/commit/aa4553b90b318e7a788a96de1e395f1cda6ad901)
Integration SHA: [`aa4553b`](https://github.com/maddevsio/i247/commit/aa4553b90b318e7a788a96de1e395f1cda6ad901)

## Changes

- Adopt GitHub App config and remove obsolete installation guidance ([PR #1083](https://github.com/maddevsio/i247/pull/1083), [issue #1082](https://github.com/maddevsio/i247/issues/1082), [`aa4553b`](https://github.com/maddevsio/i247/commit/aa4553b90b318e7a788a96de1e395f1cda6ad901))
- Support opt-in repository-scoped GitHub App identity ([PR #1080](https://github.com/maddevsio/i247/pull/1080), [issue #1077](https://github.com/maddevsio/i247/issues/1077), [`90b542d`](https://github.com/maddevsio/i247/commit/90b542dbefc4244420a35dc722f0ac71922aafe3))
- Recover the schedule loop after runtime activation ([PR #1079](https://github.com/maddevsio/i247/pull/1079), [issue #1075](https://github.com/maddevsio/i247/issues/1075), [`b495155`](https://github.com/maddevsio/i247/commit/b495155e8e1aea46ede39e78649dcf04d165d646))
- Generate release notes from merged pull requests ([PR #1078](https://github.com/maddevsio/i247/pull/1078), [issue #1076](https://github.com/maddevsio/i247/issues/1076), [`15abe9a`](https://github.com/maddevsio/i247/commit/15abe9ad2a3a7f80e292aa4b6e30b786cfe1be07))

## Incompatible changes and migration

- GitHub App authentication is opt-in. If you continue to use gh, no migration is required. Before switching the writer for a resource to an App, finish or reconcile outstanding publications on that resource using the previous GitHub identity. Then enable the App. Completed publication history remains readable. When adopting the new github block, move githubReadiness to github.readiness.

Thanks to @i247-automation[bot], @blitz-1306, @puzanov for contributing to this release!
