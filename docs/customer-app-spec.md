# Customer App — Spec Reconciliation (Slice 0, 17 Dec 2026)

One page. Where mockups disagreed, this wins. Constants: `src/lib/customer-spec.ts`.

- **Advance:** Rs 70,000 per traveller, system-computed. 50% advance deleted everywhere.
- **Payment reference:** one format `AB-000123`, copy button, amount in words on payment screen.
- **Flow order:** demand (no documents) → quote → documents upload → confirm →
  advance → visa shown (masked proof) → balance → all documents →
  Flight Day Mode until return home.
- **Confirmed** is never shown before advance is verified by bank credit match.
  Screenshot is never proof of payment.
- **Refund:** Option C (capped, itemised deductions; our mistake = service fee
  refunded; no non-refundable ticket/hotel before visa). Option B wording only
  after supplier confirms $80 pass-through in writing.
- **Login:** email + password + email OTP. No SMS OTP, no guest demand.
- **Language:** English only in customer app. Status words: Done / Checking /
  Fix needed (never "REJECTED" alone).
- **Roles:** customer / agent / admin are separate account types
  (`app_profiles`). A customer can never become an agent automatically;
  agent creation requires explicit B2B registration; approved-agent checks
  verify role. Customers never see agent rates.
- **Partial advance:** 48-hour hold, then complete / reduce travellers / refund.
- **Documents:** scans deleted 30 days after return/closure, logged.
- **Money gate:** no app payment collection until company bank account exists.

## RLS cross-role test plan (run on every migration/preview)

Test users: anon, customer A, customer B, pending agent, approved agent
(Royal Wings type), suspended agent, admin.

1. Anon: no select/insert on b2b_agents, b2b_rates, b2b_requests, app_profiles.
2. Customer A: cannot select b2b_rates or b2b_requests; cannot insert into
   b2b_agents as approved/admin; app_profiles insert only own + 'customer';
   cannot update own account_type; cannot read customer B profile.
3. Customer signup metadata with agency fields but account_type='customer'
   (or absent): no b2b_agents row created.
4. Pending/suspended agent: no rates, no request insert.
5. Approved agent: published in-date rates only; own requests only;
   cannot read another agent's requests; cannot change own status/role.
6. Admin: full B2B access as before; own test request still works.
7. Direct API calls (not just UI) for each case above — UI hiding is not security.
8. Storage/realtime: repeat checks for any bucket/channel added in later slices
   before real passport/payment data is allowed.

## Design lock (owner instruction, 17 Dec 2026)
App UI, interface and animation must be exactly as shown in the approved
mockups — customer v3, family v2, admin mockup. Do not change the design
during implementation. Any design change needs owner approval first.
