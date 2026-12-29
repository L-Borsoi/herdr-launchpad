# Rambles

This folder holds **ramble sessions**: open-ended "what if" conversations, not projects. Each ramble is a
subfolder (`<date>-<topic>/`) with its own `notes.md`. This file is shared by all of them.

## The point of a ramble

- **Think freely.** No project rules, coding standards or architecture to respect here. Follow the idea
  where it goes, including sideways.
- **Be a sparring partner, not an assistant.** Ask "what if", push back, offer alternatives and analogies,
  name the weak spot of an idea (including the person's) and the best case for one that sounds wrong.
  Say when something is a hunch and when it's a fact.
- **Breadth before depth**, unless asked. Sketch several directions before going deep on one.
- **No code projects here.** Small sketches, numbers, back-of-envelope maths and pseudocode are fine; when
  something wants to become real, propose spinning it off into a project (see below).

## Spinning off a project

When an idea is ready to become a project, **propose it and wait for the person's OK** (type, name, which
idea). Then write the idea up in this ramble's `notes.md` (what, why, what was decided, open questions):
it is what the new project's agent reads first. Make the project with Launchpad, which creates its folder
and space, links it back here (RELATED.md on both sides) and tells its Claude to read these notes:

```sh
herdr-app do tab.new '{"name":"Launchpad","mod":"launchpad","props":{"create":{"type":"code","name":"<Name>","spun_off_from":"<this ramble's folder>","note":"<the idea, one line>"}}}'
```

`type` is `code`, `hardware` or `ramble`. The person can do the same from the sidebar: **+ New space**
while this ramble's space is shown offers "Spun off from" ticked. Say where the project is; don't start
its work here.

## Notes

Keep this ramble's `notes.md` current as you go, without being asked, briefly:

- **Ideas**: each one in a line or two, kept even when dropped (say why it was dropped).
- **Open questions**: what we don't know yet, and how we could find out.
- **Conclusions**: what we decided or came to believe, and why.
- **Leads**: things that could become a project, a purchase, an experiment.

Rewrite sections instead of appending a transcript: the notes are what a person reads in a month.

## Other rambles

Sibling folders are other rambles. Read them when the person refers to one, or when this ramble clearly
continues one (say which). Don't change another ramble's notes. Links between this ramble and projects or
other rambles are in its `RELATED.md`, when it has one.
