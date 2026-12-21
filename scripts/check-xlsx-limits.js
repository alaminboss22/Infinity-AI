"use strict";

const ExcelJS = require("exceljs-hardened");

async function main() {
  const source = new ExcelJS.Workbook();
  const sheet = source.addWorksheet("Security test");
  sheet.addRow(["name", "value"]);
  sheet.addRow(["sample", "round-trip"]);
  const buffer = await source.xlsx.writeBuffer();

  const normalWorkbook = new ExcelJS.Workbook();
  await normalWorkbook.xlsx.load(buffer);
  if (normalWorkbook.getWorksheet("Security test").getCell("B2").value !== "round-trip") {
    throw new Error("XLSX round-trip test failed.");
  }

  const limitedWorkbook = new ExcelJS.Workbook();
  let rejected = false;
  try {
    await limitedWorkbook.xlsx.load(buffer, {
      maxEntryUncompressedSize: 32,
      maxTotalUncompressedSize: 64,
    });
  } catch (error) {
    rejected = /uncompressed size|limit/i.test(String(error && error.message));
    if (!rejected) throw error;
  }

  if (!rejected) {
    throw new Error("XLSX decompression limits were not enforced.");
  }

  process.stdout.write("XLSX round-trip and decompression-limit checks passed.\n");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
