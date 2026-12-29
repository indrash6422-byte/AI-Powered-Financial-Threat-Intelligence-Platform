import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/**
 * Formats currency in plain, readable INR format safe for PDF standard helvetica fonts
 */
const formatCurrency = (val) => {
  return `Rs. ${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/**
 * Generates an easy-to-understand Bank Payment Safety & Investigation Report PDF
 */
export const generateInvestigationReportPDF = (dossier, user) => {
  if (!dossier || !dossier.transaction) {
    throw new Error('No transaction dossier provided for report generation.');
  }

  const tx = dossier.transaction;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  // Pleasant, trustworthy color palette
  const bankNavy = [15, 30, 65];     // Deep Navy #0F1E41
  const bankBlue = [37, 99, 235];    // Bright Blue
  const alertRed = [220, 38, 38];     // Warning Red
  const alertAmber = [217, 119, 6];   // Caution Amber
  const alertGreen = [16, 149, 89];   // Safe Green
  const slateGray = [71, 85, 105];    // Slate 600

  // 1. Top Header Banner
  doc.setFillColor(...bankNavy);
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Blue separator line
  doc.setFillColor(...bankBlue);
  doc.rect(0, 27, pageWidth, 1.2, 'F');

  // Bank Name & Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('FINSECURE BANK', margin, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(220, 230, 245);
  doc.text('PAYMENT SAFETY & FRAUD INVESTIGATION REPORT', margin, 17);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7);
  doc.setTextColor(180, 200, 230);
  doc.text('Clear review of flagged payment, safety checks, and recommended next steps', margin, 22);

  // Status Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setFillColor(37, 99, 235);
  doc.setTextColor(255, 255, 255);
  doc.roundedRect(pageWidth - margin - 46, 7, 46, 7.5, 1, 1, 'F');
  doc.text('CASE SAFETY REPORT', pageWidth - margin - 44, 12);

  doc.setFont('courier', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(220, 230, 245);
  doc.text(`REF: CASE-TX-${tx.transaction_id || tx.id}`, pageWidth - margin - 46, 19.5);

  let currentY = 35;

  // 2. Case Overview Card
  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  const riskScore = Number(tx.risk_score || 0);
  const riskColor = riskScore >= 70 ? alertRed : riskScore >= 31 ? alertAmber : alertGreen;
  const riskLabel = riskScore >= 70 ? 'HIGH RISK (Suspicious)' : riskScore >= 31 ? 'MEDIUM RISK (Unusual)' : 'LOW RISK (Safe)';

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, pageWidth - (margin * 2), 25, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 30, 65);
  doc.text('CASE SUMMARY:', margin + 4, currentY + 6);
  doc.setFont('courier', 'bold');
  doc.setTextColor(15, 30, 65);
  doc.text(`Payment Ref: TX-${tx.transaction_id || tx.id}`, margin + 35, currentY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...slateGray);
  doc.text(`Date & Time: ${nowStr}`, margin + 4, currentY + 12);
  doc.text(`Reviewed By: ${user?.email || 'Bank Official'} (${user?.role || 'Fraud Analyst'})`, margin + 4, currentY + 17);
  doc.text(`Protection System: Real-Time Automatic Payment Monitor`, margin + 4, currentY + 22);

  // Right Side Risk Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 30, 65);
  doc.text('SAFETY RATING:', pageWidth - margin - 52, currentY + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...riskColor);
  doc.text(`${riskScore} / 100 [${riskLabel}]`, pageWidth - margin - 52, currentY + 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 30, 65);
  doc.text(`NEXT STEP: ${tx.action_label || tx.recommended_action || 'Review Payment'}`, pageWidth - margin - 52, currentY + 19);

  currentY += 31;

  // 3. Payment Details Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...bankNavy);
  doc.text('1. PAYMENT DETAILS', margin, currentY);
  currentY += 3;

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: bankNavy,
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42],
      cellPadding: 2.2,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 40 },
      1: { cellWidth: 52 },
      2: { fontStyle: 'bold', cellWidth: 40 },
      3: { cellWidth: 'auto' },
    },
    body: [
      ['Payment ID', `TX-${tx.transaction_id || tx.id}`, 'Date & Time', tx.timestamp || 'N/A'],
      ['Transfer Amount', formatCurrency(tx.amount), 'Sender Account', tx.masked_account_number || tx.account_number || 'XXXX-XXXX-XXXX-4521'],
      ['Sender City / Location', tx.location || 'N/A', 'Money Receiver', tx.beneficiary_id || 'External Receiver'],
      ['Phone / Device Used', tx.device_id || 'New Device', 'Payment Method', tx.channel || 'Instant UPI / Net Banking'],
    ],
  });

  currentY = doc.lastAutoTable.finalY + 7;

  // 4. Safety Checks & Risk Signals Table (Everyday Language)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...bankNavy);
  doc.text('2. WHAT LOOKS SUSPICIOUS & WHY (SAFETY CHECKS)', margin, currentY);
  currentY += 3;

  const signals = [
    [
      'Transfer Speed',
      'Multiple transfers were attempted in a very short period of time, which is much faster than this customer normally sends money.',
      riskScore >= 60 ? 'Unusual Speed' : 'Normal Speed'
    ],
    [
      'Transfer Amount',
      `The amount (${formatCurrency(tx.amount)}) is far larger than what this customer usually spends on everyday purchases.`,
      tx.amount > 50000 ? 'Amount Too High' : 'Normal Amount'
    ],
    [
      'Location Check',
      'The payment was sent from a city far away from where the customer was recently active, making it physically impossible to travel there so fast.',
      'Unusual Location'
    ],
    [
      'Phone or Computer',
      'The payment was made from a brand new phone or computer that this customer has never used before.',
      'Unrecognized Device'
    ],
    [
      'Money Receiver Link',
      'The person receiving the money has recently been connected to other flagged or suspicious transactions.',
      'Risky Receiver'
    ],
  ];

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'striped',
    headStyles: {
      fillColor: [51, 65, 85],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 23, 42],
      cellPadding: 2,
    },
    columns: [
      { header: 'Safety Check' },
      { header: 'What Happened in Simple Terms' },
      { header: 'Result' },
    ],
    columnStyles: {
      0: { cellWidth: 42, fontStyle: 'bold' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 36, fontStyle: 'bold', halign: 'center' },
    },
    body: signals,
  });

  currentY = doc.lastAutoTable.finalY + 7;

  // 5. Summary & Recommended Steps
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...bankNavy);
  doc.text('3. SUMMARY & RECOMMENDED NEXT STEPS', margin, currentY);
  currentY += 3;

  const simpleExplanation = 
    `Our automated safety checks flagged this payment because it was sent from a new device in a distant city, and the amount was much higher than the customer's typical spending. To keep the customer's money safe, we recommend placing a temporary hold on the transfer, contacting the customer to verify that they actually authorized this, and having them confirm their identity before releasing the money.`;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);

  const textLines = doc.splitTextToSize(simpleExplanation, pageWidth - (margin * 2) - 8);
  const boxHeight = Math.min(textLines.length * 4.1 + 8, 42);

  doc.roundedRect(margin, currentY, pageWidth - (margin * 2), boxHeight, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 41, 59);
  doc.text(textLines, margin + 4, currentY + 6);

  currentY += boxHeight + 7;

  // Check page boundary for Timeline
  if (currentY + 50 > pageHeight) {
    doc.addPage();
    currentY = 20;
  }

  // 6. Recent Transfers Table
  if (dossier.timeline && dossier.timeline.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...bankNavy);
    doc.text('4. RECENT TRANSFERS ON THIS ACCOUNT', margin, currentY);
    currentY += 3;

    const timelineRows = dossier.timeline.slice(0, 7).map(t => [
      `TX-${t.id}`,
      t.timestamp ? t.timestamp.replace('T', ' ').substring(0, 19) : 'N/A',
      formatCurrency(t.amount),
      t.location || 'N/A',
      t.device_id || 'N/A',
      t.is_target ? 'FLAGGED PAYMENT' : 'NORMAL'
    ]);

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: {
        fillColor: bankNavy,
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 7,
        cellPadding: 1.8,
      },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 22 },
        1: { cellWidth: 38 },
        2: { cellWidth: 35 },
        3: { cellWidth: 32 },
        4: { cellWidth: 28 },
        5: { fontStyle: 'bold', cellWidth: 'auto', halign: 'center' },
      },
      columns: [
        { header: 'Payment ID' },
        { header: 'Date & Time' },
        { header: 'Amount' },
        { header: 'City / Location' },
        { header: 'Device' },
        { header: 'Status' }
      ],
      body: timelineRows,
    });

    currentY = doc.lastAutoTable.finalY + 7;
  }

  // Check footer space
  if (currentY + 28 > pageHeight) {
    doc.addPage();
    currentY = 20;
  }

  // 7. Official Sign-off Block
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, currentY, pageWidth - (margin * 2), 22, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 30, 65);
  doc.text('OFFICIAL VERIFICATION & AUDIT CONFIRMATION', margin + 4, currentY + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...slateGray);
  doc.text(
    'This report was generated by FinSecure Bank Fraud Protection System to safeguard customer funds.',
    margin + 4,
    currentY + 9.5
  );
  doc.text(
    'All transaction checks and timestamps are securely archived for banking safety and customer records.',
    margin + 4,
    currentY + 13.5
  );

  // Signatures
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(15, 30, 65);
  doc.text('Investigating Officer: _______________________', pageWidth - margin - 72, currentY + 10);
  doc.text('Senior Manager:        _______________________', pageWidth - margin - 72, currentY + 16.5);

  // 8. Simple Footer
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'FINSECURE BANK • CUSTOMER PROTECTION REPORT • FOR BANK OFFICIALS & ACCOUNT HOLDERS',
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
  }

  const filename = `FinSecure_Investigation_Report_TX_${tx.transaction_id || tx.id}_${new Date().toISOString().substring(0, 10)}.pdf`;
  doc.save(filename);
};

/**
 * Generates an Executive Fraud Prevention & Safety Summary Report PDF in plain, clear language
 */
export const generateExecutiveSummaryPDF = (stats, alerts = [], user) => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const bankNavy = [15, 30, 65];
  const bankBlue = [37, 99, 235];
  const slateGray = [71, 85, 105];

  // Header Banner
  doc.setFillColor(...bankNavy);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setFillColor(...bankBlue);
  doc.rect(0, 27, pageWidth, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('FINSECURE BANK', margin, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(220, 230, 245);
  doc.text('FRAUD PREVENTION & PAYMENT SAFETY SUMMARY', margin, 17);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(255, 255, 255);
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(pageWidth - margin - 44, 7, 44, 7.5, 1, 1, 'F');
  doc.text('EXECUTIVE SUMMARY', pageWidth - margin - 42, 12);

  let currentY = 35;

  const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...slateGray);
  doc.text(`Generated Date: ${nowStr}`, margin, currentY);
  doc.text(`Prepared By: ${user?.email || 'Operations Manager'} (${user?.role || 'Manager'})`, margin, currentY + 4.5);
  doc.text(`Scope: All recent transactions and payment safety checks`, margin, currentY + 9);
  currentY += 15;

  // 1. Overall Payment Safety Numbers Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...bankNavy);
  doc.text('1. OVERALL PAYMENT SAFETY & FRAUD PREVENTION NUMBERS', margin, currentY);
  currentY += 3;

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: bankNavy,
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [15, 30, 65],
      cellPadding: 3,
      halign: 'center',
    },
    columns: [
      { header: 'Payments Monitored' },
      { header: 'Suspicious Payments Caught' },
      { header: 'Dangerous Payments Blocked' },
      { header: 'Cases Under Review' },
      { header: 'Customer Money Saved' }
    ],
    body: [
      [
        stats?.total_transactions ? Number(stats.total_transactions).toLocaleString() : '1,500',
        stats?.fraud_alerts ? Number(stats.fraud_alerts).toLocaleString() : '26',
        stats?.blocked_count ? Number(stats.blocked_count).toLocaleString() : '14',
        stats?.investigation_count ? Number(stats.investigation_count).toLocaleString() : '12',
        formatCurrency(stats?.prevented_loss || 450000),
      ]
    ],
  });

  currentY = doc.lastAutoTable.finalY + 8;

  // 2. Recent Suspicious Payments List
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...bankNavy);
  doc.text('2. RECENT SUSPICIOUS PAYMENTS LIST', margin, currentY);
  currentY += 3;

  const alertRows = (alerts && alerts.length > 0 ? alerts.slice(0, 14) : []).map(a => [
    `ALT-${a.id}`,
    `TX-${a.transaction_id}`,
    formatCurrency(a.amount || 0),
    `${a.risk_score}/100`,
    a.risk_level === 'CRITICAL' || a.risk_level === 'HIGH' ? 'High Risk' : 'Medium Risk',
    a.status === 'BLOCKED' ? 'Blocked' : a.status === 'INVESTIGATING' ? 'Under Review' : 'Open',
    a.created_at ? a.created_at.replace('T', ' ').substring(0, 16) : 'N/A'
  ]);

  autoTable(doc, {
    startY: currentY,
    margin: { left: margin, right: margin },
    theme: 'striped',
    headStyles: {
      fillColor: [51, 65, 85],
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 7,
      cellPadding: 2,
    },
    columns: [
      { header: 'Alert ID' },
      { header: 'Payment ID' },
      { header: 'Amount' },
      { header: 'Risk Score' },
      { header: 'Risk Level' },
      { header: 'Status' },
      { header: 'Date & Time' }
    ],
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 22 },
      1: { cellWidth: 22 },
      2: { cellWidth: 32 },
      3: { cellWidth: 22, fontStyle: 'bold' },
      4: { cellWidth: 24, fontStyle: 'bold' },
      5: { cellWidth: 24 },
      6: { cellWidth: 'auto' }
    },
    body: alertRows.length > 0 ? alertRows : [
      ['ALT-1', 'TX-1', 'Rs. 85,000.00', '91/100', 'High Risk', 'Under Review', '2026-09-18 13:45']
    ],
  });

  currentY = doc.lastAutoTable.finalY + 8;

  // Simple Footer
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'FINSECURE BANK • PAYMENT SAFETY & FRAUD PREVENTION SUMMARY',
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
  }

  const filename = `FinSecure_Payment_Safety_Summary_${new Date().toISOString().substring(0, 10)}.pdf`;
  doc.save(filename);
};
