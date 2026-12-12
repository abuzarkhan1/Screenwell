# Security Policy

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report vulnerabilities privately through GitHub's **Security Advisories** ("Report a vulnerability" in the repository's Security tab) with:

- A clear description of the issue and potential impact
- Steps to reproduce or a minimal proof of concept
- Any suggested fix, if available

## Scope Notes

- Screenwell's core editor runs locally in the browser; user media and projects stay on the client unless the optional `server/` sync API is explicitly configured and used.
- Never commit secrets or `AUTH_SECRET` values; configure them via environment variables.
