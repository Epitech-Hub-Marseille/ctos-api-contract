# 0014 People see their own profile

## Context
A person listed in ctZNOS should see what is kept about them, ask for face recognition, and have a simple way to be deleted, with a trace of it.

## Decision
- The session carries the account's address. `/me/profile` returns the profile with that address, looked up on each call, so a profile created later is tied without signing in again.
- Entra: the user principal name, which the tenant controls, before the `email` claim, which can be edited. LDAP: the `mail` attribute. Local accounts only when the name is an address.
- The person reads their profile. Only admins change it.
- Asking for recognition or deletion opens a request that admins see. A recognition request closes itself when consent is given on a device. Accepting a deletion request deletes the profile in one step.
- Removing one's own face needs no admin: withdrawing consent has to be as easy as giving it.
- Requests, withdrawals and every profile deletion are recorded. The record keeps the name, not the address or anything else of the profile (what people do themselves is written as "themselves", their account name often being their address), and closed lines are deleted after 12 months.

## Alternatives rejected
- Deleting on the person's click: an admin may have a duty to keep something, and a session left open would destroy a profile.
- Keeping the whole profile in the record: it would not be deleted.

## Trade-offs
- Someone who can set another person's address in the directory could see that person's profile.
- The name of a deleted person stays in the record for 12 months.
- The server log names accounts, as it does for every action, and is kept as long as the container's logs.
- A deletion request waits for an admin. The GDPR gives one month to answer.
