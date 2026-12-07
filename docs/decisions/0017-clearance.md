# 0017 Clearance levels

## Context
Access to what ctZNOS knows should depend on a clearance, given by ctOS group, intersite, per site and per department.

## Decision
- There are several kinds of clearance, each with its own ranked levels (code, name, colour), added empty or from a preset. Ranks only compare within a kind: a required level is met only by grants of its kind.
- Levels stored before kinds existed are moved to a kind called General.
- A grant gives a level to a ctOS group (viewer, operator), to the people of a site, to a department or to one person, for every site or for one.
- A region, site or department passes its requirement down to everything below it. A unit below overrides it with levels of its own, or by being opened to everyone; the nearest one wins.
- A region, site, department or project may require levels, at most one of each kind. Each unit says whether meeting any one of them opens it (the default) or whether all of them are needed. A site's requirement covers its window, building plans, racks and network.
- A user's clearance is the highest of their group's grants and of the grants reaching the ctZNOS profile with their address. Something without a site, a project, counts intersite grants only.
- Admins see everything. No grant can be made to or against the admin group.
- The server enforces it. Locked units are returned without their contents or their name, which reads Restricted, and the same word replaces the name where profiles repeat it (departments, projects, per site clearance).
- A level in use cannot be deleted, and a requirement naming only unknown levels locks.
- A single requirement stored before several were possible is turned into a list when the server starts.

## Alternatives rejected
- Expressions mixing both, such as (A or B) and C: harder to read in a window than any case so far needs.
- Hiding in the console only: the data would still be fetched.
- Deny rules: with grants only, the answer to "why can they see this" is always one grant.

## Trade-offs
- Clearance narrows what a role allows and never widens it: a viewer with a high level still cannot open ctZNOS.
- A person whose departments are all locked to the reader is returned as an anonymous Restricted entry; one department the reader may open is enough to show them. People without a department are shown, and everyone sees themselves. Robots and alerts are not restricted, so an alert or what a robot draws or says can still name such a person. A region, like a project, has no site and counts intersite grants only, so someone cleared for one site may open it while the region above stays locked. Deleting a unit leaves those below without a parent, which also ends what they inherited from it. A person still sees the real names on their own profile, as the GDPR gives them that right.
- Department and person grants rest on the address match of decision 0014.
- The preset names are borrowed from known classification schemes. Using them here confers no accreditation.
