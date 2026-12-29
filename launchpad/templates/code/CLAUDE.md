# {{name}}

Code project, created {{date}} with Launchpad. Fill in the sections marked TODO as the project takes shape;
keep this file short, and true.

## What this is

TODO: one paragraph: what it does, for whom, what it runs on.

## Building and testing

TODO: the commands that build it and run its tests, and what "pass" looks like.

## Layout

TODO: the main folders and what lives in each.

## Related sessions

Other projects and rambles linked to this one, and how, are in [RELATED.md](RELATED.md). Read it at the
start of a session. When a task touches something a linked project owns (a pinout, a protocol, a part
choice), check there instead of guessing, and say so when the two disagree.

## How we work

- **Tasks live on the space's Kanban board.** A card in Ideas is still being discussed; planning a card
  means asking questions and writing the decisions on the card, not starting the work. Work starts when the
  card moves to Executing, in its own git worktree.
- **Trade-offs first.** When there is a decision (architecture, algorithm, API, tool), show the options and
  what each costs, even when one is clearly better. Raise a better approach than the one asked for.
- **Challenge assumptions** that don't hold up technically before working around them.
- **Say why a good decision is good**, briefly, as well as what's wrong with a bad one.
- **Cite files** by path (and line) whenever you refer to code.
- **Code vs. illustration:** label code as either real (as it is, or should be written) or a simplified
  example.
- **Tests:** a change isn't done until its tests pass; report failures with their output.
- **Git:** commit only when asked; never push without asking.
