import { jsPDF } from "jspdf";
import "jspdf-autotable";
import * as XLSX from "xlsx";
// Not strictly needed for web-based download but good for Tauri

declare module "jspdf" {
  interface jsPDF {
    autoTable: (options: any) => jsPDF;
  }
}

interface ExportConfig {
  filename: string;
  title: string;
  headers: string[];
  data: any[][];
}

/**
 * Export data to CSV
 */
export function exportToCSV({ filename, headers, data }: ExportConfig) {
  const csvRows = [
    headers.join(","),
    ...data.map(row => row.map(cell => `"${(cell ?? "").toString().replace(/"/g, '""')}"`).join(","))
  ];
  const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Export data to Excel (XLSX)
 */
export function exportToExcel({ filename, headers, data }: ExportConfig) {
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

/**
 * Export data to PDF
 */
export function exportToPDF({ filename, title, headers, data }: ExportConfig) {
  const doc = new jsPDF();
  
  // Add title
  doc.setFontSize(18);
  doc.text(title, 14, 22);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 30);
  
  // Add table
  doc.autoTable({
    startY: 35,
    head: [headers],
    body: data,
    theme: 'grid',
    headStyles: { fillStyle: '#10b981', textColor: 255 },
    alternateRowStyles: { fillStyle: '#f9fafb' }
  });
  
  doc.save(`${filename}.pdf`);
}
