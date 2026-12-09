# 543 integration check

Generated offline client rules in `Resources/Raw/local-business-rules512.js` and `Tools/LocalValidation512/sources512.json` are generated from the checked-in server rule manifest by `node Tools/LocalValidation512/generate.cjs`.  The source and manifest must pass `--check` without modification.

The new year/branch-policy regression checks must pass with the original 541 C# year projection and 542 historical ledger/role integrity regression before any deploy.

No production database, client signing material, school token, or upload private key belongs in this branch.
