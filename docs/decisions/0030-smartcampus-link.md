# 0030: SmartCampus link

Date: 2026-12-22. Status: accepted.

ctOS reads, manages and shows things on a SmartCampus installation through a dedicated link.

- **Direction**: ctOS polls SmartCampus (`GET /api/ctos/state`, every `SMARTCAMPUS_POLL_SECONDS`). SmartCampus never calls ctOS,
  so a campus network needs no route towards ctOS.
- **Credential**: a ctOS link made by a SmartCampus admin (`POST /api/ctos-link`). Token `sctl_<id>_<secret>`, shown once, only its
  hash is stored. It reaches `/api/ctos/*` and nothing else, and no other SmartCampus credential reaches that router.
  SmartCampus keeps the whole integration off until an admin turns it on (503 `ctos_disabled` otherwise); turning it on and making a link both ask for the authenticator code. ctOS takes the address and token from the environment (`SMARTCAMPUS_URL`, `SMARTCAMPUS_LINK_TOKEN`, as decision 0005 says of secrets issued by others) or, when those are empty, from an admin in its console (`PUT /campus/link`), which tries the link before keeping it and never sends the token back. The environment wins and cannot be changed from the console.
- **Nodes**: every campus device is a ctZNOS node `sc:<id>`, under a building, under a "SmartCampus" system node. A building is
  tied in ctOS to a site and to departments (`PUT /campus/buildings/:id/tie`), which is how devices aggregate into a building,
  department or site.
- **Actions** (ctOS role): room status and screens for operators; restart and door mode for admins. SmartCampus audits them as
  "ctOS: <person>".
- **Screens**: a ctOS screen is a page of kind `canvas`, `text` or `emergency` with a tab name. On a Faculty screen it sits in a
  frame with 22% of margin on each side, the tab name and the ctOS wordmark outside it at the top right. On a door unit it is full
  screen. An AI draws on it with strokes whose points are shares (0 to 1) of the frame. Screens expire (default ten minutes), and a
  reconnecting device gets the drawing back from its desired state. ctOS emergencies open the `emergency` kind on every campus screen.
- **AI**: the scope `campus:screens` and the shell verbs `campus`, `board`, `draw`, `erase`, `unboard`. The AI shutdown gate
  closes them like every `/api/ai` route, and the drawer is named in the audit of SmartCampus.
- **Restart**: `app` restarts the program. `system` needs `REBOOT_COMMAND` on a Faculty or Access agent. A door unit cannot restart
  the machine from an app and refuses honestly.
- **Emergencies**: ctOS may start or lift a SmartCampus emergency only through the dashboard, with the Security Execution Key of
  an admin (decision 0028), checked by ctOS and never sent on. The link must also have `mayStartEmergencies`. On this channel the
  SEK stands in for the authenticator code SmartCampus asks of its own admins; both sides audit it.
