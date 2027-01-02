# Bible Study 2.0 — QA trace and release gates (development)
This is a living verification matrix, not a claim of stable-release readiness. Automated results must be read for the actual commit and candidate hash. Synthetic fixtures never contain user data. Original 1.x baseline is preserved on main.
| ID | Automated or development evidence | Remaining verification |
|---|---|---|
| T01 | Scripture parser and reference/catalog validation, 66 books/1,189 chapters, range and abbreviation tests | Actual edition edge cases |
| T02 | Read-only parser and synthetic source integrity, no scripture text in bundle | User edition recheck in authorized local workspace |
| T03 | Conservative header detection, inline candidates, explicit review, invalid refs, original text | Device typing |
| T04 | Mock DOM independent/same-block composition behavior and caret | Actual Korean IME per platform |
| T05 | Same-date sermon suffix, title and filename tests | Real vault workflows |
| T06 | End-to-end synthetic edit and search; stable block IDs | Actual app, cache and UI |
| T07 | Hierarchy, move/copy, merge/split, undo, journal restoration | Touch interactions and relocation recovery |
| T08 | Four reading modes and editor split, mock controls | Actual viewport / split-view |
| T09 | Chapter/compound summary and ref index tests | Actual edition/large-range navigation |
| T10 | Research tools, source separation, prompt copy and reflection | Real clipboard and usability |
| T11 | Question hierarchy and state/linked research tests | Real app |
| T12 | Wiki multi-type, parent DAG, alias and custom wiki ID | Editorial coverage and real usability |
| T13 | Hide/override/merge, journal and undo tests | Upgrade simulation and full catalog editorial review |
| T14 | Explicit classification and indirect-only search | Real UI |
| T15 | Relations direction/provenance, path and timeline mock tests | Actual graphical responsiveness |
| T16 | Exact/partial/alias/compound queries, saved conditions, search return | Device timing and rendering |
| T17 | Markdown codec, CRLF, Unicode, unknown YAML, malformed region, rename | Actual external edits and recovery |
| T18 | Save failure, drafts, CAS/history and mock composition lifecycle | Real termination, disk pressure |
| T19 | Synthetic disjoint/block conflict, external edit protections | Actual multi-device collisions |
| T20 | Design preserves sync setup; no network runtime calls | Actual Remotely Save / Dropbox round-trip (unverified) |
| T21 | Archive/restore, duplicate protection, retention, export recovery | Actual Obsidian vault/trash behavior |
| T22 | Scoped reset plan, backup hashes, failed/rollback test | Real disposable test vault |
| T23 | CSS responsive rules, mock UI, safe-area design | Android/iPadOS/Windows physical device behavior |
| T24 | Host synthetic benchmark (31k verses, 10k blocks, 5k wiki, 30k relations), search timings | Real device cold/warm, chapter move, offline, memory |
| T25 | Exact tree/candidate allowlist, basic secret pattern scanner, source metadata and reference table | Final manual data provenance and privacy review |
| T26 | Deterministic development build, ID, package asset hashes | Minimum supported version and actual BRAT installation/update/rollback; release not published |
| T27 | Portable Markdown/attachment export and restoration, stable refs | Native app disable/reinstall and separate-vault transfer |
| T28 | Synthetic sermon-to-research/wiki/question end-to-end | Physical-device end-to-end and user workflow feedback |
## Gate rule
A synthetic pass is not proof of actual-device compatibility, licensing completeness, synchronization or usability. No 2.0 stable tag or automatic BRAT update until every required gate is verified. The optional Windows runner test downloads only the official installer and uses a generated isolated vault; even a pass is a limited virtual-runner smoke check, not physical PC or Korean IME proof.
