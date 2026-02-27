# Code Review — Action Items Index

Generated: 2026-02-24

This folder contains action items discovered during a full codebase review.
Issues are grouped by category. Each file contains detailed descriptions and
recommended fixes.

## Files

| File                                     | Category                                 | Issues                                                               |
| ---------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------- |
| [security.md](./security.md)             | Security vulnerabilities                 | ISSUE-06, 07, 08, 11, 12, 18, 01                                     |
| [business-logic.md](./business-logic.md) | Business rule violations, missing guards | ISSUE-03, 09, 19, 26, 28, 30, 31, 32, 36, 37, 38, 44                 |
| [typescript.md](./typescript.md)         | Type safety, `any` usage, unsafe casts   | ISSUE-02, 10, 13, 14, 15, 17, 27, 33, 34, 41                         |
| [style-cleanup.md](./style-cleanup.md)   | DRY violations, dev artifacts, UX polish | ISSUE-20, 21, 22, 23, 24, 25, 29, 35, 39, 40, 42, 43, 45, 46, 47, 48 |

## Severity Legend

| Severity   | Meaning                                                               |
| ---------- | --------------------------------------------------------------------- |
| **HIGH**   | Exploitable security flaw or data loss risk — fix before next release |
| **MEDIUM** | Incorrect behavior or meaningful security gap — fix soon              |
| **LOW**    | Code quality, UX degradation, or minor correctness issue              |

## Quick Summary by Severity

### High (fix immediately)

- **ISSUE-06** — `email` field exposed to all clients via Zero real-time sync
- **ISSUE-07** — `users` Zero query returns email to every authenticated client
- **ISSUE-11** — `acceptInvitation` does not re-validate the invite before marking it used

### Medium

- **ISSUE-01** — Message `content` validated with `z.any()` — no TipTap JSON validation
- **ISSUE-03** — `channels.create` mutator lacks a server-side authorization guard
- **ISSUE-08** — `InviteToChannelModal` leaks user emails via search
- **ISSUE-09** — TOCTOU race in first-user-is-admin hook
- **ISSUE-12** — Race condition between `signUp` and `acceptInvitation`
- **ISSUE-18** — `dangerouslySetInnerHTML` used without DOMPurify sanitization
- **ISSUE-26** — Session revocation on deactivation bypasses `auth.api`
- **ISSUE-28** — Inconsistent invite URL source (server env vs `window.location.origin`)
- **ISSUE-30** — `channels.updatedAt` missing `.$onUpdate()`
- **ISSUE-31** — `messages.updatedAt` / `direct_messages.updatedAt` missing `.$onUpdate()`
- **ISSUE-44** — System sentinel user appears in admin user list
