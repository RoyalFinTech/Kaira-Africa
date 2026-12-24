export type Subgroup = { label: string; values: number[] };
export type LimitSet = { center: number; warning: { lower: number; upper: number }; control: { lower: number; upper: number } };
export type ChartSignal = { rule: string; indices: number[]; message: string };
export type SubgroupChartResult = {
  kind: "xbar-r" | "xbar-s";
  subgroupSize: number;
  points: Array<{ label: string; mean: number; dispersion: number }>;
  meanLimits: LimitSet;
  dispersionLimits: LimitSet;
  sigmaEstimate: number;
  signals: Array<{ chart: "X-bar" | "R" | "S"; signal: ChartSignal }>;
  method: string;
};
const constants = {
  d2: [0,0,1.128,1.693,2.059,2.326,2.534,2.704,2.847,2.970,3.078],
  d3: [0,0,0.853,0.888,0.880,0.864,0.848,0.833,0.820,0.808,0.797],
  c4: [0,0,0.7979,0.8862,0.9213,0.9400,0.9515,0.9594,0.9650,0.9693,0.9727],
  A2: [0,0,1.880,1.023,0.729,0.577,0.483,0.419,0.373,0.337,0.308],
  D3: [0,0,0,0,0,0,0,0.076,0.136,0.184,0.223],
  D4: [0,0,3.267,2.574,2.282,2.114,2.004,1.924,1.864,1.816,1.777],
  A3: [0,0,2.659,1.954,1.628,1.427,1.287,1.182,1.099,1.032,0.975],
  B3: [0,0,0,0,0,0,0.030,0.118,0.185,0.239,0.284],
  B4: [0,0,3.267,2.568,2.266,2.089,1.970,1.882,1.815,1.761,1.716]
};
const average = (values: number[]) => values.reduce((sum,value)=>sum+value,0)/values.length;
const sampleSd = (values: number[]) => {
  const m=average(values);
  return Math.sqrt(values.reduce((sum,value)=>sum+(value-m)**2,0)/(values.length-1));
};
export function parseSubgroups(raw: string): Subgroup[] {
  const parts=raw.split(";");
  if(parts.some(part=>!part.trim()))throw new Error("Remove empty subgroup entries; separate complete subgroups with semicolons.");
  return parts.map((part,index)=>{
    const colon=part.indexOf(":");
    const label=colon>=0?part.slice(0,colon).trim():`Subgroup ${index+1}`;
    const source=colon>=0?part.slice(colon+1):part;
    const tokens=source.trim().split(/[\\s,]+/).filter(Boolean);
    if(tokens.length===0)throw new Error(`Subgroup ${label||index+1} has no observations.`);
    return {label:label||`Subgroup ${index+1}`,values:tokens.map(Number)};
  });
}
export type ControlZone = "normal" | "warning" | "danger";
export function classifyControlZone(value:number,limits:LimitSet):ControlZone {
  if(value<limits.control.lower||value>limits.control.upper)return "danger";
  if(value<limits.warning.lower||value>limits.warning.upper)return "warning";
  return "normal";
}
function signals(values:number[],limits:LimitSet):ChartSignal[] {
  const found:ChartSignal[]=[];
  values.forEach((value,index)=>{
    if(value>limits.control.upper||value<limits.control.lower)found.push({rule:"Beyond 3σ control limit",indices:[index+1],message:"Investigate this subgroup for a possible special-cause signal; verify the measurement and process context."});
  });
  for(let end=8;end<values.length;end++){
    const run=values.slice(end-8,end+1);
    if(run.every(v=>v>limits.center)||run.every(v=>v<limits.center)){
      found.push({rule:"Nine consecutive points on one side",indices:Array.from({length:9},(_,i)=>end-7+i+1),message:"A sustained shift may be present. Review recent process, material, operator and measurement changes."});
      break;
    }
  }
  for(let end=5;end<values.length;end++){
    const run=values.slice(end-5,end+1);
    if(run.every((v,i)=>i===0||v>run[i-1])||run.every((v,i)=>i===0||v<run[i-1])){
      found.push({rule:"Six consecutive increasing or decreasing points",indices:Array.from({length:6},(_,i)=>end-4+i+1),message:"A trend may be developing. Review gradual process drift, wear, calibration and environmental changes."});
      break;
    }
  }
  for(let end=2;end<values.length;end++){
    const run=values.slice(end-2,end+1);
    const high=run.map((v,i)=>({v,i})).filter(p=>p.v>limits.warning.upper);
    const low=run.map((v,i)=>({v,i})).filter(p=>p.v<limits.warning.lower);
    if(high.length>=2||low.length>=2){
      const selected=high.length>=2?high:low;
      found.push({rule:"Two of three points beyond 2σ on the same side",indices:selected.map(p=>end-1+p.i),message:"Repeated warning-zone points may indicate a shift. Investigate before making process adjustments."});
      break;
    }
  }
  return found;
}
export function calculateSubgroupChart(groups:Subgroup[],kind:"xbar-r"|"xbar-s"):SubgroupChartResult {
  if(groups.length<8||groups.length>100)throw new Error("Enter between 8 and 100 subgroups for a useful preliminary chart.");
  const n=groups[0]?.values.length??0;
  if(n<2||n>10)throw new Error("Subgroup size must be between 2 and 10 measurements.");
  if(groups.some(g=>g.values.length!==n||g.values.some(v=>!Number.isFinite(v))))throw new Error("Every subgroup must contain the same number of valid numeric measurements.");
  const points=groups.map(g=>({label:g.label,mean:average(g.values),dispersion:kind==="xbar-r"?Math.max(...g.values)-Math.min(...g.values):sampleSd(g.values)}));
  const grandMean=average(points.map(p=>p.mean));
  const averageDispersion=average(points.map(p=>p.dispersion));
  const d2=constants.d2[n],d3=constants.d3[n],c4=constants.c4[n];
  const sigmaEstimate=kind==="xbar-r"?averageDispersion/d2:averageDispersion/c4;
  let meanLimits:LimitSet,dispersionLimits:LimitSet;
  if(kind==="xbar-r"){
    const meanOffset=constants.A2[n]*averageDispersion;
    const meanWarning=2*sigmaEstimate/Math.sqrt(n);
    const rangeSigma=averageDispersion*d3/d2;
    const rangeOffset=3*rangeSigma,rangeWarning=2*rangeSigma;
    meanLimits={center:grandMean,control:{lower:grandMean-meanOffset,upper:grandMean+meanOffset},warning:{lower:grandMean-meanWarning,upper:grandMean+meanWarning}};
    dispersionLimits={center:averageDispersion,control:{lower:constants.D3[n]*averageDispersion,upper:constants.D4[n]*averageDispersion},warning:{lower:Math.max(0,averageDispersion-rangeWarning),upper:averageDispersion+rangeWarning}};
  }else{
    const meanOffset=constants.A3[n]*averageDispersion;
    const meanWarning=2*sigmaEstimate/Math.sqrt(n);
    const sSigma=averageDispersion*Math.sqrt(1-c4*c4)/c4;
    const sWarning=2*sSigma;
    meanLimits={center:grandMean,control:{lower:grandMean-meanOffset,upper:grandMean+meanOffset},warning:{lower:grandMean-meanWarning,upper:grandMean+meanWarning}};
    dispersionLimits={center:averageDispersion,control:{lower:constants.B3[n]*averageDispersion,upper:constants.B4[n]*averageDispersion},warning:{lower:Math.max(0,averageDispersion-sWarning),upper:averageDispersion+sWarning}};
  }
  const meanSignals=signals(points.map(p=>p.mean),meanLimits).map(signal=>({chart:"X-bar" as const,signal}));
  const dispersionSignals=signals(points.map(p=>p.dispersion),dispersionLimits).map(signal=>({chart:kind==="xbar-r"?"R" as const:"S" as const,signal}));
  return {kind,subgroupSize:n,points,meanLimits,dispersionLimits,sigmaEstimate,signals:[...meanSignals,...dispersionSignals],method:kind==="xbar-r"?"X-bar/R chart using subgroup ranges and d2/d3 control-chart constants.":"X-bar/S chart using subgroup sample standard deviations and c4/B3/B4 control-chart constants."};
}
