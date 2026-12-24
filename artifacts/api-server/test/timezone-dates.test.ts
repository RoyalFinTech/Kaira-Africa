import test from "node:test";
import assert from "node:assert/strict";
import { addCalendarDays, localMidnightToUtc, localDateString } from "../src/lib/timezone-dates";
test("Africa/Banjul local midnight maps to UTC midnight",()=>{const value=localMidnightToUtc("2026-12-24","Africa/Banjul");assert.equal(value.toISOString(),"2026-12-24T00:00:00.000Z");assert.equal(localDateString(value,"Africa/Banjul"),"2026-12-24");});
test("calendar day increment handles month and year boundaries",()=>{assert.equal(addCalendarDays("2026-12-31",1),"2027-01-01");});
test("invalid calendar dates are rejected",()=>{assert.throws(()=>localMidnightToUtc("2026-02-30","UTC"),/Invalid calendar date/);});
test("invalid IANA timezones are rejected by Intl",()=>{assert.throws(()=>localMidnightToUtc("2026-01-01","Not/A_Real_Zone"));});
