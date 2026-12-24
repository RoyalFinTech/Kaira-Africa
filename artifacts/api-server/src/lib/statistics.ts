export type DescriptiveStatistics = {
  count: number; mean: number | null; median: number | null; mode: number | null;
  min: number | null; max: number | null; q1: number | null; q3: number | null;
  varianceSample: number | null; standardDeviationSample: number | null;
};

export function quantile(values: number[], q: number): number | null {
  if (!values.length || !Number.isFinite(q) || q < 0 || q > 1) return null;
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position), upper = Math.ceil(position);
  return Number((sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower)).toFixed(4));
}

export function describe(values: number[]): DescriptiveStatistics {
  const clean = values.filter(Number.isFinite);
  if (!clean.length) return { count: 0, mean: null, median: null, mode: null, min: null, max: null, q1: null, q3: null, varianceSample: null, standardDeviationSample: null };
  const mean = clean.reduce((sum, value) => sum + value, 0) / clean.length;
  const frequencies = new Map<number, number>();
  clean.forEach(value => frequencies.set(value, (frequencies.get(value) ?? 0) + 1));
  const highest = Math.max(...frequencies.values());
  const modes = [...frequencies].filter(([, count]) => count === highest).map(([value]) => value);
  const variance = clean.length > 1 ? clean.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (clean.length - 1) : null;
  return { count: clean.length, mean: Number(mean.toFixed(4)), median: quantile(clean, .5), mode: modes.length === 1 && highest > 1 ? modes[0] : null, min: Math.min(...clean), max: Math.max(...clean), q1: quantile(clean, .25), q3: quantile(clean, .75), varianceSample: variance === null ? null : Number(variance.toFixed(4)), standardDeviationSample: variance === null ? null : Number(Math.sqrt(variance).toFixed(4)) };
}

export function correlation(x: number[], y: number[]): number | null {
  if (x.length !== y.length || x.length < 3 || x.some(v => !Number.isFinite(v)) || y.some(v => !Number.isFinite(v))) return null;
  const mx = x.reduce((a,b)=>a+b,0)/x.length, my = y.reduce((a,b)=>a+b,0)/y.length;
  const numerator = x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0);
  const dx = Math.sqrt(x.reduce((s,v)=>s+(v-mx)**2,0)), dy = Math.sqrt(y.reduce((s,v)=>s+(v-my)**2,0));
  return dx && dy ? Number((numerator/(dx*dy)).toFixed(4)) : null;
}

export function linearRegression(values: number[]) {
  const clean = values.filter(Number.isFinite), n = clean.length;
  if (n < 3) return { available: false, reason: "At least three complete monthly observations are required.", slope: null, intercept: null, rSquared: null, residualStandardError: null, forecast: [] as Array<{periodsAhead:number;value:number;lower95:number|null;upper95:number|null}> };
  const xMean = (n-1)/2, yMean = clean.reduce((a,b)=>a+b,0)/n;
  const sxx = clean.reduce((s,_,i)=>s+(i-xMean)**2,0);
  const slope = clean.reduce((s,y,i)=>s+(i-xMean)*(y-yMean),0)/sxx, intercept = yMean-slope*xMean;
  const residuals = clean.map((y,i)=>y-(intercept+slope*i));
  const ssRes = residuals.reduce((s,r)=>s+r*r,0), ssTot = clean.reduce((s,y)=>s+(y-yMean)**2,0);
  const residualStandardError = n > 2 ? Math.sqrt(ssRes/(n-2)) : null;
  const rSquared = ssTot > 0 ? Math.max(0,Math.min(1,1-ssRes/ssTot)) : null;
  // Approximate 95% prediction intervals using a conservative t critical value for small samples.
  const tCritical = n <= 5 ? 3.182 : n <= 10 ? 2.306 : 1.96;
  const forecast = [1,2,3].map(step => {
    const x = n-1+step, value = Math.max(0,intercept+slope*x);
    const se = residualStandardError === null ? null : residualStandardError*Math.sqrt(1+1/n+((x-xMean)**2/sxx));
    const margin = se === null ? null : tCritical*se;
    return {periodsAhead:step,value:Number(value.toFixed(4)),lower95:margin===null?null:Number(Math.max(0,value-margin).toFixed(4)),upper95:margin===null?null:Number((value+margin).toFixed(4))};
  });
  return { available:true, reason:null, slope:Number(slope.toFixed(4)), intercept:Number(intercept.toFixed(4)), rSquared:rSquared===null?null:Number(rSquared.toFixed(4)), residualStandardError:residualStandardError===null?null:Number(residualStandardError.toFixed(4)), forecast };
}

export function completeMonthlySeries(rows: Array<{month:string;amount:number;count:number}>, start: Date, end: Date) {
  const byMonth = new Map(rows.map(row=>[row.month,row]));
  const result:Array<{month:string;amount:number;count:number}> = [];
  const cursor = new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),1));
  const last = new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth(),1));
  while(cursor<=last) {
    const month = cursor.toISOString().slice(0,7), row = byMonth.get(month);
    result.push({month,amount:row?.amount??0,count:row?.count??0});
    cursor.setUTCMonth(cursor.getUTCMonth()+1);
  }
  return result;
}

export function outlierBounds(values:number[]) {
  const q1=quantile(values,.25), q3=quantile(values,.75);
  if(q1===null||q3===null) return null;
  const spread=q3-q1;
  return {lower:Number((q1-1.5*spread).toFixed(4)),upper:Number((q3+1.5*spread).toFixed(4)),method:"1.5×IQR review rule"};
}
