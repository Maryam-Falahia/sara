---
name: Secure Nourish admin bootstrap
description: Security constraints for bootstrapping the configured Nourish demo administrator.
---

Grant the admin role only after the authenticated Clerk user has an exact matching email address with verified status. Do not trust an email supplied by the client, and do not assume an email is present in every session token.

**Why:** A missing session claim can block legitimate admin access, while an unverified or client-supplied email could grant privileges to the wrong person.

**How to apply:** Keep the check server-side and retrieve the authenticated user's email from Clerk's backend API. Do not bypass OTP/email verification to create a demo administrator; use a verified Google identity for the configured address or change the allowlist to an address the owner can verify.