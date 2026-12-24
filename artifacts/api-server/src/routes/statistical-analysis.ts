import { Router, type IRouter } from "express";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, customers, transactions } from "@workspace/db";
import { requireUser, requireBusiness } from "../middlewares/auth";
import { fromMinorUnits } from "../lib/money";
import { completeMonthlySeries, correlation, describe, linearRegression, outlierBounds } from "../lib/statistics";

const router: IRouter = Router();
const MIN_DEMOGRAPHIC_CELL = 5;

router.get("/analytics/statistical-analysis", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const months = Math.min(36, Math.max(3, Number.parseInt(String(req.query.months ?? "12"), 10) || 12));
  const end = new Date();
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - months + 1, 1));
  const since = start;
  const [monthly, quality, country, city, gender, occupation, customerType] = await Promise.all([
    db.select({
      month: sql<string>`to_char(date_trunc('month', ${transactions.createdAt}), 'YYYY-MM')`,
      currency: transactions.currency,
      amountMinor: sql<number>`coalesce(sum(${transactions.amountMinor}) filter (where ${transactions.status} = 'completed' and ${transactions.type} = 'payment'), 0)`,
      completedPaymentCount: sql<number>`count(*) filter (where ${transactions.status} = 'completed' and ${transactions.type} = 'payment')`,
    }).from(transactions).where(and(eq(transactions.businessId,businessId),gte(transactions.createdAt,since))).groupBy(sql`date_trunc('month', ${transactions.createdAt})`,transactions.currency).orderBy(sql`date_trunc('month', ${transactions.createdAt})`),
    db.select({
      total:sql<number>`count(*)`,
      missingCountry:sql<number>`count(*) filter (where nullif(trim(country),'') is null)`,
      missingCity:sql<number>`count(*) filter (where nullif(trim(city),'') is null)`,
      missingEmail:sql<number>`count(*) filter (where nullif(trim(email),'') is null)`,
      missingPhone:sql<number>`count(*) filter (where nullif(trim(phone),'') is null)`,
      missingGender:sql<number>`count(*) filter (where nullif(trim(profile_data->>'gender'),'') is null)`,
      missingOccupation:sql<number>`count(*) filter (where nullif(trim(profile_data->>'occupation'),'') is null)`,
    }).from(customers).where(eq(customers.businessId,businessId)),
    db.select({value:customers.country,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(customers.country),
    db.select({value:customers.city,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(customers.city),
    db.select({value:sql<string>`profile_data->>'gender'`,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(sql`profile_data->>'gender'`),
    db.select({value:sql<string>`profile_data->>'occupation'`,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(sql`profile_data->>'occupation'`),
    db.select({value:sql<string>`profile_data->>'customerType'`,count:sql<number>`count(*)`}).from(customers).where(eq(customers.businessId,businessId)).groupBy(sql`profile_data->>'customerType'`),
  ]);

  const currencies = [...new Set(monthly.map(row=>row.currency))];
  const byCurrency = currencies.map(currency => {
    const raw = monthly.filter(row=>row.currency===currency).map(row=>({month:row.month,amount:fromMinorUnits(Number(row.amountMinor),currency),count:Number(row.completedPaymentCount)}));
    const series = completeMonthlySeries(raw,start,end);
    const amounts=series.map(row=>row.amount), counts=series.map(row=>row.count);
    return {currency,series,descriptive:describe(amounts),completedPaymentCount:describe(counts),trend:linearRegression(amounts),amountCountCorrelation:correlation(amounts,counts),outlierReview:{bounds:outlierBounds(amounts),flaggedMonths:series.filter(row=>{const b=outlierBounds(amounts);return b!==null&&(row.amount<b.lower||row.amount>b.upper)}).map(row=>row.month),note:"IQR flags are review prompts only; no observations are removed or changed."}};
  });
  const total=Number(quality[0]?.total??0);
  const rawGroups={country,city,gender,occupation,customerType};
  const distributions=Object.fromEntries(Object.entries(rawGroups).map(([field,rows])=>[field,rows.filter(row=>Number(row.count)>=MIN_DEMOGRAPHIC_CELL).map(row=>({value:row.value?.trim()||"Not provided",count:Number(row.count)}))]));
  const q=quality[0];
  const missing={country:Number(q?.missingCountry??0),city:Number(q?.missingCity??0),email:Number(q?.missingEmail??0),phone:Number(q?.missingPhone??0),gender:Number(q?.missingGender??0),occupation:Number(q?.missingOccupation??0)};
  const completeness=Object.fromEntries(Object.entries(missing).map(([key,value])=>[key,{missing:value,completeRate:total?Number(((total-value)/total*100).toFixed(2)):null}]));
  res.json({
    generatedAt:new Date().toISOString(),periodMonths:months,period:{start:since.toISOString(),end:end.toISOString()},
    sample:{populationRecords:total,observedRecords:total,samplingMethod:"All CRM customer records currently stored for this business; descriptive database extract, not a probability sample.",samplingWarning:"Coverage depends on which customers have been entered. Missing records and non-response may bias results; representativeness is not claimed."},
    byCurrency,demographics:distributions,
    privacy:{minimumGroupSize:MIN_DEMOGRAPHIC_CELL,suppressedSmallGroups:true,notice:"Each dimension is grouped independently. Groups smaller than five are suppressed."},
    dataQuality:{completeness,duplicateEmailCheck:"Not evaluated in this statistical view; scheduled for Phase 4.",outlierReview:"1.5×IQR flags are prompts for human review and do not alter or exclude source records.",limitations:["Missing demographic values are not imputed.","No sensitive traits are inferred.","Currency series are analyzed separately.","Zero-activity months are included in time-series calculations.","Forecasts are linear projections with approximate prediction intervals, not guaranteed outcomes."]}
  });
});
export default router;
