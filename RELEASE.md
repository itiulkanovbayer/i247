# i247 v0.1.0

Integration SHA: 82f8428b180c2b93e1bfcc9d94ad32b17f3ab784

## Changes

- Support exact CI for internal release PRs (#1068) (82f8428b1)
- Render configuration bindings as readable text (#1062) (cbb7b8bee)
- Explain package selection in update help (#1065) (eddf71029)
- Allow init drafts beside existing configuration (#1064) (67cffa976)
- Install pinned i247 packages from GitHub Releases (#1059) (789f17e3a)
- Publish versioned i247 packages through internal release PRs (#1056) (08c20978b)
- Guide onboarding through one verified setup proposal (#1058) (89dd5f975)
- Confirm external configuration bindings with read-only probes (#1057) (f1be5067a)

## Incompatible changes and migration

Replace `i247 config check --native` with `i247 config check --bindings` in automation before upgrading. Use plain `i247 config check` for offline validation.
