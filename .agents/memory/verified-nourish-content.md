---
name: Verified Nourish content
description: Rules for deciding which owner-supplied catalog and recipe values are safe to publish.
---

Only use owner-supplied facts that are presented as verified product content. Never load a row explicitly marked sample or unverified. A recipe ingredient may remain recipe-only (`productId: null`) when that is the intended catalog status or verified product facts are unavailable.

**Why:** Similar prices and nutrition rows can be accidentally copied across different foods and misrepresent products. One yogurt row in the Nourish launch workflow was explicitly marked sample/unverified.

**How to apply:** Check each row's product name and source before inserting or updating it. Ask for per-product facts when a response repeats another item's row. Link recipe ingredients to catalog IDs only after the exact store product exists; keep pantry and recipe-only ingredients unlinked.