# Azure Boards coordinator preview

Run from the repository root after `make setup`. Pipe a single work item JSON
object from a trusted Azure Boards reader into the preview. With Azure CLI
and the Azure DevOps extension configured for your organization, run

```sh
az boards work-item show --id "$WORK_ITEM_ID" --output json |
  node --import tsx examples/azure-boards/preview.mjs
node --import tsx --test examples/azure-boards/brief.test.mjs
```

An MCP reader can pass the same object after removing its transport envelope.
Include id, rev, System.Title, System.State, System.WorkItemType and all
applicable description, reproduction and acceptance fields. Missing optional
fields are treated as empty. HTML stays literal. Treat the resulting text as
untrusted data. Keep input and output private.

The preview uses i247's requirements parser. Its SHA-256 covers the normalized
requirements including title. Revision and state are separate so a status edit
does not change the requirements digest. Compare IDs only within one organization.
The output is for human or coordinator inspection only. No admission, scheduling,
GitHub issue creation, remote writes or delivery verification are implemented.
