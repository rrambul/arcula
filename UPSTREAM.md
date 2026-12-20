# Upstream

Arcula started as a copy of the working tree of Arcula, a hosted personal finance app. The two
repositories share no git history, so features move between them as patches:

```bash
# in the Arcula checkout
git format-patch <last-synced-commit>..<new-commit> -o /tmp/arcula-patches
# in the Arcula checkout
git apply --3way /tmp/arcula-patches/*.patch
```

Expect conflicts in everything Arcula replaced: auth, the migrations, backups and the deleted mobile
app. Some Arcula features will not cross over.

## Sync log

| Date | Arcula commit | What came over |
|---|---|---|
| 2026-12-20 | `6a6033d7` | Initial copy of the whole tree |
