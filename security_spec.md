# Firebase Security Specification: Ugandan Bond Tracker

This specification outlines the data invariants, threat metrics, and security rules testing paradigms for securing user-specific Treasury bonds inside Cloud Firestore.

## 1. Data Invariants

- **Ownership Restriction**: A user must only read, write, update, or delete data within their own subcollections designated by `users/{userId}/bonds/{bondId}` where `request.auth.uid == userId`.
- **Identity Integrity**: The user cannot write or update a bond record containing a `userId` property that is different from their authenticated `uid`.
- **Temporal Alignment**: Tracked creation and modification dates must be bounded by server-side `request.time`.
- **Numeric Limits**: Face Value, Coupon Rates, and Purchase Cost factors must be positive real numbers.
- **ISIN Formatting**: Standard ISIN values registration must be uppercase alphanumeric structures.

## 2. The "Dirty Dozen" Threat Payloads

The following represent 12 distinct malicious payloads crafted to bypass traditional security layers. All of these MUST be rejected by the security rules schema:

1. **User Spoofing Write**: Creating a bond record under another user's profile (`users/attacker_uid/bonds/some_id`) from user `victim_uid`.
2. **Missing Auth Document Entry**: Writing to `users/victim_uid/bonds/bond_abc` when unauthenticated.
3. **Maturity Identity Mismatch**: Overriding the `userId` field to a different value during a bond edit inside the owner's subcollection.
4. **Denial of Wallet ID Overflow**: Trying to create a bond document with a 2MB random text ID to inflate disk usage quotas.
5. **Junk Field Pollution**: Sending a bond record with arbitrary custom properties (e.g. `isVerifiedAdmin: true`) into the document.
6. **Negative Value Insertion**: Trying to post a bond with a `faceValue` of `-500,000,000 UGX` or negative `couponRate`.
7. **Client Timestamp Forgery**: Forging a fictitious `createdAt` string representing standard days in the past instead of `request.time`.
8. **Tax Bracket Under-Rating**: Attempting to set WHT rate to 0% for premium non-exempt assets.
9. **Blanket Query Scrape**: Submitting a collectionGroup read on all user portfolios.
10. **Terminal State Manipulation**: Overriding systemic annotations on verified past receipts.
11. **Excessive String Payload**: Submitting a 4MB commentary string in the `notes` block of a single bond document.
12. **System Parameter Hijacking**: Overriding the base frequency model value (e.g. coupon payments count as 48 per year).

## 3. Test Runner Outline (Theory)

```typescript
// firestore.rules.test.ts
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';

// Verification testing assertions
describe('Ugandan Bond Tracker Security Rules', () => {
  it('prevents unauthenticated user access', async () => {
    // Expect failure
  });

  it('prevents reading other users portfolio data', async () => {
    // Expect failure
  });

  it('allows owner to add new bond to their subcollection', async () => {
    // Expect success
  });
});
```
