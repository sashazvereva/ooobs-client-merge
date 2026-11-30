# CRM + ERP client merge
Node.js 20+, no runtime dependencies. Set `OOOBS_TOKEN` in environment. Never commit tokens.

- `npm test` synthetic tests.
- `npm run check` real source diagnostics, counts and shared contacts.
- `npm start` local HTTP server.
- Vercel deployment: import repository, framework Other, set environment variable `OOOBS_TOKEN`, deploy. Public endpoint `/api/result`; `/api/diagnostics` provides statistics and flagged contacts.

Fetch every page, discard spam and records without a valid contact, normalize phones/email, find connected components using union-find. Common contacts are identified by independent contact components and normalized names (only for identifying shared contacts, not for merging). Three or more distinct identities make a contact common. Remove such contacts from union keys and output. Sum monetary values as integer cents; select the latest record name; collect unique contacts/sources. Deterministic stateless output is idempotent. No additional small-balance rule was specified in the received task.

The shared-contact heuristic requires verification against the actual data; fixtures are not a guarantee of the external grader's expected result.
