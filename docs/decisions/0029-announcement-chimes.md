# 0029: Announcement chimes

Date: 2026-12-22. Status: accepted.

The sound that opens a spoken announcement is chosen on the server, for three kinds: ordinary, important and emergency.
The choices are one for the whole server, kept in the database (`announcement_chimes`).

- Chimes: the five chimes of the SmartCampus announcements (information, warning, warning answer, critical, manual override),
  the old ctOS rasp and click (`ctos`), and `none`. The defaults are campus chimes: ordinary `campus-info`, important
  `campus-warning`, emergency `campus-critical`. Nothing of ctOS is default any more.
- A chime is cut into the announcement the server sends (`audio.announce`), so a robot needs to know nothing about chimes.
  It is played at 2 dB above the voice, because the first version was missed. It is followed by a pause that is shorter for
  the more urgent chimes.
- Routes: `GET /announcements/chimes` (operator), `PUT /announcements/chimes` (admin), `POST /announcements/chimes/preview`.
- The robot only plays its own copy of the campus critical chime when an emergency has no announcement after six seconds.
  Its volume cannot go below the normal level during an emergency.
