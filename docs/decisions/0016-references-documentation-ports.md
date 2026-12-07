# 0016 Department references, documentation and ports

## Context
Two sites may each have a "Hub". Sites and projects need more information and links to where their paperwork is kept. Connections need to say which port is used.

## Decision
- Profiles refer to departments by id. Names are unique per site. Names stored before are turned into departments at startup.
- Projects are organisation units, tied to profiles by name; renaming one renames it on profiles.
- Documentation is plain text pages on a unit. Links are a label and a location; only http and https locations are clickable.
- Equipment lists its ports (designation, type, role). A connection may name a port at each end, and a port takes one connection.
- UniFi prefabs are generated from Ubiquiti's public device list by `ctOS/scripts/update-unifi-prefabs.py`.

## Alternatives rejected
- "Hub @ Marseille" as a name on profiles: breaks at the first rename.
- Markdown or HTML documentation: rendering it safely needs a library, and the files belong in the document store the link points to.
- Typing the UniFi catalogue by hand: stale and error prone.

## Trade-offs
- The vendor list gives port counts for network gear only, and not every multi-gigabit speed. Prefabs are a starting point to check.
