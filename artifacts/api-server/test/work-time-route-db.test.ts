import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import { businesses, db, pool, users, workTimeEntries } from "@workspace/db";
import workTimeRouter from "../src/routes/work-time";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken, hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const databaseAcceptanceEnabled = process.env.KAIRA_DB_INTEGRATION_TESTS === "true";
const testUserIds: string[] = [];
let server: Server | null = null;
let baseUrl = "";

async function createUser() {
  const [user] = await db.insert(users).values({
    phoneCountryCode: "+220", phoneNumber: `87${randomInt(1_000_000,9_999_999)}`, role: "owner",
  }).returning({ id: users.id });
  testUserIds.push(user.id);
  return user;
}
async function createSession(userId: string) {
  const token = generateSessionToken("usr");
  await createUserSession({ userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now()+3600000), userAgent: "kaira-presence-ci", ipAddress: "127.0.0.1" });
  return token;
}
async function startServer() {
  const app=express(); app.use(express.json()); app.use("/api",workTimeRouter); app.use(errorHandler);
  server=app.listen(0,"127.0.0.1");
  await new Promise<void>((resolve,reject)=>{server!.once("listening",resolve);server!.once("error",reject);});
  const address=server.address(); assert.ok(address&&typeof address!=="string"); baseUrl=`http://127.0.0.1:${address.port}`;
}
async function request(method:"GET"|"POST",path:string,token:string,body?:unknown) {
  return fetch(baseUrl+path,{method,headers:{Accept:"application/json",Authorization:`Bearer ${token}`,...(body!==undefined?{"Content-Type":"application/json"}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(5000)});
}
after(async()=>{
  try{
    if(server) await new Promise<void>((resolve,reject)=>server!.close(error=>error?reject(error):resolve()));
    for(const id of testUserIds) await db.update(users).set({businessId:null}).where(eq(users.id,id));
    for(const id of testUserIds) await db.delete(businesses).where(eq(businesses.ownerId,id));
    for(const id of testUserIds) await db.delete(users).where(eq(users.id,id));
  }finally{await pool.end();}
});

test("work-time routes accumulate only short visible heartbeats and pause cleanly",{
  skip:!databaseAcceptanceEnabled,
},async()=>{
  const owner=await createUser();
  const business=await createBusinessForUser(owner.id,{name:`CI presence ${randomInt(100000,999999)}`,type:"small_business",industry:"services",country:"The Gambia",city:"Banjul"});
  const token=await createSession(owner.id);
  await startServer();
  const started=await request("POST","/api/work/time-entries/start",token,{note:"CI visible session"});
  assert.equal(started.status,201);
  const entry=await started.json() as {id:string;onlineSeconds:number};
  assert.equal(entry.onlineSeconds,0);

  await db.update(workTimeEntries).set({lastHeartbeatAt:new Date(Date.now()-15_000)}).where(eq(workTimeEntries.id,entry.id));
  const heartbeat=await request("POST",`/api/work/time-entries/${entry.id}/heartbeat`,token);
  assert.equal(heartbeat.status,200);
  const first=await heartbeat.json() as {onlineSeconds:number};
  assert.equal(first.onlineSeconds,15);

  await db.update(workTimeEntries).set({lastHeartbeatAt:new Date(Date.now()-21_000)}).where(eq(workTimeEntries.id,entry.id));
  const gap=await request("POST",`/api/work/time-entries/${entry.id}/heartbeat`,token);
  assert.equal(gap.status,200);
  const afterGap=await gap.json() as {onlineSeconds:number};
  assert.equal(afterGap.onlineSeconds,15,"long gaps must not count as online time");

  await db.update(workTimeEntries).set({lastHeartbeatAt:new Date(Date.now()-15_000)}).where(eq(workTimeEntries.id,entry.id));
  const paused=await request("POST",`/api/work/time-entries/${entry.id}/pause`,token);
  assert.equal(paused.status,200);
  const pausedEntry=await paused.json() as {onlineSeconds:number;lastHeartbeatAt:string|null};
  assert.equal(pausedEntry.onlineSeconds,30);
  assert.equal(pausedEntry.lastHeartbeatAt,null);

  const current=await request("GET","/api/work/time-entries/current",token);
  const currentBody=await current.json() as {entry:{onlineSeconds:number}|null};
  assert.equal(currentBody.entry?.onlineSeconds,30);

  const stopped=await request("POST",`/api/work/time-entries/${entry.id}/stop`,token);
  assert.equal(stopped.status,200);
  await stopped.body?.cancel();
});
