# Security policy

## Report a problem

Please do not open a public issue for a security problem. Use one of these instead:

- [Report it privately on GitHub](https://github.com/ventra-rocket/EchoSEO/security/advisories/new) (preferred)
- Email <ventrarocket.work@gmail.com>

Tell us which version or commit you run, how you deployed it, the steps to reproduce the problem and what an attacker could do with it. Remove API keys, tokens and customer data from anything you send.

We will reply, keep you posted while we work on a fix, and credit you in the advisory unless you prefer otherwise. This is a small project, so we cannot promise a response time, and there is no paid bounty.

## Supported versions

Fixes go into `main` and the next release. Older versions do not get separate fixes, so please update to the latest one.

## Before you report

These are intended:

- **`AUTH_MODE=local_noauth` has no sign-in.** Anyone who can reach that instance is an administrator. Run it on your own machine, or behind your own authentication.
- **Your API keys live on your server.** Whoever controls the server or its database can use them.

Problems in a service EchoSEO connects to, such as Google or DataForSEO, should go to that service.
