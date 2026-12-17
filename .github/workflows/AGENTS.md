Azure Boards POC checks the exact PR head using synthetic fixtures and no ADO credentials.
Reproduce with make build, make lint typecheck and node --import tsx --test examples/azure-boards/*.test.mjs.
Keep the separate full Check workflow intact.
