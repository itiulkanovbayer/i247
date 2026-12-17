# Azure Boards coordinator preview

Run from the repository root after `make setup`. Pipe a single work item JSON
object from a trusted Azure Boards reader into the preview. With Azure CLI
and the Azure DevOps extension configured for your organization, run

```sh
az boards work-item show --id "$WORK_ITEM_ID" --output json |
  node --import tsx examples/azure-boards/preview.mjs
node --import tsx --test examples/azure-boards/brief.test.mjs
```

For offline input, an MCP reader can pass the same object after removing its transport envelope.
Include id, rev, System.Title, System.State, System.WorkItemType and all
applicable description, reproduction and acceptance fields. Missing optional
fields are treated as empty. HTML stays literal. Treat the resulting text as
untrusted data. Keep input and output private.

The preview uses i247's requirements parser. Its SHA-256 covers the normalized
requirements including title. Revision and state are separate so a status edit
does not change the requirements digest. Compare IDs only within one organization.
The output is for human or coordinator inspection only. The offline path has no admission, scheduling,
GitHub issue creation, remote writes or delivery verification.

## Direct access from the fork

Use Node 22.13+ and run make build. Provide ADO_MCP_ORG (organization slug)
and ADO_MCP_AUTH_TOKEN (raw PAT with Work Items read access) in the process
environment. ADO_PROJECT optionally sets the project name or GUID. Keep secrets
outside the checkout. A private environment file also works with Node.

```sh
bin/i247 ado --help
bin/i247 ado show 123
bin/i247 ado list --project "Example Project" --top 10
bin/i247 ado list --wiql 'SELECT [System.Id] FROM WorkItems WHERE [System.Id] = 123'
node --env-file="$HOME/.config/ado.env" bin/i247 ado list --top 5
node --import tsx --test examples/azure-boards/*.test.mjs
```

The default flat WIQL selects @Me across the organization unless scoped to a
project, excludes Closed, Done and Removed, and sorts by latest change.
Custom WIQL replaces the filter. Include a TeamProject condition with @project
when scoping custom queries. One page only (20 by default, maximum 200).
The list returns summaries in query order. Show requires a nonempty description,
acceptance criteria or reproduction steps. Both commands use Azure DevOps
Services REST 7.1 and return JSON. POST is used only for WIQL and batch reads.
These experimental commands have separate help and bypass GitHub installation
selection. They do not enroll work in the coordinator.

## Coordinator planning preview

Run `bin/i247 ado plan 123` with the same credentials as show. The JSON
retains the original snapshot, revision and SHA-256. A deterministic outline
uses English Markdown headings Scope, In scope, Out of scope, Depends on,
Dependencies, Done when and Acceptance criteria. It also reads the dedicated
acceptance and reproduction fields. Review the original for HTML, nested
lists, code blocks and unsupported headings. No model interprets the prose.

The developer gets scoped steps, the reviewer gets exclusions, and QA gets
unverified checks. Dependency statements are claims, not live checks.
Missing scope or criteria generates questions. Closed, Done and Removed are
historical only. Other states require review. No role is started or assigned.

## T3 analysis handoff

Review the output of `bin/i247 ado plan 123`, including the original requirements.
Pass its snapshot string to `bin/i247 ado handoff 123 --snapshot "$SNAPSHOT"`.
Use the same project scope on both commands. The second read checks organization,
ID, revision and requirements digest. Only New, Active, Committed and Approved
are eligible for analysis. The snapshot is a freshness check, not authorization.

The command prints two delegate_task inputs for the T3 host. It never launches
them itself. In the intended repository, the coordinator checks the project,
reviews each request, and submits each once through T3. Keep the returned task
IDs in the private session. Compare both reported checkout SHAs with the intended
commit before consolidating findings. Discard stale results. Plan mode and
read-only instructions are not a filesystem sandbox. No tracker writes,
implementation approval, or delivery decisions are part of this step.

## Independent PR review

Run `bin/i247 ado review 123 --snapshot "$SNAPSHOT" --pr "$PR_URL" --head "$HEAD_SHA"`.
Obtain the full SHA from the intended GitHub PR. The command rechecks Boards
and validates input syntax. It does not contact GitHub. The T3 host must
verify the repository and PR belong to this task before submitting the request.
Keep the request private. A reviewer must inspect the diff and recheck the head.
Discard the result after any push or requirement change. A local agent report
does not count as GitHub approval. The Azure Boards POC job tests the adapter
on the PR head, not the merge candidate or the complete upstream suite.
