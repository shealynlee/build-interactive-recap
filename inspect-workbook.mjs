import fs from "node:fs/promises";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const source = "/Users/shealynlee/Desktop/未命名文件夹 5/WAIC2026_参展商信息_副本.xlsx";
const input = await FileBlob.load(source);
const workbook = await SpreadsheetFile.importXlsx(input);

const summary = await workbook.inspect({
  kind: "workbook,sheet,table,region",
  maxChars: 24000,
  tableMaxRows: 12,
  tableMaxCols: 24,
  tableMaxCellChars: 160,
});
console.log(summary.ndjson);

const sheetSummary = await workbook.inspect({
  kind: "sheet",
  include: "id,name",
  maxChars: 8000,
});
console.log("\nSHEETS\n" + sheetSummary.ndjson);

const exhibitors = workbook.worksheets.getItem("全部汇总").getRange("A1:J964").values;
const industryStats = workbook.worksheets.getItem("行业统计").getRange("A1:D55").values;
await fs.mkdir("data", { recursive: true });
await fs.writeFile(
  "data/waic2026.json",
  JSON.stringify({ exhibitors, industryStats }, null, 2),
  "utf8",
);
await fs.writeFile(
  "data/waic2026.js",
  `window.WAIC_DATA=${JSON.stringify({ exhibitors, industryStats })};\n`,
  "utf8",
);
