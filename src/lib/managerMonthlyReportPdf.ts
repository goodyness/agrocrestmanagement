import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  daysInReportMonth,
  formatReportMonth,
  sumExpenseBreakdown,
  sumSalesBreakdown,
  type ManagerReportRow,
} from './managerMonthlyReport';

const GREEN: [number, number, number] = [31, 81, 48];
const LIGHT_GREEN: [number, number, number] = [238, 245, 240];
const BORDER: [number, number, number] = [215, 226, 218];
const MUTED: [number, number, number] = [95, 112, 100];

const ngn = (n: number | null | undefined) =>
  'NGN ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

async function compressImageForPdf(source: Blob | string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = typeof source === 'string' ? source : URL.createObjectURL(source);
    });
    const maxDim = 760;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    if (typeof source !== 'string') URL.revokeObjectURL(img.src);
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.68), width: w, height: h };
  } catch {
    return null;
  }
}

export async function buildManagerMonthlyReportPdf(
  report: ManagerReportRow,
  managerName: string,
  imageSources: Array<Blob | string> = []
): Promise<{ doc: jsPDF; blob: Blob; filename: string }> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const monthLabel = formatReportMonth(report.report_month);
  const periodDays = report.period_days || daysInReportMonth(report.report_month);
  const submittedStr = new Date(report.submitted_at).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Top executive header band
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, W, 27, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Agrocrest Farm', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Monthly Farm Manager Report - ${monthLabel}`, 14, 18);
  doc.setFontSize(8);
  doc.text(`Reporting period: ${periodDays} days`, 14, 23.5);
  doc.text(`Manager: ${managerName || 'Farm Manager'}`, W - 14, 12, { align: 'right' });
  doc.text(`Submitted: ${submittedStr}`, W - 14, 18.5, { align: 'right' });
  doc.setTextColor(25, 35, 28);

  let y = 32;
  const hasStructured =
    report.total_sales !== null &&
    report.total_sales !== undefined &&
    report.total_expenses !== null &&
    report.total_expenses !== undefined;

  // Executive KPI cards
  if (hasStructured) {
    const gap = 3.5;
    const cardW = (W - 28 - gap * 3) / 4;
    const kpis = [
      { label: 'Crates Produced', value: `${Number(report.crates_produced || 0).toLocaleString()} crates` },
      { label: `Total Sales (${periodDays}d)`, value: ngn(report.total_sales) },
      { label: 'Total Expenses', value: ngn(report.total_expenses) },
      { label: 'Expected Profit', value: ngn(report.expected_profit) },
    ];
    kpis.forEach((k, idx) => {
      const x = 14 + idx * (cardW + gap);
      doc.setFillColor(...LIGHT_GREEN);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(x, y, cardW, 15.5, 2, 2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...MUTED);
      doc.text(k.label, x + 3, y + 5.2);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...GREEN);
      doc.text(k.value, x + 3, y + 12, { maxWidth: cardW - 6 });
    });
    doc.setTextColor(25, 35, 28);
    y += 20;
  }

  const alignRightCols = (cols: number[]) => (data: { column: { index: number }; cell: { styles: { halign: string } } }) => {
    if (cols.includes(data.column.index)) data.cell.styles.halign = 'right';
  };

  // Sales breakdown
  const sb = report.sales_breakdown;
  if (sb && ((sb.egg_sales?.length || 0) > 0 || (sb.other_sales?.length || 0) > 0)) {
    const totals = sumSalesBreakdown(sb);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...GREEN);
    doc.text('Sales Breakdown', 14, y);
    doc.setTextColor(25, 35, 28);
    y += 2.5;

    if (sb.egg_sales?.length) {
      autoTable(doc, {
        startY: y,
        theme: 'grid',
        headStyles: { fillColor: GREEN, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 },
        head: [['Egg Sales Tier', 'Crates Sold', 'Price / Crate', 'Amount']],
        body: sb.egg_sales.map((tier, idx) => [
          `Egg Tier ${idx + 1}`,
          Number(tier.crates).toLocaleString(),
          ngn(tier.price_per_crate),
          ngn(tier.amount),
        ]),
        foot: [['Egg Sales Subtotal', `${totals.eggCrates.toLocaleString()} crates`, '', ngn(totals.eggTotal)]],
        footStyles: { fillColor: LIGHT_GREEN, textColor: GREEN, fontStyle: 'bold', fontSize: 8 },
        didParseCell: alignRightCols([1, 2, 3]),
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3.5;
    }

    if (sb.other_sales?.length) {
      autoTable(doc, {
        startY: y,
        theme: 'grid',
        headStyles: { fillColor: GREEN, fontSize: 8 },
        styles: { fontSize: 8, cellPadding: 2 },
        head: [['Chicken & Other Market Sales', 'Details', 'Amount']],
        body: sb.other_sales.map(item => {
          const parts = [
            item.description || '',
            item.quantity ? `Qty: ${item.quantity}` : '',
            item.unit_price ? `@ ${ngn(item.unit_price)}` : '',
          ].filter(Boolean);
          return [item.category, parts.join(' | ') || '-', ngn(item.amount)];
        }),
        foot: [['Chicken & Other Subtotal', '', ngn(totals.otherTotal)]],
        footStyles: { fillColor: LIGHT_GREEN, textColor: GREEN, fontStyle: 'bold', fontSize: 8 },
        didParseCell: alignRightCols([2]),
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3;
    }

    autoTable(doc, {
      startY: y,
      theme: 'plain',
      styles: { fontSize: 8.5, fontStyle: 'bold', fillColor: LIGHT_GREEN, textColor: GREEN, cellPadding: 2 },
      body: [['Combined Verified Sales Breakdown Total', ngn(totals.grandTotal)]],
      columnStyles: { 1: { halign: 'right' } },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5.5;
  }

  // Expense breakdown
  const eb = report.expense_breakdown;
  if (eb) {
    const expTotal = sumExpenseBreakdown(eb);
    const pct = (v: number) => (expTotal > 0 ? `${((v / expTotal) * 100).toFixed(1)}%` : '0.0%');
    if (y > H - 55) { doc.addPage(); y = 16; }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...GREEN);
    doc.text('Expense Breakdown', 14, y);
    doc.setTextColor(25, 35, 28);
    y += 2.5;

    autoTable(doc, {
      startY: y,
      theme: 'grid',
      headStyles: { fillColor: GREEN, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2 },
      head: [['Expense Category', 'Share', 'Amount']],
      body: [
        ['Feed', pct(eb.feed), ngn(eb.feed)],
        ['Transportation', pct(eb.transportation), ngn(eb.transportation)],
        ['Salary', pct(eb.salary), ngn(eb.salary)],
        ['Labour', pct(eb.labour), ngn(eb.labour)],
        ['Other / Miscellaneous', pct(eb.miscellaneous), ngn(eb.miscellaneous)],
      ],
      foot: [['Verified Expense Breakdown Total', '100%', ngn(expTotal)]],
      footStyles: { fillColor: LIGHT_GREEN, textColor: GREEN, fontStyle: 'bold', fontSize: 8 },
      columnStyles: { 1: { cellWidth: 26 }, 2: { cellWidth: 44 } },
      didParseCell: alignRightCols([1, 2]),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  }

  // Observations & Additional Notes (or legacy summary)
  const sections: Array<[string, string]> = [];
  if (report.observations?.trim()) sections.push(['Observations', report.observations.trim()]);
  if (report.additional_notes?.trim()) sections.push(['Additional Notes', report.additional_notes.trim()]);
  if (!sections.length && report.summary?.trim()) sections.push(['Monthly Summary', report.summary.trim()]);

  for (const [heading, content] of sections) {
    if (y > H - 34) { doc.addPage(); y = 16; }
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      headStyles: { fillColor: GREEN, fontSize: 8.5 },
      styles: { fontSize: 8.5, cellPadding: 2.5, overflow: 'linebreak' },
      head: [[heading]],
      body: [[content]],
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  }

  // Attachments summary
  const imgCount = (report.image_paths || []).length;
  const voiceLabel = report.voice_note_path
    ? `Attached in dashboard${report.voice_note_duration_seconds ? ` (${Math.floor(report.voice_note_duration_seconds / 60)}:${String(report.voice_note_duration_seconds % 60).padStart(2, '0')})` : ''}`
    : 'None';
  if (y > H - 28) { doc.addPage(); y = 16; }
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    headStyles: { fillColor: LIGHT_GREEN, textColor: GREEN, fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 2 },
    head: [['Attachments Summary', 'Status']],
    body: [
      ['Written pages / farm photos', imgCount > 0 ? `${imgCount} image${imgCount === 1 ? '' : 's'} uploaded` : 'None'],
      ['Voice explanation note', voiceLabel],
    ],
    columnStyles: { 0: { cellWidth: 65, fontStyle: 'bold' } },
  });

  // Embed uploaded written-page / farm photos cleanly (2 per row)
  if (imageSources.length > 0 && typeof document !== 'undefined') {
    const encoded: Array<{ dataUrl: string; width: number; height: number }> = [];
    for (const src of imageSources.slice(0, 6)) {
      const img = await compressImageForPdf(src);
      if (img) encoded.push(img);
    }
    if (encoded.length > 0) {
      doc.addPage();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...GREEN);
      doc.text(`Attached Written Pages & Farm Photos (${encoded.length})`, 14, 18);
      doc.setTextColor(25, 35, 28);
      const colW = (W - 34) / 2;
      const boxH = 74;
      let curY = 25;
      for (let i = 0; i < encoded.length; i += 2) {
        if (curY + boxH + 10 > H - 14) { doc.addPage(); curY = 20; }
        for (let col = 0; col < 2; col++) {
          const item = encoded[i + col];
          if (!item) continue;
          const x = 14 + col * (colW + 6);
          const ratio = Math.min(colW / item.width, boxH / item.height);
          const drawW = item.width * ratio;
          const drawH = item.height * ratio;
          const ox = x + (colW - drawW) / 2;
          const oy = curY + (boxH - drawH) / 2;
          doc.setDrawColor(...BORDER);
          doc.roundedRect(x, curY, colW, boxH, 1.5, 1.5, 'S');
          doc.addImage(item.dataUrl, 'JPEG', ox, oy, drawW, drawH);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(...MUTED);
          doc.text(`Image ${i + col + 1}`, x + colW / 2, curY + boxH + 4.5, { align: 'center' });
        }
        curY += boxH + 10;
      }
    }
  }

  // Footer with page numbers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      `Agrocrest Farm · Monthly Manager Report (${monthLabel}) · Page ${p} of ${totalPages}`,
      W / 2,
      H - 8,
      { align: 'center' }
    );
  }

  const safeName = (managerName || 'manager').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'manager';
  const filename = `agrocrest-monthly-report-${report.report_month}-${safeName}.pdf`;
  const blob = doc.output('blob');
  return { doc, blob, filename };
}