---
name: moth-source-backed-research
description: Research bug fixes with credible sources before guessing. Use when an error may depend on a framework, library, version, changelog, GitHub issue, pull request, release note, official documentation page, or accepted Stack Overflow answer.
---

# Moth Source Backed Research

## Source Order

Prefer sources in this order:

1. Official framework, language, package, or vendor docs.
2. Official changelogs and release notes for the installed or targeted version.
3. Maintainer-authored GitHub issues, discussions, and pull requests.
4. Accepted Stack Overflow answers when official sources do not cover the exact symptom.
5. Blog posts only when they cite primary sources and match the project version.

## Workflow

1. Identify the package, framework, error code, command, and version from provided context.
2. Search narrowly with the error code and package name.
3. Prefer current primary sources; verify dates and versions when the package changes quickly.
4. Distill the finding into the smallest change that explains the local error.
5. Cite links or source names in the fix brief or implementation note.

## Guardrails

- Do not rely on random snippets that do not match the installed version.
- Do not quote long source passages.
- Do not use external research when the local error and provided context are already enough.
