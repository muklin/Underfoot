# The Scene folder is the source; a re-push applies only what changed

A Scene is written as a folder in this repo and brought into Foundry by our own add-on. Pushing it again applies only what changed in the folder since the last push, so play state (deaths, sold stock, wounds, explored map) is kept. Where the same thing changed in both places, the folder wins. This lets the DM change a Scene the Players have already seen without losing what happened there.

## Considered Options

- **Re-push replaces the Foundry scene**: simple, but wipes what happened.
- **Changes made by hand in Foundry**: nothing to build, but the folder falls out of date.

## Consequences

- The add-on must remember what it last pushed.
- A separate reset returns a Scene to what the folder says.
- Hand fixes to walls and token positions survive unless the folder's version of them changes.
- Reading Foundry's state back into the folder is for later.
