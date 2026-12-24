import { Router,type IRouter } from "express";
import { createHash } from "node:crypto";
import { z } from "zod";
import { individualsMovingRangeChart } from "../lib/control-charts";
import { localMidnightToUtc, addCalendarDays, localDateString } from "../lib/timezone-dates";
import { and,eq,gte,lt,sql } from "drizzle-orm";
import { db,customers,transactions } from "@workspace/db";
import { requireUser,requireBusiness } from "../middlewares/auth";
import { fromMinorUnits } from "../lib/money";
import { completeMonthlySeries,correlation,describe,linearRegression,outlierBounds,seasonalityDiagnostics } from "../lib/statistics";
const router:IRouter=Router();
const MIN_CELL=5;
function timestampToIso(value:unknown):string|null{if(value==null)return null;const date=value instanceof Date?value:new Date(String(value));return Number.isNaN(date.getTime())?null:date.toISOString();}
router.get("/analytics/statistical-analysis",requireUser,async(req,res)=>{
 const rawMonths=String(req.query.months??"12"),timezone=String(req.query.timezone??"UTC"),currencyFilter=String(req.query.currency??"ALL").toUpperCase();
 if(!/^\d+$/.test(rawMonths)||Number(rawMonths)<3||Number(rawMonths)>36){res.status(400).json({error:"months must be a whole number between 3 and 36."});return;}
 if(!/^(ALL|[A-Z]{3})$/.test(currencyFilter)){res.status(400).json({error:"currency must be ALL or a three-letter currency code."});return;}
 try{new Intl.DateTimeFormat("en",{timeZone:timezone}).format();}catch{res.status(400).json({error:"timezone must be a valid IANA timezone."});return;}
 const businessId=requireBusiness(req),months=Number(rawMonths),today=localDateString(new Date(),timezone);
 const requestedStart=String(req.query.startDate??""),requestedEnd=String(req.query.endDate??"");
 if(Boolean(requestedStart)!==Boolean(requestedEnd)){res.status(400).json({error:"Provide both startDate and endDate, or neither."});return;}
 let startDate=requestedStart,endDate=requestedEnd;
 if(!startDate){endDate=today;const d=new Date(today.slice(0,7)+"-01T00:00:00.000Z");d.setUTCMonth(d.getUTCMonth()-months+1);startDate=d.toISOString().slice(0,10);}
 let start:Date,end:Date;
 try{start=localMidnightToUtc(startDate,timezone);end=localMidnightToUtc(addCalendarDays(endDate,1),timezone);}catch(error){res.status(400).json({error:error instanceof Error?error.message:"Invalid date range."});return;}
 if(start>=end){res.status(400).json({error:"endDate must be on or after startDate."});return;}
 if(end.getTime()-start.getTime()>366*5*24*60*60*1000){res.status(400).json({error:"Statistical analysis date ranges are limited to five years."});return;}
 const endDateInclusive=endDate;
 const timezoneSql=sql.raw("'"+timezone.replace(/'/g,"''")+"'");
 const monthBucket=sql`date_trunc('month', ${transactions.createdAt} AT TIME ZONE ${timezoneSql})`;
 const duplicateEmailGroups=db.select({groupSize:sql<number>`count(*)`.as("group_size")}).from(customers).where(and(eq(customers.businessId,businessId),sql`nullif(trim(${customers.email}),'') is not null`)).groupBy(sql`lower(trim(${customers.email}))`).having(sql`count(*) > 1`).as("duplicate_email_groups");
 const duplicatePhoneGroups=db.select({groupSize:sql<number>`count(*)`.as("group_size")}).from(customers).where(and(eq(customers.businessId,businessId),sql`nullif(regexp_replace(coalesce(${customers.phone},''),'[^0-9]','','g'),'') is not null`)).groupBy(sql`regexp_replace(trim(${customers.phone}),'[^0-9]','','g')`).having(sql`count(*) > 1`).as("duplicate_phone_groups");
 const [monthly,quality,country,city,gender,occupation,customerType,duplicateEmailSummary,duplicatePhoneSummary,invalidEmailSummary]=await Promise.all([
  db.select({month:sql<string>`to_char(${monthBucket},'YYYY-MM')`,currency:transactions.currency,amountMinor:sql<number>`coalesce(sum(${transactions.amountMinor}) filter(where ${transactions.status}='completed' and ${transactions.type}='payment'),0)`,count:sql<number>`count(*) filter(where ${transactions.status}='completed' and ${transactions.type}='payment')`}).from(transactions).where(and(eq(transactions.businessId,businessId),gte(transactions.createdAt,start),lt(transactions.createdAt,end),...(currencyFilter==="ALL"?[]:[eq(transactions.currency,currencyFilter)]))).groupBy(monthBucket,transactions.currency),
  db.select({total:sql<number>`count(*)`,missingCountry:sql<number>`count(*) filter(where nullif(trim(country),'') is null)`,missingCity:sql<number>`count(*) filter(where nullif(trim(city),'') is null)`,missingEmail:sql<number>`count(*) filter(where nullif(trim(email),'') is null)`,missingPhone:sql<number>`count(*) filter(where nullif(trim(phone),'') is null)`,missingGender:sql<number>`count(*) filter(where nullif(trim(profile_data->>'gender'),'') is null)`,missingOccupation:sql<number>`count(*) filter(where nullif(trim(profile_data->>'occupation'),'') is null)`}).from(customers).where(eq(customers.businessId,businessId)),
  db.select({value:customers.country,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(customers.country),
  db.select({value:customers.city,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(customers.city),
  db.select({value:sql<string>`profile_data->>'gender'`,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(sql`profile_data->>'gender'`),
  db.select({value:sql<string>`profile_data->>'occupation'`,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(sql`profile_data->>'occupation'`),
  db.select({value:sql<string>`profile_data->>'customerType'`,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(sql`profile_data->>'customerType'`),
  db.select({records:sql<number>`coalesce(sum(${duplicateEmailGroups.groupSize}),0)`}).from(duplicateEmailGroups),
  db.select({records:sql<number>`coalesce(sum(${duplicatePhoneGroups.groupSize}),0)`}).from(duplicatePhoneGroups),
  db.select({records:sql<number>`count(*) filter(where nullif(trim(${customers.email}),'') is not null and (length(trim(${customers.email}))-length(replace(trim(${customers.email}),'@','')) <> 1 or position('@' in trim(${customers.email})) <= 1 or position('.' in split_part(trim(${customers.email}),'@',2)) = 0 or position(' ' in trim(${customers.email})) > 0))`}).from(customers).where(eq(customers.businessId,businessId))
 ]);
 const [customerSnapshotRows,transactionSnapshotRows]=await Promise.all([
  db.select({records:sql<number>`count(*)`,lastCreatedAt:sql<Date|null>`max(${customers.createdAt})`}).from(customers).where(eq(customers.businessId,businessId)),
  db.select({records:sql<number>`count(*)`,lastCreatedAt:sql<Date|null>`max(${transactions.createdAt})`}).from(transactions).where(eq(transactions.businessId,businessId))
 ]);
 const customerSnapshot={records:Number(customerSnapshotRows[0]?.records??0),lastCreatedAt:timestampToIso(customerSnapshotRows[0]?.lastCreatedAt)};
 const transactionSnapshot={records:Number(transactionSnapshotRows[0]?.records??0),lastCreatedAt:timestampToIso(transactionSnapshotRows[0]?.lastCreatedAt)};
 const seriesStart=new Date(Date.UTC(Number(startDate.slice(0,4)),Number(startDate.slice(5,7))-1,1)),seriesEnd=new Date(Date.UTC(Number(endDateInclusive.slice(0,4)),Number(endDateInclusive.slice(5,7))-1,1));
 const byCurrency=[...new Set(monthly.map(r=>r.currency))].map(currency=>{const raw=monthly.filter(r=>r.currency===currency).map(r=>({month:r.month,amount:fromMinorUnits(Number(r.amountMinor),currency),count:Number(r.count)}));const series=completeMonthlySeries(raw,seriesStart,seriesEnd),amounts=series.map(r=>r.amount),counts=series.map(r=>r.count),bounds=outlierBounds(amounts);return{currency,series,descriptive:describe(amounts),completedPaymentCount:describe(counts),trend:linearRegression(amounts),amountCountCorrelation:correlation(amounts,counts),seasonality:seasonalityDiagnostics(series),outlierReview:{bounds,flaggedMonths:bounds?series.filter(r=>r.amount<bounds.lower||r.amount>bounds.upper).map(r=>r.month):[],note:"Review prompt only; no source observations are removed or modified."}};});
 const total=Number(quality[0]?.total??0),groups={country,city,gender,occupation,customerType},demographics=Object.fromEntries(Object.entries(groups).map(([field,rows])=>[field,rows.filter(r=>Number(r.count)>=MIN_CELL).map(r=>({value:r.value?.trim()||"Not provided",count:Number(r.count)}))]));
 const q=quality[0],missing={country:Number(q?.missingCountry??0),city:Number(q?.missingCity??0),email:Number(q?.missingEmail??0),phone:Number(q?.missingPhone??0),gender:Number(q?.missingGender??0),occupation:Number(q?.missingOccupation??0)},completeness=Object.fromEntries(Object.entries(missing).map(([k,v])=>[k,{missing:v,completeRate:total?Number(((total-v)/total*100).toFixed(2)):null}]));
 const generatedAt=new Date().toISOString();
 const methodology={version:"kaira-statistics-1.4",dateBasis:"IANA timezone local calendar dates",filters:{months,startDate,endDate:endDateInclusive,timezone,currency:currencyFilter,from:start.toISOString(),toExclusive:end.toISOString(),transactionStatus:"completed",transactionType:"payment",demographicMinimumCellSize:MIN_CELL},currencyPolicy:"Analyze each original transaction currency separately; no implicit FX conversion.",descriptiveMethods:"Monthly count, mean, median, mode, quartiles, sample variance and sample standard deviation; non-finite observations excluded.",trendMethod:"Ordinary least-squares linear trend with residual diagnostics and expanding-window one-step backtesting against a last-observation naïve baseline.",forecastMethod:"Three-step linear extrapolation with approximate two-sided 95% prediction intervals using finite-df Student-t critical values; assumptions are not automatically certified.",seasonalityMethod:"Descriptive month-of-year averages and lag-12 correlation; at least 24 monthly observations; not a significance test.",qualityMethods:"Missing-field counts, duplicate normalized contact groups, basic email-shape checks and 1.5×IQR review thresholds; flags never modify source records."};
 const signaturePayload={methodologyVersion:methodology.version,period:methodology.filters,currencyPolicy:methodology.currencyPolicy,customerSnapshot,transactionSnapshot,byCurrency,demographics,completeness,duplicates:{emailRecords:Number(duplicateEmailSummary[0]?.records??0),phoneRecords:Number(duplicatePhoneSummary[0]?.records??0)},invalidEmailRecords:Number(invalidEmailSummary[0]?.records??0)};
 const snapshot={signatureAlgorithm:"SHA-256",signature:createHash("sha256").update(JSON.stringify(signaturePayload)).digest("hex"),signatureScope:"Deterministic signature of aggregate analysis output and source watermarks observed during this request; not an atomic database snapshot or a checksum of individual source rows.",sourceWatermarks:{customerRecords:customerSnapshot,transactionRecords:transactionSnapshot}};
 res.json({generatedAt,methodology,snapshot,periodMonths:months,period:{start:start.toISOString(),end:end.toISOString()},sample:{populationRecords:null,observedRecords:total,samplingFrame:"CRM customer records currently stored for this business",targetPopulationDefined:false,samplingMethod:"Descriptive extract of all CRM customer records currently stored for this business; not a probability sample.",samplingWarning:"The target population is not independently defined. Coverage depends on which customers have been entered; missing records and non-response may bias results. Representativeness is not claimed."},byCurrency,demographics,privacy:{minimumGroupSize:MIN_CELL,suppressedSmallGroups:true,notice:"Dimensions are grouped independently; cells smaller than five are suppressed."},dataQuality:{completeness,duplicates:{emailRecords:Number(duplicateEmailSummary[0]?.records??0),phoneRecords:Number(duplicatePhoneSummary[0]?.records??0)},invalid:{emailRecords:Number(invalidEmailSummary[0]?.records??0)},limitations:["Missing demographic values are not imputed.","No sensitive traits are inferred.","Currency series are analyzed separately; no FX rate is applied.","Zero-activity months are included.","Forecasts are linear projections with approximate prediction intervals; residual normality and independence assumptions are not automatically certified."]}});
});

router.post("/analytics/control-chart", requireUser, async (req, res) => {
 const schema = z.object({ observations: z.array(z.object({ label: z.string().trim().min(1).max(80), value: z.number().finite() })).min(8).max(500) });
 const parsed = schema.safeParse(req.body);
 if (!parsed.success) { res.status(400).json({ error: "Provide between 8 and 500 labelled numeric observations.", details: parsed.error.flatten() }); return; }
 try { res.json(individualsMovingRangeChart(parsed.data.observations)); }
 catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Control chart calculation failed." }); }
});

export default router;
