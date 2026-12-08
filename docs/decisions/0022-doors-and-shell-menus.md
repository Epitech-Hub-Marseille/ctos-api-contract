# 0022. Pseudo doors and shell menus

## Context

An AI should be able to override systems of a building within its access level, and the people watching should see it choose.

## Decision

- A door is a record with a state (locked or open) and a required clearance. It follows the clearance rules of a department of its site, so there is no second permission system. No hardware is behind it.
- Overriding needs the key scope `doors:override` and a clearance that reaches the door, which for a key means a grant to that key. Every override and refusal is logged, and an override raises an alert.
- The shell has menus (`menu`, `list`, `select`, `back`, `exit`). Choosing an item runs the ordinary command, so menus add no permissions.
- The visual shell draws what the shell did: the open menu, the doors, the environment readout of `scan`, zoom, and refusals as warnings. It reads this state, it cannot change it.
