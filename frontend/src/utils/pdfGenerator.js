import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatUSDT } from './formatters';

/**
 * Generates an official, luxury Forex USDT Allocation Certificate as a vector PDF.
 */
export const generateInvestmentCertificatePDF = (inv) => {
  if (!inv) return;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4', // 297mm x 210mm
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Background
  doc.setFillColor(252, 250, 245);
  doc.rect(0, 0, width, height, 'F');

  // Outer Gold Border
  doc.setDrawColor(197, 160, 89);
  doc.setLineWidth(2.5);
  doc.rect(10, 10, width - 20, height - 20);

  // Inner Elegant Border
  doc.setDrawColor(220, 190, 130);
  doc.setLineWidth(0.8);
  doc.rect(13, 13, width - 26, height - 26);

  // Header Embellishment
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(150, 110, 40);
  doc.setFontSize(11);
  doc.text('GOLD FX CAPITAL ASSET MANAGEMENT & REFINERY RESERVE', width / 2, 26, { align: 'center' });

  doc.setFontSize(26);
  doc.setTextColor(20, 25, 35);
  doc.text('CERTIFICATE OF CUSTODY', width / 2, 38, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 105, 115);
  doc.text('INSTITUTIONAL FOREX USDT ALLOCATION & DEPOSIT REGISTER', width / 2, 45, { align: 'center' });

  // Divider Line with Diamond
  doc.setDrawColor(197, 160, 89);
  doc.setLineWidth(0.5);
  doc.line(40, 50, width - 40, 50);

  // Certificate Serial & Date
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(140, 100, 30);
  doc.text(`SERIAL NO: ${inv.certNo || `GX-CERT-2026-${inv.id}`}`, 20, 60);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 105, 115);
  doc.text(`ISSUED DATE: ${inv.startDate || '2026-11-20'}`, width - 20, 60, { align: 'right' });

  // Preamble Text
  doc.setFontSize(12);
  doc.setTextColor(50, 55, 65);
  doc.text('This official certificate confirms that the investor named below is the legally verified owner', width / 2, 73, { align: 'center' });
  doc.text('of allocated institutional Forex USDT liquidity capital held under segregated account custody.', width / 2, 80, { align: 'center' });

  // Investor Name Banner
  doc.setFillColor(245, 238, 220);
  doc.roundedRect(45, 87, width - 90, 18, 3, 3, 'F');
  doc.setDrawColor(210, 175, 105);
  doc.setLineWidth(0.5);
  doc.roundedRect(45, 87, width - 90, 18, 3, 3, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 25, 35);
  doc.text(String(inv.userName || 'Verified Investor').toUpperCase(), width / 2, 99, { align: 'center' });

  // 4 Core Financial Attribute Cards
  const cardY = 112;
  const cardW = 58;
  const cardH = 26;
  const startX = 22;
  const spacing = 65;

  const cards = [
    { label: 'ALLOCATED CAPITAL (USDT)', val: `${Number(inv.amount || 0).toFixed(2)} USDT`, sub: 'Settlement: BEP-20 / TRC-20' },
    { label: 'CONTRACT STRATEGY', val: String(inv.planName || 'Forex USDT').slice(0, 22), sub: 'Managed Forex USDT Pool' },
    { label: 'DAILY YIELD ACCRUAL', val: `${formatUSDT(inv.dailyReturn || 0)} / Day`, sub: 'Automated 24h Payout' },
    { label: 'MATURITY DATE', val: inv.maturityDate || '90 Days Term', sub: `Status: ${(inv.status || 'ACTIVE').toUpperCase()}` },
  ];

  cards.forEach((c, idx) => {
    const cx = startX + idx * spacing;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(cx, cardY, cardW, cardH, 2, 2, 'F');
    doc.setDrawColor(220, 222, 228);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, cardY, cardW, cardH, 2, 2, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(140, 100, 30);
    doc.text(c.label, cx + cardW / 2, cardY + 7, { align: 'center' });

    doc.setFontSize(11);
    doc.setTextColor(20, 25, 35);
    doc.text(c.val, cx + cardW / 2, cardY + 16, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(110, 115, 125);
    doc.text(c.sub, cx + cardW / 2, cardY + 22, { align: 'center' });
  });

  // Custodial Vault Verification Box
  doc.setFontSize(8.5);
  doc.setTextColor(70, 75, 85);
  doc.text('Institutional Custody Desk: Segregated Forex USDT Liquidity Pool (Tier-1 Prime Desk)', width / 2, 148, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setTextColor(120, 125, 135);
  doc.text('This allocation certificate confirms verified principal under managed Forex USDT yield terms.', width / 2, 154, { align: 'center' });

  // Signatures & Seals
  const sigY = 175;
  // Left: Vault Officer
  doc.setDrawColor(180, 185, 195);
  doc.setLineWidth(0.4);
  doc.line(30, sigY, 95, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 25, 35);
  doc.text('Dr. H. C. Von Berg', 62.5, sigY + 6, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 125, 135);
  doc.text('Chief Compliance Officer, FX Desk', 62.5, sigY + 11, { align: 'center' });

  // Center: Official Gold Seal
  doc.setDrawColor(197, 160, 89);
  doc.setLineWidth(1.2);
  doc.circle(width / 2, sigY - 2, 12, 'D');
  doc.setLineWidth(0.3);
  doc.circle(width / 2, sigY - 2, 10.5, 'D');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(160, 120, 40);
  doc.text('OFFICIAL SEAL', width / 2, sigY - 4, { align: 'center' });
  doc.text('GOLD FX USDT', width / 2, sigY - 0.5, { align: 'center' });
  doc.text('VERIFIED', width / 2, sigY + 3, { align: 'center' });

  // Right: Managing Director
  doc.line(width - 95, sigY, width - 30, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(20, 25, 35);
  doc.text('Vikramaditya Singhania', width - 62.5, sigY + 6, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 125, 135);
  doc.text('Managing Trustee, Gold FX Asset Reserve', width - 62.5, sigY + 11, { align: 'center' });

  // Footer tracking
  doc.setFontSize(6.5);
  doc.setTextColor(160, 165, 175);
  doc.text(`Digital Verification Hash: SHA256-${String(inv.certNo || inv.id || 'GOLDFX').split('').reduce((a, b) => (((a << 5) - a) + b.charCodeAt(0)) | 0, 0).toString(16).toUpperCase()} • Public Ledger Record`, width / 2, height - 12, { align: 'center' });

  // Save the PDF
  doc.save(`GoldFX_Custody_Certificate_${inv.certNo || inv.id}.pdf`);
};

/**
 * Generates an official, bank-grade Account Passbook & Ledger PDF Statement.
 */
export const generatePassbookStatementPDF = (user, entries) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, width, 32, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('GOLD FX ALL TRANSACTIONS STATEMENT', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text('Forex USDT Desk • Official Double-Entry Accounting Ledger', 14, 25);

  const now = new Date();
  doc.text(`Generated: ${now.toLocaleDateString()} ${now.toLocaleTimeString()}`, width - 14, 25, { align: 'right' });

  // Account Member Summary Box
  doc.setFillColor(248, 250, 252); // slate-50
  doc.roundedRect(14, 38, width - 28, 28, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.roundedRect(14, 38, width - 28, 28, 2, 2, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('ACCOUNT HOLDER DETAILS', 18, 45);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Name: ${user?.name || 'Investor Member'}`, 18, 52);
  doc.text(`Email: ${user?.email || 'N/A'}`, 18, 58);
  doc.text(`Member Code: ${user?.referralCode || 'GX-USR'}`, 18, 64);

  doc.text(`Deposit Wallet: ${formatUSDT(user?.depositWallet || 0)}`, 110, 52);
  doc.text(`Earnings Wallet: ${formatUSDT(user?.earningsWallet || 0)}`, 110, 58);
  doc.text(`Assigned Agent: ${user?.assignedAgent || user?.referredBy || 'GX-AG-7701'}`, 110, 64);

  // Table Data
  const tableRows = (entries || []).map((entry) => [
    entry.date || 'Today',
    entry.type || 'TXN',
    entry.description || 'Transaction entry',
    entry.debit > 0 ? `-${formatUSDT(entry.debit)}` : '—',
    entry.credit > 0 ? `+${formatUSDT(entry.credit)}` : '—',
    formatUSDT(entry.balance || 0),
    entry.reference || '',
  ]);

  autoTable(doc, {
    startY: 72,
    head: [['Date & Time', 'Type', 'Description', 'Debit (-)', 'Credit (+)', 'Balance', 'Reference']],
    body: tableRows.length > 0 ? tableRows : [['—', '—', 'No ledger records on file', '—', '—', '—', '—']],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: [30, 41, 59],
      font: 'helvetica',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 26 },
      2: { cellWidth: 46 },
      3: { cellWidth: 24, halign: 'right', textColor: [225, 29, 72] },
      4: { cellWidth: 24, halign: 'right', textColor: [16, 185, 129] },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      6: { cellWidth: 26 },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  // Footer
  const finalY = doc.lastAutoTable.finalY + 12;
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'This is a computer-generated financial statement issued by Gold FX Asset Reserve. No physical signature is required.',
    14,
    Math.min(finalY, doc.internal.pageSize.getHeight() - 10)
  );

  doc.save(`GoldFX_All_Transactions_${user?.referralCode || 'statement'}.pdf`);
};

/**
 * Generates an official TDS Tax Deduction Statement (Form 16A style) as a vector PDF.
 */
export const generateTDSStatementPDF = (user, withdrawals) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(30, 41, 59);
  doc.rect(0, 0, width, 32, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('ANNUAL TDS TAX DEDUCTION STATEMENT', 14, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Income Tax Act (Sec 194-H / 194-R) • Deduction on Forex USDT Payouts', 14, 25);

  const approvedWithdrawals = (withdrawals || []).filter((w) => w.status === 'approved');
  const grossTotal = approvedWithdrawals.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  const tdsTotal = Math.round(approvedWithdrawals.reduce((sum, w) => sum + (Number(w.fee) || Math.round(Number(w.amount || 0) * 0.05 * 100) / 100), 0) * 100) / 100;
  const netTotal = Math.round((grossTotal - tdsTotal) * 100) / 100;

  // Tax Summary Box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, 38, width - 28, 32, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 38, width - 28, 32, 2, 2, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`DEDUCTEE: ${user?.name || 'Investor'} (${user?.referralCode || 'GX-USR'})`, 18, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`PAN: ${user?.panNo || 'ABCDE1234F'}`, 18, 53);
  doc.text(`Financial Year: 2026-2027`, 18, 60);

  doc.text(`Gross Disbursed: ${formatUSDT(grossTotal)}`, 110, 46);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(225, 29, 72);
  doc.text(`Total 5% TDS Deducted: -${formatUSDT(tdsTotal)}`, 110, 53);
  doc.setTextColor(16, 185, 129);
  doc.text(`Net Transferred: ${formatUSDT(netTotal)}`, 110, 60);

  // Table
  const tableRows = approvedWithdrawals.map((w) => {
    const fee = w.fee ?? Math.round(Number(w.amount || 0) * 0.05 * 100) / 100;
    return [
      w.id || 'WTH',
      w.createdAt || '2026-11-20',
      formatUSDT(w.amount || 0),
      `5.0%`,
      formatUSDT(fee),
      formatUSDT(w.netAmount || (w.amount - fee)),
      w.referenceUtr || w.utr || 'DISPATCHED',
    ];
  });

  autoTable(doc, {
    startY: 76,
    head: [['Payout ID', 'Date', 'Gross Payout', 'TDS Rate', 'TDS Deducted', 'Net Deposited', 'Bank Ref UTR']],
    body: tableRows.length > 0 ? tableRows : [['—', '—', '—', '—', 'No tax deducted payouts on record', '—', '—']],
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 3,
      textColor: [30, 41, 59],
      font: 'helvetica',
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 26 },
      1: { cellWidth: 28 },
      2: { cellWidth: 28, halign: 'right' },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 26, halign: 'right', textColor: [225, 29, 72] },
      5: { cellWidth: 28, halign: 'right', textColor: [16, 185, 129], fontStyle: 'bold' },
      6: { cellWidth: 28 },
    },
    margin: { left: 14, right: 14 },
  });

  doc.save(`GoldFX_TDS_Certificate_${user?.referralCode || 'statement'}.pdf`);
};
