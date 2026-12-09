import assert from "node:assert/strict"
import { checkSlip, compareAccount, compareAmount, toReading } from "../src/lib/lab/slip-check"

const OURS = "105052455944"
const base = { isPaymentProof: true, amount: 40000, accountNumber: "105052455944", accountName: "R A R K Ranasinghe", bank: "Sampath Bank", date: "2026-12-07", reference: "Media Lab Fundraiser", legibility: "clear" as const }

// account
assert.equal(compareAccount("1050 5245 5944", OURS), "match")
assert.equal(compareAccount("105-052-455-944", OURS), "match")
assert.equal(compareAccount("105052455945", OURS), "mismatch")
assert.equal(compareAccount("10505245594", OURS), "mismatch")
assert.equal(compareAccount("XXXXXXXX5944", OURS), "match")
assert.equal(compareAccount("1050****5944", OURS), "match")
assert.equal(compareAccount("****5945", OURS), "mismatch")
assert.equal(compareAccount("*****944", OURS), "unclear")
assert.equal(compareAccount(null, OURS), "unclear")
// amount
assert.equal(compareAmount(40000, 40000), "match")
assert.equal(compareAmount(40000.0, 40000), "match")
assert.equal(compareAmount(4000, 40000), "mismatch")
assert.equal(compareAmount(null, 40000), "unclear")
// verdicts
assert.equal(checkSlip(base, 40000, OURS).verdict, "verified")
assert.equal(checkSlip(base, 4000, OURS).verdict, "mismatch")
assert.equal(checkSlip({ ...base, accountNumber: "200012345678" }, 40000, OURS).verdict, "mismatch")
assert.equal(checkSlip({ ...base, accountNumber: null }, 40000, OURS).verdict, "review")
assert.equal(checkSlip({ ...base, legibility: "unreadable", amount: null, accountNumber: null }, 40000, OURS).verdict, "review")
assert.equal(checkSlip({ ...base, isPaymentProof: false }, 40000, OURS).verdict, "mismatch")
assert.equal(checkSlip(null, 40000, OURS).verdict, "review")
// coercion
assert.deepEqual(toReading({ ...base, amount: "Rs. 40,000.00", date: "07/12/2026" })?.amount, 40000)
assert.equal(toReading({ ...base, date: "07/12/2026" })?.date, null)
assert.equal(toReading("nonsense"), null)
console.log("slip-check: all tests passed")
