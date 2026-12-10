# Registration discount replay, release 511

The client can seal a fee-policy edit, an electronic-registration approval and
subsequent receipts into one immutable offline operation. Release 510 replayed
approval against the pre-operation policy, producing the rejection
`أثر التسجيل غير مطابق: discount` (or `freeTuition`) even when the client's
financial documents were consistent.

`SchoolNativeFinancial346.registrationPolicies511` first runs the complete
existing fee-audit validator on a detached image. It validates the chronology
of the entire newly appended audit chain, including changes after approval.
The invoice's creation clock and verified policy ID/version select the policy
state used by the approval replay. Version matching resolves multiple policy
edits in the same millisecond. Later policy changes do not rewrite an earlier
invoice. The original before/after images and operation bytes are never edited.

The ordinary financial validator still runs afterwards. It checks document
origins, vouchers, settlement balances, payment mirrors, journals, actor scope
and open years. No error is converted directly into an ACK. The C# retry
capability adds only the exact `freeTuition` rejection to the existing original-ID
revalidation path for Failed receipts at revision zero.

All fixtures are synthetic. They include 12 positive and 16 negative HTTP
scenarios, plus two focused Node checks for pupil/year isolation. In addition to
normal saves, they exercise new policies, full exemption, merit discounts,
automatic installments, same-clock policy versions, later receipts, missing or
forged audit records, reversed audit clocks, closed years and inactive actors.

Run JavaScript checks:

```sh
node --test Tests/RegistrationDiscount511/discount.test.cjs Tests/RegistrationSync510/*.test.cjs
```

Generate the exact wire scenarios and exercise a new isolated PostgreSQL cluster
with the published candidate and untouched release-510 server:

```sh
node Tests/RegistrationDiscount511/cases.cjs /tmp/registration511-cases.json
python3 Tests/RegistrationDiscount511/http511.py \
  --pg-bin /path/to/postgresql/bin --pg-lib /path/to/postgresql/lib \
  --server /path/to/candidate/SchoolManagement.SyncApi \
  --baseline-server /path/to/untouched510/SchoolManagement.SyncApi \
  --source ServerV2/SchoolManagement.SyncApi \
  --cases /tmp/registration511-cases.json --output /tmp/http511
```

The runner first persists the real 510 rejections, then starts the candidate on
the same isolated database and resends the identical originals. It verifies
same-ID/different-payload rejection, durable ACKs, unchanged hashes, a second
device's exact records, duplicate retries and absence of effects for rejected
operations. It stops only its owned temporary processes. The report is
`HTTP_REGISTRATION511.json`; release acceptance must bind that report to the exact
published binary and source inputs.
