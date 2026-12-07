# 0015 Organisation and infrastructure in ctZNOS

## Context
ctZNOS should describe regions, sites or branches and departments, and each site's building plans, server racks and network.

## Decision
- One list of organisation units (region, site, department) with a parent each. Profiles keep naming departments; the unit of that name says which site it is in, and renaming it renames it on profiles.
- One list of assets per site. Plan position, rack position and map position are fields of the same asset, so a server entered once appears in all three views.
- Infrastructure is saved whole, with a version. A save made from an older version is refused and the console reloads. `znos.changed` tells other consoles.
- Plan pictures are PNG or JPEG up to 2 MB, checked by their first bytes, stored in MongoDB.
- Operators read, admins write, viewers see none of it.

## Alternatives rejected
- Separate models for plan items, rack equipment and network nodes: the same machine entered three times.
- SVG plans: they can carry script.
- A graph database or per object routes: far more to build for a few hundred entries per site.

## Trade-offs
- Two admins editing one site at once: the second save is refused and has to be redone.
- The data describes where equipment is and how it is wired. Treat the database and operator accounts accordingly.
- Nothing is discovered from the network, what is shown is what was entered.
