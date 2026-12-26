import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export function exportToPdfReport(params: {
  title: string;
  subtitle: string;
  columns: string[];
  rows: (string | number)[][];
  filename: string;
}): void {
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFillColor(11, 25, 44);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(`SmartCity360 — ${params.title}`, 14, 13);
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`${params.subtitle}  |  Generated: ${new Date().toLocaleString()}`, 14, 21);

  autoTable(doc, {
    startY: 36,
    head: [params.columns],
    body: params.rows.map((r) => r.map((cell) => String(cell ?? ''))),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`${params.filename}.pdf`);
}

export function exportToExcelReport(params: {
  sheetName: string;
  columns: string[];
  rows: (string | number)[][];
  filename: string;
}): void {
  const aoa = [params.columns, ...params.rows];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, params.sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${params.filename}.xlsx`);
}

function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRowsToCsv(rows: Record<string, unknown>[], filename: string): void {
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => headers.map((h) => csvEscape(row[h])).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.toLowerCase().endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRowsToExcel(rows: Record<string, unknown>[], filename: string): void {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Export');
  const outName = filename.toLowerCase().endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, outName);
}

export function exportTableToPdf(
  title: string,
  columns: string[],
  rows: string[][],
  filename: string,
): void {
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFillColor(11, 25, 44);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text(title, 14, 12);
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 20);

  autoTable(doc, {
    startY: 34,
    head: [columns],
    body: rows.map((r) => r.map((cell) => String(cell ?? ''))),
    styles: { fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 10, right: 10 },
  });

  const outName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  doc.save(outName);
}

