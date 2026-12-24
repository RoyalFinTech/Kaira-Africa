import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import type { Server } from "node:http";
import { after, test } from "node:test";
import express from "express";
import { eq } from "drizzle-orm";
import { businesses,customers,db,pool,transactions,users } from "@workspace/db";
import statisticalAnalysisRouter from "../src/routes/statistical-analysis";
import { errorHandler } from "../src/middlewares/error-handler";
import { generateSessionToken,hashToken } from "../src/lib/tokens";
import { createUserSession } from "../src/repositories/sessions";
import { createBusinessForUser } from "../src/repositories/businesses";

const enabled=process.env.KAIRA_DB_INTEGRATION_TESTS==="true";
const userIds:string[]=[];
let server:Server|null=null;
let baseUrl="";
function phoneNumber(){return `87${randomInt(1_000_000,9_999_999)}`;}
async function makeOwner(){
 const [user]=await db.insert(users).values({phoneCountryCode:"+220",phoneNumber:phoneNumber(),role:"owner"}).returning({id:users.id});
 userIds.push(user.id);
 const business=await createBusinessForUser(user.id,{name:`CI statistical analysis ${randomInt(100_000,999_999)}`,type:"small_business",industry:"retail",country:"The Gambia",city:"Banjul"});
 const token=generateSessionToken("usr");
 await createUserSession({userId:user.id,tokenHash:hashToken(token),expiresAt:new Date(Date.now()+60*60*1000),userAgent:"kaira-statistical-analysis-ci",ipAddress:"127.0.0.1"});
 return{user,business,token};
}
async function startServer(){
 const app=express();app.use(express.json());app.use("/api",statisticalAnalysisRouter);app.use(errorHandler);
 server=app.listen(0,"127.0.0.1");
 await new Promise<void>((resolve,reject)=>{server!.once("listening",resolve);server!.once("error",reject);});
 const address=server.address();assert.ok(address&&typeof address!=="string");baseUrl=`http://127.0.0.1:${address.port}`;
}
async function request(path:string,token?:string){
 return fetch(`${baseUrl}${path}`,{headers:{Accept:"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},signal:AbortSignal.timeout(10_000)});
}
after(async()=>{
 try{
  if(server)await new Promise<void>((resolve,reject)=>server!.close(error=>error?reject(error):resolve()));
  for(const userId of userIds)await db.update(users).set({businessId:null}).where(eq(users.id,userId));
  for(const userId of userIds)await db.delete(businesses).where(eq(businesses.ownerId,userId));
  for(const userId of userIds)await db.delete(users).where(eq(users.id,userId));
 }finally{await pool.end();}
});

test("statistical analysis enforces auth, tenant isolation, UTC period and small-cell suppression",{skip:!enabled},async()=>{
 const owner=await makeOwner(),outsider=await makeOwner();
 const duplicateEmail=`duplicate-${owner.business.id}@example.com`,duplicatePhone=`+220${phoneNumber()}`;
 const ownCustomers=Array.from({length:9},(_,i)=>({businessId:owner.business.id,firstName:"CI",lastName:`Customer ${i}`,email:i<2?duplicateEmail:i===2?"not-an-email":`customer${i}-${owner.business.id}@example.com`,phone:i<2?duplicatePhone:`+220${phoneNumber()}`,country:"The Gambia",city:"Banjul",profileData:{gender:i<4?"female":"male",occupation:"Retail"}}));
 const outsiderEmail=`outsider-${outsider.business.id}@example.com`,outsiderPhone=`+234${phoneNumber()}`;
 const otherCustomers=Array.from({length:8},(_,i)=>({businessId:outsider.business.id,firstName:"Other",lastName:`Customer ${i}`,email:outsiderEmail,phone:outsiderPhone,profileData:{gender:"outsider"}}));
 await db.insert(customers).values([...ownCustomers,...otherCustomers]);
 const now=new Date();
 const ownTransactions=Array.from({length:6},(_,i)=>{
  const createdAt=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,15,12));
  return{businessId:owner.business.id,reference:`CI-STAT-${owner.business.id.slice(0,8)}-${i}`,amountMinor:(i+1)*10_000,currency:"GMD",type:"payment" as const,status:"completed" as const,createdAt,completedAt:createdAt};
 });
 const otherDate=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),10,12));
 await db.insert(transactions).values([...ownTransactions,
  {businessId:owner.business.id,reference:`CI-STAT-PENDING-${owner.business.id.slice(0,8)}`,amountMinor:999_999,currency:"GMD",type:"payment",status:"pending",createdAt:otherDate},
  {businessId:outsider.business.id,reference:`CI-STAT-OTHER-${outsider.business.id.slice(0,8)}`,amountMinor:888_888,currency:"USD",type:"payment",status:"completed",createdAt:otherDate,completedAt:otherDate}
 ]);
 await startServer();
 const anonymous=await request("/api/analytics/statistical-analysis");assert.equal(anonymous.status,401);await anonymous.body?.cancel();
 const malformed=await request("/api/analytics/statistical-analysis?months=12abc",owner.token);assert.equal(malformed.status,400);await malformed.body?.cancel();
 const response=await request("/api/analytics/statistical-analysis?months=6",owner.token);assert.equal(response.status,200);
 const result=await response.json() as {generatedAt:string;methodology:{version:string;dateBasis:string;currencyPolicy:string;filters:{transactionStatus:string;transactionType:string}};snapshot:{signatureAlgorithm:string;signature:string;signatureScope:string;sourceWatermarks:{customerRecords:{records:number;lastCreatedAt:string|null};transactionRecords:{records:number;lastCreatedAt:string|null}}};sample:{populationRecords:number|null;observedRecords:number;targetPopulationDefined:boolean};byCurrency:Array<{currency:string;series:Array<{amount:number;count:number}>}>;demographics:{gender:Array<{value:string;count:number}>};privacy:{minimumGroupSize:number};dataQuality:{duplicates:{emailRecords:number;phoneRecords:number};invalid:{emailRecords:number}}};
 assert.ok(Number.isFinite(Date.parse(result.generatedAt)));assert.equal(result.methodology.version,"kaira-statistics-1.4");assert.equal(result.methodology.dateBasis,"IANA timezone local calendar dates");assert.equal(result.methodology.filters.transactionStatus,"completed");assert.equal(result.methodology.filters.transactionType,"payment");assert.match(result.snapshot.signature,/^[a-f0-9]{64}$/);assert.equal(result.snapshot.signatureAlgorithm,"SHA-256");assert.match(result.snapshot.signatureScope,/not an atomic database snapshot or a checksum of individual source rows/);assert.equal(result.snapshot.sourceWatermarks.customerRecords.records,9);assert.equal(result.snapshot.sourceWatermarks.transactionRecords.records,7);assert.equal(result.sample.populationRecords,null);assert.equal(result.sample.observedRecords,9);assert.equal(result.sample.targetPopulationDefined,false);assert.equal(result.dataQuality.duplicates.emailRecords,2);assert.equal(result.dataQuality.duplicates.phoneRecords,2);assert.equal(result.dataQuality.invalid.emailRecords,1);
 assert.equal(result.privacy.minimumGroupSize,5);assert.deepEqual(result.demographics.gender,[{value:"male",count:5}]);
 assert.equal(result.byCurrency.length,1);assert.equal(result.byCurrency[0]?.currency,"GMD");assert.equal(result.byCurrency[0]?.series.length,6);
 assert.equal(result.byCurrency[0]?.series.reduce((sum,row)=>sum+row.count,0),6);
 assert.equal(result.byCurrency[0]?.series.reduce((sum,row)=>sum+row.amount,0),2100);
});
