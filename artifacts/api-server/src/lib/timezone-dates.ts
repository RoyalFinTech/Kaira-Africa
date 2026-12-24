function localDateParts(date:Date,timezone:string){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const value=(type:string)=>Number(parts.find(part=>part.type===type)?.value);
 return{year:value("year"),month:value("month"),day:value("day"),hour:value("hour"),minute:value("minute"),second:value("second")};
}
export function localMidnightToUtc(dateText:string,timezone:string):Date{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(dateText))throw new Error("Date must use YYYY-MM-DD.");
 const [year,month,day]=dateText.split("-").map(Number);
 const target=Date.UTC(year,month-1,day);
 const check=new Date(target);
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)throw new Error("Invalid calendar date.");
 let utc=target;
 for(let i=0;i<4;i++){
  const p=localDateParts(new Date(utc),timezone);
  const represented=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);
  const delta=represented-utc;
  if(delta===0)break;
  utc=target-delta;
 }
 const result=new Date(utc),actual=localDateParts(result,timezone);
 if(actual.year!==year||actual.month!==month||actual.day!==day||actual.hour!==0)throw new Error("This local midnight is ambiguous or does not exist in the selected timezone.");
 return result;
}
export function addCalendarDays(dateText:string,days:number):string{
 const [year,month,day]=dateText.split("-").map(Number),date=new Date(Date.UTC(year,month-1,day+days));
 return date.toISOString().slice(0,10);
}
export function localDateString(date:Date,timezone:string):string{
 const p=localDateParts(date,timezone);
 return String(p.year).padStart(4,"0")+"-"+String(p.month).padStart(2,"0")+"-"+String(p.day).padStart(2,"0");
}
