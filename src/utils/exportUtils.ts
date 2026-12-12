import { jsPDF } from 'jspdf';
import type { FeeRecord, Student } from '../types/campus';

export function exportToCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = String(row[h] ?? '').replace(/"/g, '""');
          return `"${val}"`;
        })
        .join(',')
    ),
  ];
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseCsvText(text: string): Record<string, string>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim());
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });
}

export function generateStudentIdCardPdf(student: Student & { departmentName?: string }): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [86, 54] });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 86, 15, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('CAMPUS360 · UNIVERSITY ID CARD', 5, 7);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Northbridge University of Technology & Sciences', 5, 11.5);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(student.name, 5, 23);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Reg No: ${student.registrationNumber}`, 5, 29);
  doc.text(`Program: ${student.degreeProgram}`, 5, 34);
  doc.text(`Department: ${student.departmentName || student.departmentId}`, 5, 39);
  doc.text(`Semester: ${student.semester} · Status: ${student.academicStatus.toUpperCase()}`, 5, 44);

  doc.setDrawColor(203, 213, 225);
  doc.line(5, 48, 81, 48);
  doc.setFontSize(6);
  doc.setTextColor(100, 116, 139);
  doc.text(`Valid Student Credential · Enrolled ${student.enrollmentDate}`, 5, 51.5);

  doc.save(`${student.registrationNumber}_ID_Card.pdf`);
}

export function generateTranscriptPdf(params: {
  universityName: string;
  studentName: string;
  registrationNumber: string;
  degreeProgram: string;
  cgpa: number;
  rows: { code: string; title: string; credits: number; marks: number; total: number; grade: string; points: number; semester: number }[];
}): void {
  const doc = new jsPDF();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(params.universityName, 14, 13);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('OFFICIAL ACADEMIC TRANSCRIPT & GRADE REPORT', 14, 21);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text(`Student Name: ${params.studentName}`, 14, 38);
  doc.text(`Registration No: ${params.registrationNumber}`, 14, 44);
  doc.text(`Program: ${params.degreeProgram}`, 14, 50);
  doc.setFont('helvetica', 'bold');
  doc.text(`Cumulative GPA: ${params.cgpa.toFixed(2)} / 4.00`, 140, 38);

  let y = 62;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, 182, 8, 'F');
  doc.setFontSize(8.5);
  doc.text('Sem', 16, y);
  doc.text('Code', 28, y);
  doc.text('Course Title', 50, y);
  doc.text('Cr', 132, y);
  doc.text('Marks', 145, y);
  doc.text('Grade', 168, y);
  doc.text('GP', 184, y);
  y += 8;

  doc.setFont('helvetica', 'normal');
  for (const r of params.rows) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(String(r.semester), 16, y);
    doc.text(r.code, 28, y);
    doc.text(r.title.slice(0, 42), 50, y);
    doc.text(String(r.credits), 132, y);
    doc.text(`${r.marks}/${r.total}`, 145, y);
    doc.text(r.grade, 168, y);
    doc.text(r.points.toFixed(1), 184, y);
    y += 7;
  }

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated via CAMPUS360 Academic Registrar on ${new Date().toLocaleDateString()}`, 14, 285);
  doc.save(`${params.registrationNumber}_Transcript.pdf`);
}

export function generateFeeChallanPdf(
  fee: FeeRecord & { studentName?: string; registrationNumber?: string },
  universityName: string
): void {
  const doc = new jsPDF();
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`${universityName} — FEE CHALLAN / RECEIPT`, 14, 16);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Challan Number: ${fee.challanNumber}`, 14, 38);
  doc.text(`Student: ${fee.studentName || fee.studentId} (${fee.registrationNumber || ''})`, 14, 45);
  doc.text(`Fee Category: ${fee.feeType} · Semester ${fee.semester}`, 14, 52);
  doc.text(`Due Date: ${fee.dueDate} · Status: ${fee.paymentStatus.replace('_', ' ').toUpperCase()}`, 14, 59);

  doc.setDrawColor(226, 232, 240);
  doc.rect(14, 68, 182, 42);
  doc.text(`Gross Fee Amount:`, 20, 78);
  doc.text(`$${fee.totalAmount.toLocaleString()}`, 165, 78);
  doc.text(`Scholarship / Concession:`, 20, 86);
  doc.text(`-$${fee.concessionAmount.toLocaleString()}`, 165, 86);
  doc.text(`Amount Paid:`, 20, 94);
  doc.text(`$${fee.paidAmount.toLocaleString()}`, 165, 94);
  doc.setFont('helvetica', 'bold');
  doc.text(`Remaining Balance:`, 20, 103);
  doc.text(`$${fee.remainingBalance.toLocaleString()}`, 165, 103);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Note: Recorded inside CAMPUS360 simulated bursar ledger. No live card transaction processed.', 14, 124);
  doc.save(`${fee.challanNumber}.pdf`);
}

export function generateTableReportPdf(title: string, headers: string[], rows: (string | number)[][]): void {
  const doc = new jsPDF({ orientation: headers.length > 5 ? 'landscape' : 'portrait' });
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`CAMPUS360 — ${title}`, 14, 14);

  let y = 34;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8);
  const colWidth = (doc.internal.pageSize.getWidth() - 28) / headers.length;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, doc.internal.pageSize.getWidth() - 28, 7, 'F');
  headers.forEach((h, i) => {
    doc.text(String(h).slice(0, 22), 15 + i * colWidth, y);
  });
  y += 7;
  doc.setFont('helvetica', 'normal');

  for (const row of rows) {
    if (y > doc.internal.pageSize.getHeight() - 18) {
      doc.addPage();
      y = 20;
    }
    row.forEach((cell, i) => {
      doc.text(String(cell ?? '').slice(0, 24), 15 + i * colWidth, y);
    });
    y += 6.5;
  }

  doc.save(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`);
}
