import test from "node:test";import {strict as assert} from "node:assert";import {redactAnalyticsUrl} from "../../lib/analytics-privacy";
test("analytics accepts only static same-origin routes without query or fragment",()=>{
 const origin="https://example.com";
 assert.equal(redactAnalyticsUrl("/transactions?account=private#secret",origin),origin+"/transactions");
 assert.equal(redactAnalyticsUrl("/accounts/private-id",origin),null);
 assert.equal(redactAnalyticsUrl("https://other.example/transactions",origin),null);
 assert.equal(redactAnalyticsUrl("/api/secret",origin),null);
});
