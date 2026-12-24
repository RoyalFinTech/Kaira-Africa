export function quantile(values:number[],q:number):number|null{
 if(!Number.isFinite(q)||q<0||q>1)return null;
 const a=values.filter(Number.isFinite).sort((x,y)=>x-y);
 if(!a.length)return null;
 const p=(a.length-1)*q,l=Math.floor(p),u=Math.ceil(p);
 return Number((a[l]+(a[u]-a[l])*(p-l)).toFixed(4));
}
export function describe(values:number[]){
 const a=values.filter(Number.isFinite);
 if(!a.length)return{count:0,mean:null,median:null,mode:null,min:null,max:null,q1:null,q3:null,varianceSample:null,standardDeviationSample:null};
 const mean=a.reduce((s,v)=>s+v,0)/a.length,freq=new Map<number,number>();
 a.forEach(v=>freq.set(v,(freq.get(v)||0)+1));
 const top=Math.max(...freq.values()),modes=[...freq].filter(([,n])=>n===top);
 const variance=a.length>1?a.reduce((s,v)=>s+(v-mean)**2,0)/(a.length-1):null;
 return{count:a.length,mean:Number(mean.toFixed(4)),median:quantile(a,.5),mode:top>1&&modes.length===1?modes[0][0]:null,min:Math.min(...a),max:Math.max(...a),q1:quantile(a,.25),q3:quantile(a,.75),varianceSample:variance===null?null:Number(variance.toFixed(4)),standardDeviationSample:variance===null?null:Number(Math.sqrt(variance).toFixed(4))};
}
/** Pearson correlation using pairwise-complete observations; non-finite pairs are omitted together. */
export function correlation(x:number[],y:number[]){
 if(x.length!==y.length)return null;
 const pairs=x.flatMap((v,i)=>Number.isFinite(v)&&Number.isFinite(y[i])?[[v,y[i]] as const]:[]);
 if(pairs.length<3)return null;
 const mx=pairs.reduce((s,p)=>s+p[0],0)/pairs.length,my=pairs.reduce((s,p)=>s+p[1],0)/pairs.length;
 const n=pairs.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0),dx=Math.sqrt(pairs.reduce((s,p)=>s+(p[0]-mx)**2,0)),dy=Math.sqrt(pairs.reduce((s,p)=>s+(p[1]-my)**2,0));
 return dx&&dy?Number((n/(dx*dy)).toFixed(4)):null;
}
const MONTH_NAMES=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"] as const;
/** Descriptive annual-cycle diagnostics; not a seasonal significance test. */
export function seasonalityDiagnostics(series:Array<{month:string;amount:number}>){
 const clean=series.filter(row=>{const parts=row.month.split("-");const year=Number(parts[0]),month=Number(parts[1]);return parts.length===2&&parts[0]?.length===4&&parts[1]?.length===2&&Number.isInteger(year)&&month>=1&&month<=12&&Number.isFinite(row.amount);});
 if(clean.length<24)return{available:false,reason:"At least 24 consecutive monthly observations are required to compare two annual cycles.",observations:clean.length,lag12Correlation:null,seasonalAmplitude:null,seasonalAmplitudePercentOfMean:null,monthlyAverages:[] as Array<{month:string;monthNumber:number;average:number;observations:number}>,note:"Descriptive screening only; no seasonal effect is inferred from fewer than two full years."};
 const buckets=Array.from({length:12},()=>[] as number[]);
 for(const row of clean){const month=Number(row.month.slice(5,7));buckets[month-1].push(row.amount);}
 const monthlyAverages=buckets.map((values,index)=>({month:MONTH_NAMES[index],monthNumber:index+1,average:Number((values.reduce((sum,value)=>sum+value,0)/values.length).toFixed(4)),observations:values.length}));
 const averages=monthlyAverages.map(row=>row.average),overallMean=clean.reduce((sum,row)=>sum+row.amount,0)/clean.length;
 const seasonalAmplitude=Math.max(...averages)-Math.min(...averages);
 return{available:true,reason:null,observations:clean.length,lag12Correlation:correlation(clean.slice(12).map(row=>row.amount),clean.slice(0,-12).map(row=>row.amount)),seasonalAmplitude:Number(seasonalAmplitude.toFixed(4)),seasonalAmplitudePercentOfMean:overallMean>0?Number((seasonalAmplitude/overallMean*100).toFixed(2)):null,monthlyAverages,note:"Month-of-year averages and lag-12 correlation are descriptive screening diagnostics, not a hypothesis test or proof of seasonality."};
}
export function completeMonthlySeries(rows:Array<{month:string;amount:number;count:number}>,start:Date,end:Date){
 const map=new Map(rows.map(r=>[r.month,r])),out:Array<{month:string;amount:number;count:number}>=[];
 const d=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),1)),last=new Date(Date.UTC(end.getUTCFullYear(),end.getUTCMonth(),1));
 while(d<=last){const month=d.toISOString().slice(0,7),r=map.get(month);out.push({month,amount:r?.amount??0,count:r?.count??0});d.setUTCMonth(d.getUTCMonth()+1);}
 return out;
}
type Fit={slope:number;intercept:number;rSquared:number|null;residuals:number[];residualStandardError:number|null;durbinWatson:number|null};
function fitLine(values:number[]):Fit|null{
 const n=values.length;if(n<3||values.some(v=>!Number.isFinite(v)))return null;
 const xm=(n-1)/2,ym=values.reduce((s,v)=>s+v,0)/n,sxx=values.reduce((s,_,i)=>s+(i-xm)**2,0);
 if(!sxx)return null;
 const slope=values.reduce((s,v,i)=>s+(i-xm)*(v-ym),0)/sxx,intercept=ym-slope*xm;
 const residuals=values.map((v,i)=>v-(intercept+slope*i)),sse=residuals.reduce((s,v)=>s+v*v,0),sst=values.reduce((s,v)=>s+(v-ym)**2,0);
 const dwDen=sse,dwNum=residuals.slice(1).reduce((s,v,i)=>s+(v-residuals[i])**2,0);
 return{slope,intercept,rSquared:sst>0?Math.max(0,Math.min(1,1-sse/sst)):null,residuals,residualStandardError:Math.sqrt(sse/(n-2)),durbinWatson:dwDen>0?dwNum/dwDen:null};
}
const T95=[12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086,2.080,2.074,2.069,2.064,2.060,2.056,2.052,2.048,2.045,2.042,2.040,2.037,2.034,2.032,2.030,2.028,2.026,2.024,2.023,2.021];
export function studentTCritical95(degreesOfFreedom:number):number{
 if(!Number.isInteger(degreesOfFreedom)||degreesOfFreedom<1)throw new Error("Degrees of freedom must be a positive integer.");
 const tabulated=T95[degreesOfFreedom-1];
 if(tabulated!==undefined)return tabulated;
 // Cornish-Fisher expansion of the two-sided 95% Student-t quantile.
 // This retains the finite-df correction instead of switching prematurely to z=1.96.
 const z=1.959963984540054,z2=z*z,df=degreesOfFreedom;
 return z
  +(z*z2+z)/(4*df)
  +(5*z*z2*z2+16*z*z2+3*z)/(96*df*df)
  +(3*z*z2*z2*z2+19*z*z2*z2+17*z*z2-15*z)/(384*df*df*df);
}
export function linearRegression(values:number[]){
 const a=values.filter(Number.isFinite),n=a.length,fit=fitLine(a);
 if(!fit)return{available:false,reason:"At least three finite monthly observations with variation are required.",slope:null,intercept:null,rSquared:null,residualStandardError:null,durbinWatson:null,forecast:[] as Array<{periodsAhead:number;value:number;lower95:number|null;upper95:number|null}>,backtest:{available:false,observations:0,mae:null,mapePercent:null,mapeObservations:0,method:"Expanding-window one-step-ahead validation; at least six observations are required."}};
 const t=studentTCritical95(n-2),xm=(n-1)/2,sxx=a.reduce((s,_,i)=>s+(i-xm)**2,0);
 const forecast=[1,2,3].map(step=>{const x=n-1+step,raw=fit.intercept+fit.slope*x,value=Math.max(0,raw),margin=t*fit.residualStandardError!*Math.sqrt(1+1/n+(x-xm)**2/sxx);return{periodsAhead:step,value:Number(value.toFixed(4)),lower95:Number(Math.max(0,raw-margin).toFixed(4)),upper95:Number(Math.max(0,raw+margin).toFixed(4))};});
 const errors:number[]=[],naiveErrors:number[]=[],percentageErrors:number[]=[];
 if(n>=6)for(let end=3;end<n;end++){const training=fitLine(a.slice(0,end));if(!training)continue;const predicted=training.intercept+training.slope*end,actual=a[end],naivePrediction=a[end-1];errors.push(Math.abs(actual-predicted));naiveErrors.push(Math.abs(actual-naivePrediction));if(actual!==0)percentageErrors.push(Math.abs((actual-predicted)/actual)*100);}
 const mae=errors.length>=3?Number((errors.reduce((s,v)=>s+v,0)/errors.length).toFixed(4)):null;
 const naiveMae=naiveErrors.length>=3?Number((naiveErrors.reduce((s,v)=>s+v,0)/naiveErrors.length).toFixed(4)):null;
 const backtest={available:errors.length>=3,observations:errors.length,mae,naiveMae,maeImprovementPercent:mae!==null&&naiveMae!==null&&naiveMae>0?Number(((naiveMae-mae)/naiveMae*100).toFixed(2)):null,mapePercent:percentageErrors.length>=3?Number((percentageErrors.reduce((s,v)=>s+v,0)/percentageErrors.length).toFixed(2)):null,mapeObservations:percentageErrors.length,method:"Expanding-window one-step-ahead validation; each trend fit excludes its holdout month and is compared with a naïve forecast equal to the last observed month."};
 return{available:true,reason:null,slope:Number(fit.slope.toFixed(4)),intercept:Number(fit.intercept.toFixed(4)),rSquared:fit.rSquared===null?null:Number(fit.rSquared.toFixed(4)),residualStandardError:Number(fit.residualStandardError!.toFixed(4)),durbinWatson:fit.durbinWatson===null?null:Number(fit.durbinWatson.toFixed(4)),forecast,backtest};
}
export function outlierBounds(values:number[]){
 const q1=quantile(values,.25),q3=quantile(values,.75);if(q1===null||q3===null)return null;
 const iqr=q3-q1;return{lower:Number((q1-1.5*iqr).toFixed(4)),upper:Number((q3+1.5*iqr).toFixed(4)),method:"1.5×IQR review rule"};
}
