import { strict as assert } from "node:assert";
import test from "node:test";
import { addSubscriptionBillingPeriod } from "../subscription";

test("subscription billing dates preserve month ends",()=>{
 assert.equal(addSubscriptionBillingPeriod("2026-01-31","monthly"),"2026-02-28");
 assert.equal(addSubscriptionBillingPeriod("2026-01-31","quarterly"),"2026-04-30");
 assert.equal(addSubscriptionBillingPeriod("2026-01-31","yearly"),"2027-01-31");
 assert.equal(addSubscriptionBillingPeriod("2026-01-01","weekly"),"2026-01-08");
});

test("explicit billing anchors survive short months and leap years",()=>{
 assert.equal(addSubscriptionBillingPeriod("2026-02-28","monthly",31),"2026-03-31");
 assert.equal(addSubscriptionBillingPeriod("2026-02-28","monthly",30),"2026-03-30");
 assert.equal(addSubscriptionBillingPeriod("2028-02-29","yearly",31),"2029-02-28");
 assert.equal(addSubscriptionBillingPeriod("2026-04-30","quarterly",31),"2026-07-31");
});
