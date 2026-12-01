# 0003 User authentication

## Context
Operators need to sign in. Small setups want something simple, larger ones want the organisation directory: Active Directory or another LDAP server for some, Microsoft Entra ID for others.

## Decision
- The server has three providers and enables each one only when it is configured: built-in local accounts (name, role and password in the environment, hashed with scrypt), LDAP/AD and Entra ID. Local accounts keep a first start and small setups simple, and the directories take over when there is one. `GET /auth/providers` tells the console what to show.
- LDAP/AD: search for the user with a service account, then bind as that user with the password. Search filter values are escaped (RFC 4515). Groups are found by searching for groups that list the user DN, which works on AD and OpenLDAP without relying on the memberOf attribute.
- Entra ID: authorization code flow with PKCE, run by the server (confidential client). The id token is validated against the tenant keys (signature, issuer, audience, expiry, nonce).
- Both providers map groups to one of three roles, viewer, operator and admin. A user in none of the configured groups is refused.
- After either login the server issues its own short-lived signed session token. The console and the WebSocket use that token, never the directory password or the Microsoft token.
- The Entra callback hands the console a one-time ticket in the URL, and the console trades it for the session token with a POST, so the token never lands in browser history or logs.

## Alternatives rejected
- Console talks to Entra directly (SPA flow): puts tokens in the browser and needs a second validation path on the server.
- Passing the directory password to LDAP on every request: the server would have to keep it.
- Session cookie: the console already uses bearer tokens for REST and WebSocket, and a cookie adds CSRF handling.

## Trade-offs
- Sessions are stateless, so a role change or a disabled account takes effect at the next login (session lifetime defaults to 8 hours).
- Entra users in more than 200 groups get a group overage claim. The server refuses those with a clear message, resolve it by assigning app roles or a smaller group set.
