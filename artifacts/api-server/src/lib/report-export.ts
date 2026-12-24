import { deflateRawSync } from "node:zlib";

export type ExportCell = string | number | null;
export type ExportTable = { name: string; columns: string[]; rows: ExportCell[][] };
export type ExportChart = { title: string; type: "line" | "bar" | "pie"; labels: string[]; series: Array<{ name: string; values: number[] }> };
export type ReportExport = {
  title: string;
  generatedAt: string;
  filters: { startDate: string; endDate: string; timezone: string; currency: string };
  summary: string[];
  tables: ExportTable[];
  charts: ExportChart[];
  recommendations: string[];
};

const xml = (value: unknown) => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const safeText = (value: unknown) => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\x20-\x7E]/g," ").replace(/[()\\]/g," ").replace(/\s+/g," ").trim().slice(0,180);
const crcTable = (() => { const table:number[]=[]; for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}return table;})();
function crc32(data:Buffer){let c=0xffffffff;for(const byte of data)c=crcTable[(c^byte)&0xff]^(c>>>8);return (c^0xffffffff)>>>0;}
function zip(files:Array<{name:string;data:string|Buffer}>):Buffer{
 const locals:Buffer[]=[],centrals:Buffer[]=[];let offset=0;
 for(const file of files){const name=Buffer.from(file.name),raw=Buffer.isBuffer(file.data)?file.data:Buffer.from(file.data,"utf8"),compressed=deflateRawSync(raw),crc=crc32(raw);
  const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x0800,6);local.writeUInt16LE(8,8);local.writeUInt32LE(crc,14);local.writeUInt32LE(compressed.length,18);local.writeUInt32LE(raw.length,22);local.writeUInt16LE(name.length,26);
  locals.push(local,name,compressed);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x0800,8);central.writeUInt16LE(8,10);central.writeUInt32LE(crc,16);central.writeUInt32LE(compressed.length,20);central.writeUInt32LE(raw.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
  centrals.push(central,name);offset+=local.length+name.length+compressed.length;
 }
 const centralSize=centrals.reduce((n,b)=>n+b.length,0),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(files.length,8);end.writeUInt16LE(files.length,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,...centrals,end]);
}
const col=(n:number)=>{let s="";while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);}return s;};
function sheetXml(rows:ExportCell[][]){
 const body=rows.map((row,ri)=>'<row r="'+(ri+1)+'">'+row.map((v,ci)=>{const ref=col(ci+1)+(ri+1);if(typeof v==="number"&&Number.isFinite(v))return '<c r="'+ref+'"><v>'+v+'</v></c>';return '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v??"")+'</t></is></c>';}).join("")+'</row>').join("");
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+col(Math.max(1,...rows.map(r=>r.length)))+Math.max(1,rows.length)+'"/></worksheet>';
}
export function createXlsxReport(report:ReportExport):Buffer{
 const overview:ExportCell[][]=[["KAIRA AFRICA · BUSINESS INTELLIGENCE"],[report.title],["Generated",report.generatedAt],["Date range",report.filters.startDate+" to "+report.filters.endDate],["Timezone",report.filters.timezone],["Currency filter",report.filters.currency],[],["KEY FINDINGS"],...report.summary.map(s=>[s]),[],["RECOMMENDATIONS"],...report.recommendations.map(s=>[s])];
 const tables=report.tables.map(t=>({name:t.name,rows:[[t.name],t.columns,...t.rows]}));
 const trendRows:ExportCell[][]=[["TREND SERIES"],["Chart","Series","Label","Value"]];
 for(const chart of report.charts)for(const series of chart.series)for(let i=0;i<chart.labels.length;i++)trendRows.push([chart.title,series.name,chart.labels[i],series.values[i]??null]);
 const all=[{name:"Overview",rows:overview},...tables,{name:"Trends",rows:trendRows}].slice(0,12);
 const sheetParts=all.map((s,i)=>({name:s.name.replace(/[\\/?*\[\]:]/g," ").slice(0,31)||"Data",rows:s.rows}));
 const workbook='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheetParts.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>';
 const rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheetParts.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sheetParts.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
 const contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'+sheetParts.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';
 const files=[{name:"[Content_Types].xml",data:contentTypes},{name:"_rels/.rels",data:'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'},{name:"docProps/core.xml",data:'<?xml version="1.0" encoding="UTF-8"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>'+xml(report.title)+'</dc:title><dc:creator>Kaira Africa</dc:creator></cp:coreProperties>'},{name:"xl/workbook.xml",data:workbook},{name:"xl/_rels/workbook.xml.rels",data:rels},{name:"xl/styles.xml",data:'<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Aptos"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf xfId="0"/></cellXfs></styleSheet>'},...sheetParts.map((s,i)=>({name:"xl/worksheets/sheet"+(i+1)+".xml",data:sheetXml(s.rows)}))];
 return zip(files);
}
function pdfEscape(value:unknown){return safeText(value).replace(/([\\()])/g,"\\$1");}
export function createPdfReport(report:ReportExport):Buffer{
 const pages:string[][]=[];let lines=[ "KAIRA AFRICA  |  BUSINESS INTELLIGENCE", report.title, "Generated: "+report.generatedAt, "Date range: "+report.filters.startDate+" to "+report.filters.endDate, "Timezone: "+report.filters.timezone+"  |  Currency: "+report.filters.currency, "", "KEY FINDINGS", ...report.summary.map(x=>"• "+x), "", "RECOMMENDATIONS", ...report.recommendations.map(x=>"• "+x), "" ];
 for(const table of report.tables){lines.push(table.name,table.columns.join("  |  "));for(const row of table.rows)lines.push(row.map(v=>String(v??"")).join("  | "));lines.push("");}
 for(const chart of report.charts){lines.push("CHART: "+chart.title+" ("+chart.type+")");for(const series of chart.series)lines.push(series.name+": "+chart.labels.map((label,i)=>label+"="+(series.values[i]??"")).join(", "));lines.push("");}
 while(lines.length){pages.push(lines.splice(0,43));}
 const objects:string[]=[];const add=(s:string)=>{objects.push(s);return objects.length;};
 const catalogId=add(""),pagesId=add(""),fontId=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),pageIds:number[]=[];
 for(const pageLines of pages){let stream="BT /F1 9 Tf 42 800 Td 12 TL ";for(let i=0;i<pageLines.length;i++){const text=pdfEscape(pageLines[i]);stream+=(i===0? "("+text+") Tj":"T* ("+text+") Tj")+" ";}stream+=" ET";
 const contentId=add("<< /Length "+Buffer.byteLength(stream,"latin1")+" >>\nstream\n"+stream+"\nendstream");
 const pageId=add("<< /Type /Page /Parent "+(pagesId)+" 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 "+fontId+" 0 R >> >> /Contents "+contentId+" 0 R >>");pageIds.push(pageId);
 }
 objects[catalogId-1]="<< /Type /Catalog /Pages "+pagesId+" 0 R >>";objects[pagesId-1]="<< /Type /Pages /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] /Count "+pageIds.length+" >>";
 let output="%PDF-1.4\n",offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(output,"latin1"));output+=(i+1)+" 0 obj\n"+objects[i]+"\nendobj\n";}
 const xref=Buffer.byteLength(output,"latin1");output+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n"+offsets.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+(objects.length+1)+" /Root "+catalogId+" 0 R >>\nstartxref\n"+xref+"\n%%EOF";
 return Buffer.from(output,"latin1");
}
