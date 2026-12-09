import { jsPDF } from 'jspdf';
import { formatFeeStatementFilename, type FeeStatementSummary } from './feeStatement';
import { formatKes } from './validation';

function ascii(text: string): string {
  return (text || '')
    .replace(/→/g, '->')
    .replace(/·/g, '|')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E]/g, ' ');
}

export interface ExportedPdfResult {
  fileName: string;
  blob: Blob;
}

export function exportFeeStatementToPdf(
  statement: FeeStatementSummary,
  options?: { autoDownload?: boolean },
): ExportedPdfResult {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 182mm

  let y = 0;

  const drawHeaderBanner = (isContinuation = false) => {
    doc.setFillColor(35, 22, 16); // #231610 Rich Espresso
    doc.rect(0, 0, pageWidth, isContinuation ? 20 : 28, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isContinuation ? 12 : 16);
    doc.text('DIASPORAPATH', marginX, isContinuation ? 10 : 12);

    doc.setTextColor(250, 204, 21); // #FACC15 Warm Saffron Gold
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(
      'KENYA-TO-DIASPORA RELOCATION & VISA SUPPORT PORTAL',
      marginX,
      isContinuation ? 15 : 18,
    );

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isContinuation ? 9.5 : 11);
    doc.text(
      isContinuation
        ? 'FEE LEDGER & PAYMENT STATEMENT (CONT.)'
        : 'FEE LEDGER & PAYMENT STATEMENT',
      pageWidth - marginX,
      isContinuation ? 10 : 12,
      { align: 'right' },
    );

    doc.setTextColor(253, 230, 138); // #FDE68A Soft Gold
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Statement ID: ${ascii(statement.statementNumber)}`,
      pageWidth - marginX,
      isContinuation ? 15 : 17.5,
      { align: 'right' },
    );
    if (!isContinuation) {
      doc.text(
        `Issued: ${ascii(statement.generatedDateLabel)}`,
        pageWidth - marginX,
        22.5,
        { align: 'right' },
      );
    }

    y = isContinuation ? 27 : 35;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      drawHeaderBanner(true);
    }
  };

  drawHeaderBanner(false);

  // Applicant & Case Dossier 2-Column Grid
  const boxGap = 4;
  const colW = (contentWidth - boxGap) / 2;
  const dossierHeight = 41;

  doc.setFillColor(250, 245, 235); // #FAF5EB Warm Linen
  doc.setDrawColor(230, 215, 195); // Subtle Warm Sand
  doc.roundedRect(marginX, y, colW, dossierHeight, 2, 2, 'FD');
  doc.roundedRect(marginX + colW + boxGap, y, colW, dossierHeight, 2, 2, 'FD');

  // Left Box: Applicant Dossier
  doc.setTextColor(146, 64, 14); // #92400E Amber-Brown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('APPLICANT DOSSIER', marginX + 4, y + 6);

  doc.setTextColor(31, 19, 13); // #1F130D Dark Espresso
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(ascii(statement.applicant.fullName), marginX + 4, y + 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(87, 65, 52); // #574134 Warm Brown
  doc.text(
    ascii(`${statement.applicant.email} | ${statement.applicant.phone}`),
    marginX + 4,
    y + 16.5,
    { maxWidth: colW - 8 },
  );
  doc.text(
    ascii(
      `ID: ${statement.applicant.nationalIdNumber} | ${statement.applicant.nationality}${
        statement.applicant.gender !== 'Not specified'
          ? ` | ${statement.applicant.gender}`
          : ''
      }`,
    ),
    marginX + 4,
    y + 21.5,
    { maxWidth: colW - 8 },
  );
  doc.text(
    ascii(`Locality: ${statement.applicant.locality}`),
    marginX + 4,
    y + 26.5,
    { maxWidth: colW - 8 },
  );
  doc.text(
    ascii(
      `Edu: ${statement.applicant.educationLevel} | Lang: ${statement.applicant.languages}`,
    ),
    marginX + 4,
    y + 31.5,
    { maxWidth: colW - 8 },
  );
  doc.text(
    ascii(`Passport: ${statement.applicant.passportStatusLabel}`),
    marginX + 4,
    y + 36.5,
    { maxWidth: colW - 8 },
  );

  // Right Box: Case Scope
  const rightX = marginX + colW + boxGap + 4;
  doc.setTextColor(146, 64, 14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('STATEMENT SCOPE & CASE SUMMARY', rightX, y + 6);

  doc.setTextColor(31, 19, 13);
  doc.setFontSize(9.5);
  if (statement.cases.length === 1) {
    const c = statement.cases[0];
    doc.text(ascii(`${c.caseNumber} - ${c.jobTitle}`), rightX, y + 11.5, {
      maxWidth: colW - 8,
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(87, 65, 52);
    doc.text(ascii(`${c.employer} (${c.location})`), rightX, y + 17, {
      maxWidth: colW - 8,
    });
    doc.text(
      ascii(`Current Stage: ${c.stage} (${c.progressPercent}% complete)`),
      rightX,
      y + 22,
      { maxWidth: colW - 8 },
    );
    doc.text('Settlement Currency: Kenyan Shillings (KSh)', rightX, y + 27);
  } else if (statement.cases.length > 1) {
    doc.text(
      `All Active Applications (${statement.cases.length} Cases)`,
      rightX,
      y + 11.5,
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(87, 65, 52);
    const caseList = statement.cases.map((c) => c.caseNumber).join(', ');
    doc.text(ascii(`Cases: ${caseList}`), rightX, y + 17, {
      maxWidth: colW - 8,
    });
    doc.text(
      `Target Region: ${ascii(statement.applicant.targetRegion)}`,
      rightX,
      y + 24,
    );
  } else {
    doc.text('Pre-Screening & Passport Dossier', rightX, y + 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(87, 65, 52);
    doc.text('No active job applications opened yet.', rightX, y + 17);
    doc.text(
      `Target Region: ${ascii(statement.applicant.targetRegion)}`,
      rightX,
      y + 22.5,
    );
  }

  y += dossierHeight + 6;

  // 3-Column Financial Totals Strip
  const kpiGap = 3;
  const kpiW = (contentWidth - kpiGap * 2) / 3;
  const kpiH = 19;

  const drawKpi = (
    idx: number,
    label: string,
    value: string,
    sub: string,
    variant: 'neutral' | 'amber',
  ) => {
    const x = marginX + idx * (kpiW + kpiGap);
    if (variant === 'amber') {
      doc.setFillColor(254, 243, 199); // #FEF3C7 Butter Gold
      doc.setDrawColor(245, 158, 11); // #F59E0B Warm Amber
    } else {
      doc.setFillColor(255, 252, 246);
      doc.setDrawColor(230, 215, 195);
    }
    doc.roundedRect(x, y, kpiW, kpiH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(
      variant === 'amber' ? 146 : 120,
      variant === 'amber' ? 64 : 94,
      variant === 'amber' ? 14 : 79,
    );
    doc.text(label, x + 4, y + 5.5);

    doc.setFontSize(12);
    doc.setTextColor(31, 19, 13);
    doc.text(ascii(value), x + 4, y + 12.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(87, 65, 52);
    doc.text(ascii(sub), x + 4, y + 16.5);
  };

  drawKpi(
    0,
    'TOTAL SCHEDULED FEES',
    formatKes(statement.totals.scheduledKes),
    `${statement.totals.itemCount} itemized milestone(s)`,
    'neutral',
  );
  drawKpi(
    1,
    'TOTAL PAID TO DATE',
    formatKes(statement.totals.paidKes),
    `${statement.totals.paidCount} verified receipt(s)`,
    'amber',
  );
  drawKpi(
    2,
    'REMAINING BALANCE',
    formatKes(statement.totals.remainingKes),
    `${statement.totals.pendingCount} pending item(s)`,
    'neutral',
  );

  y += kpiH + 8;

  // Section 1: Itemized Fee Ledger
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(31, 19, 13);
  doc.text('1. Itemized Fee Ledger', marginX, y);
  y += 3;

  const drawLedgerTableHeader = () => {
    doc.setFillColor(35, 22, 16); // #231610 Rich Espresso
    doc.rect(marginX, y, contentWidth, 8, 'F');
    doc.setTextColor(250, 204, 21); // #FACC15 Gold Header Labels
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('STEP / CASE', marginX + 3, y + 5.3);
    doc.text('FEE ITEM & CATEGORY', marginX + 36, y + 5.3);
    doc.text('PAYER', marginX + 108, y + 5.3);
    doc.text('STATUS / RECEIPT', marginX + 128, y + 5.3);
    doc.text('AMOUNT', pageWidth - marginX - 3, y + 5.3, { align: 'right' });
    y += 8;
  };

  drawLedgerTableHeader();

  if (statement.itemizedFees.length === 0) {
    doc.setFillColor(250, 245, 235);
    doc.setDrawColor(230, 215, 195);
    doc.rect(marginX, y, contentWidth, 12, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(87, 65, 52);
    doc.text('No milestone fee rows scheduled for the selected scope.', marginX + 4, y + 7.5);
    y += 16;
  } else {
    statement.itemizedFees.forEach((row, index) => {
      const descLines = doc.splitTextToSize(ascii(row.feeLabel), 68);
      const stepSub = row.isPassportFee ? 'eCitizen' : row.caseNumber;
      const statusText =
        row.status === 'Paid'
          ? `PAID (${row.paymentReference || row.paidDate || 'Verified'})`
          : row.status === 'Waived'
            ? 'WAIVED'
            : 'PENDING';
      const statusLines = doc.splitTextToSize(ascii(statusText), 38);
      const lineCount = Math.max(descLines.length, statusLines.length, 1);
      const rowHeight = Math.max(11, 5 + lineCount * 4 + 2);

      if (y + rowHeight > pageHeight - 22) {
        doc.addPage();
        drawHeaderBanner(true);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(31, 19, 13);
        doc.text('1. Itemized Fee Ledger (Continued)', marginX, y);
        y += 3;
        drawLedgerTableHeader();
      }

      if (index % 2 === 1) {
        doc.setFillColor(250, 245, 235);
        doc.rect(marginX, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(235, 224, 208);
      doc.line(marginX, y + rowHeight, marginX + contentWidth, y + rowHeight);

      // Step / Case
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(31, 19, 13);
      doc.text(
        row.isPassportFee ? 'PRE-00' : `STEP 0${row.stepOrder}`,
        marginX + 3,
        y + 5,
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(120, 94, 79);
      doc.text(ascii(stepSub), marginX + 3, y + 9);

      // Description & Category
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(31, 19, 13);
      doc.text(descLines, marginX + 36, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(120, 94, 79);
      doc.text(ascii(row.category), marginX + 36, y + 5 + descLines.length * 3.8);

      // Payer
      doc.setFontSize(7.5);
      doc.setTextColor(87, 65, 52);
      doc.text(
        row.payer === 'Employer Covered' ? 'Employer' : 'Applicant',
        marginX + 108,
        y + 5.2,
      );

      // Status / Ref
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      if (row.status === 'Paid') {
        doc.setTextColor(4, 120, 87);
      } else if (row.status === 'Waived') {
        doc.setTextColor(87, 65, 52);
      } else {
        doc.setTextColor(146, 64, 14);
      }
      doc.text(statusLines, marginX + 128, y + 5.2);

      // Amount
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(31, 19, 13);
      doc.text(ascii(row.amountFormatted), pageWidth - marginX - 3, y + 5.5, {
        align: 'right',
      });

      y += rowHeight;
    });

    // Ledger Summary Total Row
    doc.setFillColor(254, 243, 199); // #FEF3C7 Butter Gold Total Strip
    doc.rect(marginX, y, contentWidth, 9, 'F');
    doc.setDrawColor(217, 119, 6);
    doc.line(marginX, y + 9, marginX + contentWidth, y + 9);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(31, 19, 13);
    doc.text('LEDGER TOTALS', marginX + 3, y + 5.8);
    doc.setTextColor(4, 120, 87);
    doc.text(
      `Paid: ${ascii(formatKes(statement.totals.paidKes))}`,
      marginX + 115,
      y + 5.8,
    );
    doc.setTextColor(31, 19, 13);
    doc.text(
      ascii(formatKes(statement.totals.scheduledKes)),
      pageWidth - marginX - 3,
      y + 5.8,
      { align: 'right' },
    );
    y += 15;
  }

  // Section 2: Payment History & Receipts
  ensureSpace(28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(31, 19, 13);
  doc.text('2. Verified Payment History & Receipts', marginX, y);
  y += 3;

  const drawHistoryHeader = () => {
    doc.setFillColor(59, 35, 23); // #3B2317 Warm Roasted Brown
    doc.rect(marginX, y, contentWidth, 8, 'F');
    doc.setTextColor(250, 204, 21); // #FACC15
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('DATE', marginX + 3, y + 5.3);
    doc.text('RECEIPT REFERENCE', marginX + 27, y + 5.3);
    doc.text('METHOD', marginX + 68, y + 5.3);
    doc.text('DESCRIPTION', marginX + 104, y + 5.3);
    doc.text('AMOUNT', pageWidth - marginX - 3, y + 5.3, { align: 'right' });
    y += 8;
  };

  drawHistoryHeader();

  if (statement.paymentHistory.length === 0) {
    doc.setFillColor(250, 245, 235);
    doc.setDrawColor(230, 215, 195);
    doc.rect(marginX, y, contentWidth, 12, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(87, 65, 52);
    doc.text(
      'No verified milestone or passport payments recorded yet.',
      marginX + 4,
      y + 7.5,
    );
    y += 16;
  } else {
    statement.paymentHistory.forEach((evt, idx) => {
      const descLines = doc.splitTextToSize(ascii(evt.description), 62);
      const rowH = Math.max(10, 4 + descLines.length * 4 + 2);

      if (y + rowH > pageHeight - 22) {
        doc.addPage();
        drawHeaderBanner(true);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(31, 19, 13);
        doc.text('2. Verified Payment History & Receipts (Continued)', marginX, y);
        y += 3;
        drawHistoryHeader();
      }

      if (idx % 2 === 1) {
        doc.setFillColor(250, 245, 235);
        doc.rect(marginX, y, contentWidth, rowH, 'F');
      }
      doc.setDrawColor(235, 224, 208);
      doc.line(marginX, y + rowH, marginX + contentWidth, y + rowH);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(87, 65, 52);
      doc.text(ascii(evt.date), marginX + 3, y + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(4, 120, 87);
      doc.text(ascii(evt.paymentReference), marginX + 27, y + 5.5, {
        maxWidth: 39,
      });

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(87, 65, 52);
      doc.text(ascii(evt.methodLabel), marginX + 68, y + 5.5, { maxWidth: 34 });

      doc.setTextColor(31, 19, 13);
      doc.text(descLines, marginX + 104, y + 5.2);

      doc.setFont('helvetica', 'bold');
      doc.text(ascii(evt.amountFormatted), pageWidth - marginX - 3, y + 5.5, {
        align: 'right',
      });

      y += rowH;
    });
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(230, 215, 195);
    doc.line(marginX, pageHeight - 14, pageWidth - marginX, pageHeight - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 94, 79);
    doc.text(
      'Paybill 522533 | Account: DIASPORAPATH | Computer-generated relocation fee summary',
      marginX,
      pageHeight - 9,
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 9, {
      align: 'right',
    });
  }

  const fileName = formatFeeStatementFilename(statement);
  const blob = doc.output('blob');
  if (options?.autoDownload !== false) {
    doc.save(fileName);
  }
  return { fileName, blob };
}
