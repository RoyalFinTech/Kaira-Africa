import { Router, type IRouter } from "express";
import { z } from "zod";
import { requireUser, requireBusiness } from "../middlewares/auth";\nimport { db, reportExportEvents } from "@workspace/db";
import { createPdfReport, createXlsxReport, type ReportExport } from "../lib/report-export";
const router: IRouter = Router();
const cell = z.union([z.string().max(500), z.number().finite(), z.null()]);
const schema = z.object({
 title:z.string().trim().min(3).max(120), generatedAt:z.string().datetime(),
 filters:z.object({startDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),endDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),timezone:z.string().min(1).max(80),currency:z.string().regex(/^(ALL|[A-Z]{3})$/)}),
 summary:z.array(z.string().max(500)).max(40),
 tables:z.array(z.object({name:z.string().trim().min(1).max(60),columns:z.array(z.string().max(80)).min(1).max(20),rows:z.array(z.array(cell).max(20)).max(5000)})).max(12),
 charts:z.array(z.object({title:z.string().trim().min(1).max(100),type:z.enum(["line","bar","pie"]),labels:z.array(z.string().max(80)).max(500),series:z.array(z.object({name:z.string().max(80),values:z.array(z.number().finite()).max(500)})).min(1).max(8)})).max(12),
 recommendations:z.array(z.string().max(500)).max(40)
}).strict();
function validTimezone(timezone:string){try{new Intl.DateTimeFormat("en",{timeZone:timezone}).format();return true;}catch{return false;}}
router.post("/reports/export/:format",requireUser,async(req,res)=>{
 const businessId = requireBusiness(req);\n const actorUserId = req.user?.id;
 const format=req.params.format;
 if(format!=="pdf"&&format!=="xlsx"){res.status(400).json({error:"Format must be pdf or xlsx."});return;}
 const parsed=schema.safeParse(req.body);
 if(!parsed.success){res.status(400).json({error:"Report filters or data are invalid.",details:parsed.error.flatten()});return;}
 const report=parsed.data as ReportExport,start=new Date(report.filters.startDate+"T00:00:00.000Z"),end=new Date(report.filters.endDate+"T00:00:00.000Z");
 if(Number.isNaN(start.getTime())||Number.isNaN(end.getTime())||start.toISOString().slice(0,10)!==report.filters.startDate||end.toISOString().slice(0,10)!==report.filters.endDate||start>end){res.status(400).json({error:"The report date range is invalid. End date must be on or after start date."});return;}
 if(!validTimezone(report.filters.timezone)){res.status(400).json({error:"Choose a valid IANA timezone."});return;}
 if(report.charts.some(chart=>chart.series.some(series=>series.values.length!==chart.labels.length))){res.status(400).json({error:"Every chart series must have one numeric value for each label."});return;}
 const filename="kaira-africa-report-"+report.filters.startDate+"-to-"+report.filters.endDate+"."+format;
 const output=format==="pdf"?createPdfReport(report):createXlsxReport(report);\n if (!actorUserId) { res.status(401).json({error:"User session is required."}); return; }\n await db.insert(reportExportEvents).values({ businessId, actorUserId, format, title: report.title, filters: report.filters, action: "generated_and_served" });
 res.setHeader("Content-Type",format==="pdf"?"application/pdf":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
 res.setHeader("Content-Disposition",'attachment; filename="'+filename+'"');res.setHeader("Cache-Control","private, no-store");res.setHeader("X-Content-Type-Options","nosniff");res.send(output);
});
export default router;