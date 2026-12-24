import test from "node:test";
import assert from "node:assert/strict";
import { createReportPdf, createReportXlsx } from "../src/lib/report-export";
const report={id:"123",name:"Revenue Report",description:"Revenue summary for the period.",type:"revenue",status:"available",period:"month",generatedAt:new Date("2026-12-24T10:00:00Z"),createdAt:new Date("2026-12-24T10:00:00Z")};
test("PDF export creates a branded PDF with report details",()=>{const file=createReportPdf(report);const text=file.toString("latin1");assert.ok(text.startsWith("%PDF-1.4"));assert.match(text,/KAIRA AFRICA/);assert.match(text,/Revenue Report/);assert.match(text,/%%EOF/);});
test("Excel export creates an OOXML ZIP workbook",()=>{const file=createReportXlsx(report);assert.equal(file.readUInt32LE(0),0x04034b50);const text=file.toString("latin1");assert.ok(text.includes("xl/workbook.xml"));assert.ok(text.includes("xl/worksheets/sheet1.xml"));assert.ok(text.includes("Revenue summary"));});
