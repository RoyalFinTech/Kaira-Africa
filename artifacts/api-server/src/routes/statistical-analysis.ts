import { Router, type IRouter } from "express";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, customers, transactions } from "@workspace/db";
import { requireUser, requireBusiness } from "../middlewares/auth";

const router: IRouter = Router();
const MIN_DEMOGRAPHIC_CELL = 5;

function quantile(values: number[], q: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return Number((sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower)).toFixed(4));
}
function describe(values: number[]) {
  const clean = values.filter(Number.isFinite);
  if (!clean.length) return { count: 0, mean: null, median: null, mode: null, min: null, max: null, q1: null, q3: null, varianceSample: null, standardDeviationSample: null };
  const mean = clean.reduce((sum, value) => sum + value, 0) / clean.length;
  const frequencies = new Map<number, number>();
  clean.forEach(value => frequencies.set(value, (frequencies.get(value) ?? 0) + 1));
  const maxFrequency = Math.max(...frequencies.values());
  const modes = [...frequencies].filter(([, count]) => count === maxFrequency).map(([value]) => value);
  const variance = clean.length > 1 ? clean.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (clean.length - 1) : null;
  return { count: clean.length, mean: Number(mean.toFixed(4)), median: quantile(clean, .5), mode: modes.length === clean.length ? null : modes.length === 1 ? modes[0] : null, min: Math.min(...clean), max: Math.max(...clean), q1: quantile(clean, .25), q3: quantile(clean, .75), varianceSample: variance === null ? null : Number(variance.toFixed(4)), standardDeviationSample: variance === null ? null : Number(Math.sqrt(variance).toFixed(4)) };
}
function linearRegression(values: number[]) {
  const n = values.length;
  if (n < 3) return { available: false, reason: "At least three time periods are required for regression.", slope: null, intercept: null, rSquared: null, forecast: [] as number[] };
  const xs = values.map((_, i) => i);
  const xMean = (n - 1) / 2, yMean = values.reduce((a,b)=>a+b,0)/n;
  const xx = xs.reduce((s,x)=>s+(x-xMean)**2,0);
  const xy = xs.reduce((s,x,i)=>s+(x-xMean)*(values[i]-yMean),0);
  const slope = xx ? xy/xx : 0, intercept = yMean-slope*xMean;
  const ssTot = values.reduce((s,y)=>s+(y-yMean)**2,0);
  const ssRes = values.reduce((s,y,i)=>s+(y-(intercept+slope*i))**2,0);
  const rSquared = ssTot === 0 ? null : Math.max(0, Math.min(1, 1-ssRes/ssTot));
  return { available: true, reason: null, slope: Number(slope.toFixed(4)), intercept: Number(intercept.toFixed(4)), rSquared: rSquared === null ? null : Number(rSquared.toFixed(4)), forecast: [1,2,3].map(step => Number(Math.max(0, intercept+slope*(n-1+step)).toFixed(4))) };
}
function correlation(x: number[], y: number[]) {
  if (x.length !== y.length || x.length < 3) return null;
  const mx=x.reduce((a,b)=>a+b,0)/x.length, my=y.reduce((a,b)=>a+b,0)/y.length;
  const numerator=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0);
  const dx=Math.sqrt(x.reduce((s,v)=>s+(v-mx)**2,0)), dy=Math.sqrt(y.reduce((s,v)=>s+(v-my)**2,0));
  return dx && dy ? Number((numerator/(dx*dy)).toFixed(4)) : null;
}

router.get("/analytics/statistical-analysis", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const months = Math.min(36, Math.max(3, Number.parseInt(String(req.query.months ?? "12"), 10) || 12));
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCMonth(since.getUTCMonth() - months + 1);
  const [monthly, demographics, quality] = await Promise.all([
    db.select({
      month: sql<string>`to_char(date_trunc('month', ${transactions.createdAt}), 'YYYY-MM')`,
      currency: transactions.currency,
      amountMinor: sql<number>`coalesce(sum(case when ${transactions.status} = 'completed' and ${transactions.type} = 'payment' then ${transactions.amountMinor} else 0 end), 0)`,
      transactionCount: sql<number>`count(*)`,
      completedCount: sql<number>`count(*) filter (where ${transactions.status} = 'completed')`,
    }).from(transactions).where(and(eq(transactions.businessId,businessId),gte(transactions.createdAt,since))).groupBy(sql`date_trunc('month', ${transactions.createdAt})`,transactions.currency).orderBy(sql`date_trunc('month', ${transactions.createdAt})`),
    db.select({ country: customers.country, city: customers.city, gender: sql<string>`(${customers.profileData}->>'gender')`, occupation: sql<string>`(${customers.profileData}->>'occupation')`, customerType: sql<string>`(${customers.profileData}->>'customerType')`, count: sql<number>`count(*)` }).from(customers).where(eq(customers.businessId,businessId)).groupBy(customers.country,customers.city,sql`(${customers.profileData}->>'gender')`,sql`(${customers.profileData}->>'occupation')`,sql`(${customers.profileData}->>'customerType')`),
    db.select({ total: sql<number>`count(*)`, missingCountry: sql<number>`count(*) filter (where nullif(trim(country),'') is null)`, missingCity: sql<number>`count(*) filter (where nullif(trim(city),'') is null)`, missingEmail: sql<number>`count(*) filter (where nullif(trim(email),'') is null)`, missingPhone: sql<number>`count(*) filter (where nullif(trim(phone),'') is null)`, missingGender: sql<number>`count(*) filter (where nullif(trim(profile_data->>'gender'),'') is null)`, missingOccupation: sql<number>`count(*) filter (where nullif(trim(profile_data->>'occupation'),'') is null)` }).from(customers).where(eq(customers.businessId,businessId)),
  ]);
  const byCurrency = [...new Set(monthly.map(row=>row.currency))].map(currency => {
    const series = monthly.filter(row=>row.currency===currency);
    const amounts = series.map(row=>Number(row.amountMinor)/100);
    const counts = series.map(row=>Number(row.transactionCount));
    return { currency, observedMonths: series.map(row=>row.month), descriptive: describe(amounts), transactionCount: describe(counts), trend: linearRegression(amounts), amountCountCorrelation: correlation(amounts,counts) };
  });
  const total = Number(quality[0]?.total ?? 0);
  const demographicGroups = ["country","city","gender","occupation","customerType"] as const;
  const distributions = Object.fromEntries(demographicGroups.map(field => [field, demographics.reduce((acc,row)=>{
    const value = row[field] || "Not provided";
    const count = Number(row.count);
    if (count < MIN_DEMOGRAPHIC_CELL) return acc;
    acc.push({ value, count });
    return acc;
  }, [] as Array<{value:string;count:number}>)]));
  const q = quality[0];
  const missing = { country:Number(q?.missingCountry??0), city:Number(q?.missingCity??0), email:Number(q?.missingEmail??0), phone:Number(q?.missingPhone??0), gender:Number(q?.missingGender??0), occupation:Number(q?.missingOccupation??0) };
  const completeness = Object.fromEntries(Object.entries(missing).map(([key,value])=>[key,{missing:value,completeRate:total?Number(((total-value)/total*100).toFixed(2)):null}]));
  res.json({ generatedAt:new Date().toISOString(), periodMonths:months, sample:{populationRecords:total, observedRecords:total, samplingMethod:"Existing CRM records; this is a descriptive extract, not a probability sample or census unless the business record set is complete.", samplingWarning:"Results may be affected by missing records, selection bias and non-response. No representativeness claim is made."}, byCurrency, demographics:distributions, privacy:{minimumGroupSize:MIN_DEMOGRAPHIC_CELL,suppressedSmallGroups:true,notice:"Demographic fields are optional. Groups smaller than five are suppressed to reduce re-identification risk."}, dataQuality:{completeness,duplicateEmailCheck:"Not evaluated in this statistical view; use Phase 4 audit and reconciliation.",outlierReview:"Descriptive only; potential outliers require human review.",limitations:["Missing demographic values are not imputed.","No sensitive traits are inferred.","Currency series are analyzed separately.","Forecasts are linear trend projections, not guaranteed outcomes."]} });
});
export default router;
