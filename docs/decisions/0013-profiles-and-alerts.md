# 0013 ctZNOS profiles and alerts

## Context
ctZNOS should be a directory of people and what they are tied to, with accounts linked to profiles, and the dashboard should show what happens on robots and other systems. Until now a person only existed as a consented face (decision 0010).

## Decision
- A profile (name, address, role, title, departments, projects, systems, extra lines) is created by an admin without a device. The address is required and unique.
- The face stays separate and still needs consent on a device. Declining, running out after 12 months or "Remove face" deletes the photo, the signatures and the devices' copy. The profile stays until an admin deletes it, which removes everything.
- At each sign-in the server records the address, the role and the labels of the authorized groups. A profile with that address shows them, and its role follows the account.
- `people.seen` tells operator and admin consoles who the server recognised in a robot's picture.
- Alerts are written by the server from device events and override announcements, kept to the latest 200.

## Alternatives rejected
- Deleting the profile with the face, as before: a directory entry for a person without consent to be recognised could not exist.
- Copying account data into profiles at sign-in: two copies to keep in step. It is joined when read.
- Alerts built in the browser: they would only cover what happened while the page was open.

## Trade-offs
- ctZNOS now keeps personal data without the person's action on a robot. Whoever runs it needs their own legal ground for that, and has to delete profiles of people who leave.
- Accounts are linked only after they have signed in once since this change. Local accounts have no address and are never linked.
- Without the vision service robots recognise on their own and the console is not told who.
