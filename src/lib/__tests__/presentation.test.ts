import {test} from "node:test";
import assert from "node:assert/strict";
import {paginationState,DEFAULT_PAGE_SIZE,PAGE_SIZE_OPTIONS} from "../pagination";
import {formatLedgerDate} from "../display-date";

test("main table pagination defaults to 25 with consistent options",()=>{
 assert.equal(DEFAULT_PAGE_SIZE,25);
 assert.deepEqual(PAGE_SIZE_OPTIONS,[25,50,100]);
 assert.deepEqual(paginationState(63,0,25),{size:25,total:63,last:2,current:0,sizes:[25,50,100],first:1,end:25});
});
test("pagination clamps the last page after filtering and handles empty lists",()=>{
 const final=paginationState(26,9,25);
 assert.equal(final.current,1);
 assert.equal(final.first,26);
 assert.equal(final.end,26);
 const empty=paginationState(0,9,25);
 assert.equal(empty.first,0);
 assert.equal(empty.end,0);
 assert.equal(empty.current,0);
});
test("history pagination can retain an explicit 10-row size",()=>{
 const state=paginationState(23,1,10);
 assert.equal(state.first,11);
 assert.equal(state.end,20);
 assert.deepEqual(state.sizes,[10,25,50,100]);
});
test("date-only display preserves the calendar date and does not normalize invalid dates",()=>{
 const expected=new Date(2027,0,1,12).toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric"});
 assert.equal(formatLedgerDate("2027-01-01"),expected);
 assert.equal(formatLedgerDate("2027-02-30"),"2027-02-30");
 assert.equal(formatLedgerDate(null),"—");
 assert.equal(formatLedgerDate("unknown"),"unknown");
});
