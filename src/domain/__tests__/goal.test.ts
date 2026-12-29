import assert from "node:assert/strict";
import test from "node:test";
import { calculateGoalSavedAmount } from "../goal";

test("goal saved amount includes separately recorded contributions", () => {
  assert.equal(calculateGoalSavedAmount(1500, [{ amount: 250 }, { amount: 750 }]), 2500);
});

test("goal saved amount supports goals without contributions", () => {
  assert.equal(calculateGoalSavedAmount(1500, []), 1500);
});

test("actual savings count only live contributions through the cutoff",()=>{
 assert.equal(calculateGoalSavedAmount(0.1,[{amount:0.2,contributed_at:"2026-12-10"},{amount:10,contributed_at:"2026-12-11"},{amount:20,contributed_at:"2026-12-01",deletedAt:"2026-12-02"}],"PHP","2026-12-10"),0.3);
});
