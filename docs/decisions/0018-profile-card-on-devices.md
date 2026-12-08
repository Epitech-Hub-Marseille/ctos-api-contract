# 0018 Profile card on devices

## Context
A robot showed name and role beside a recognised face. It should show a small version of the console's profile.

## Decision
- The card holds photo, name, role, job title, departments and clearances, the clearances in their console colors. Nothing else: anyone next to the device can read it, and more did not fit the screen.
- `people.card` carries photo, title, departments and clearances, one message per person after `people.sync`.
- The server sends it to a device on which the person accepted a text that covers it (`showsCard` in `people.enrolment`), or to every device that knows the face once the person allowed it on their profile page (`PUT /me/profile/robot-visibility`). Removing the face withdraws both.
- Departments that need a clearance are left out.
- The photo is the one of the profile, so a robot shows it also when another robot took it. Without a card, or without a photo, the device draws a red X in its place.

## Alternatives rejected
- Each robot showing only the photo it took itself: tried, a person who allowed the card had no photo on robots enrolled before.
- Fields in `people.sync`: 200 entries with them do not fit in one frame.
- Showing the whole profile to those who allow it: tried, the card covered the camera picture.

## Trade-offs
- Clearances tell bystanders what a person may access.
- The cards, photos included, are sent again after every change of the list, the organisation or the clearances.

## Display picture

The photo on a card, and in the lists of the console, is a display picture the person chooses
themselves (`PUT /me/profile/display-photo`, `Person.displayPhoto`). The picture taken when
they accepted on a device (`Person.photo`) is the default while they have not chosen one. The two are
independent: removing the face keeps the display picture, and changing it does not touch the face. The
console shrinks the chosen picture to a small square JPEG, which the server checks against the same
limit as the photo in a card. A card without a display picture shows the red X.
