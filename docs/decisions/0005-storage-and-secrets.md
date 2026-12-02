# 0005 Storage and secrets

## Context
Devices, authorized groups and accounts were kept in JSON files, and local passwords and the session signing key were written in the environment file.

## Decision
- MongoDB stores devices, authorized groups, local accounts and generated settings.
- The server generates the session signing key on first startup.
- Local passwords are never configured. The server generates a temporary one per account, writes it to its log once, and gives no session until the user has replaced it.
- With Docker, the MongoDB password is generated into a volume by a one-off container and read from that file. MongoDB sits on an internal network shared with the server only.
- The server private key stays a file in the data directory, so a database dump is not enough to impersonate the server.

## Alternatives rejected
- A restricted session for temporary passwords: every route and the WebSocket would have to know about it. Refusing the sign-in and offering a password change endpoint needs one check in one place.
- MongoDB without a password: any container added to the network later could read and change accounts.

## Trade-offs
- A temporary password is readable by whoever can read the server log. It stops working as a way in once replaced, and `reset-password` issues a new one.
- Device records and groups are cached in memory, so only one server instance may run against a database.
- The session key is in the database: someone who can read it can forge sessions.
- Secrets issued by others (Entra client secret, LDAP bind password) cannot be generated and are still given through the environment.
