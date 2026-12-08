# Run folder templates

Copy each block into its own file in the run folder.

## BRIEF.md

```markdown
# <Project> landing page: brief

## Request (owner's words, verbatim)
<paste>

## Restated
<what is being built, for whom, the feeling it must create, the one thing the owner must say "wow" to>

## References
- <path or URL>: take <composition / material / motion / type>; ignore <what>.

## Project rules
- Brand: <fonts, colours, voice, banned words; where the brand book lives>
- Copy: <UI language; where strings live (dictionary path); no hard-coded copy elsewhere>
- Git: <issue/branch/PR rules; who may push>
- Privacy and claims: <what must never be shown or promised>

## Quality bar
- Desktop 1440×900 first; 390×844 must look intentional.
- Reduced motion has a designed fallback.
- No generic template look; no invented social proof.

## Mode
gated | delegated (decisions by advisor, recorded in DECISIONS.md)
```

## DECISIONS.md

```markdown
# Decisions (append-only; overrides PLAN.md)

## Round <n> — <who ruled: owner | advisor> — <date>
<ruling verbatim>
```

## FEEDBACK-<n>.md

```markdown
# Owner feedback <n> (<date>) — binding, overrides earlier rulings

## Verbatim
<owner's words, untranslated>

## Meaning
1. <each point as an instruction>

## Keep unchanged (benchmark)
- <what the owner praised>; verify with frozen-clock screenshots before and after.
```

## STATUS.md

```markdown
# Status (append one line per hand-off)

<time> <worker> <what finished> → <files / shots path>
<time> ownership: hero=src/hero/**; sections-A=<files>; sections-B=<files>; shared (targeted edits only)=<files>
```
