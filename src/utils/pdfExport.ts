import { jsPDF } from 'jspdf';
import { Bond, Cashflow } from '../types';
import { getPortfolioSummary, generateBondCashflows, formatUGX } from './bondMath';

/**
 * Generates and downloads a beautifully styled PDF report of the user's Ugandan Bond Portfolio.
 */
export function exportPortfolioToPDF(
  bonds: Bond[],
  todayStr: string,
  userEmail: string,
  userName: string
) {
  // Create instance of jsPDF in Portrait, millimeters, A4 size
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const contentWidth = pageWidth - 2 * marginX; // 182mm

  // Color palette
  const cNileBlue = [11, 48, 84]; // #0B3054
  const cRefinedGold = [212, 175, 55]; // #D4AF37
  const cDeepSlate = [30, 41, 59]; // #1E293B
  const cLightGray = [241, 245, 249]; // #F1F5F9
  const cBorderGray = [226, 232, 240]; // #E2E8F0
  const cPlaceholderBody = [100, 116, 139]; // #64748B
  const cfColWidths = [24, 44, 24, 30, 30, 30]; // Sums up to 182

  // Get Summary Metrics
  const summary = getPortfolioSummary(bonds, todayStr);

  // Compile Cashflows
  const allCashflows: Cashflow[] = [];
  bonds.forEach((bond) => {
    allCashflows.push(...generateBondCashflows(bond, todayStr));
  });
  // Sort upcoming chronologically
  const upcomingCashflows = allCashflows
    .filter((cf) => cf.status === 'upcoming')
    .sort((a, b) => a.date.localeCompare(b.date));

  let y = 18;

  // Helper: check page limit & add page with header if overflow
  function checkPageOverflow(spaceRequired: number) {
    if (y + spaceRequired > pageHeight - 20) {
      doc.addPage();
      y = 20; // reset y inside the new page margins
      return true;
    }
    return false;
  }

  // Helper: draw table headers for cashflows
  function drawCashflowHeader(yOffset: number) {
    doc.setFillColor(cLightGray[0], cLightGray[1], cLightGray[2]);
    doc.rect(marginX, yOffset, contentWidth, 7, 'F');
    
    doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);

    const cfColNames = ['RELEASE DATE', 'SECURITY DESCRIPTION', 'PAYMENT TYPE', 'GROSS AMOUNT', 'WHT AMOUNT', 'NET CASH INFLOW'];

    let xCfOffset = marginX;
    cfColNames.forEach((name, i) => {
      if (['GROSS AMOUNT', 'WHT AMOUNT', 'NET CASH INFLOW'].includes(name)) {
        doc.text(name, xCfOffset + cfColWidths[i] - 1, yOffset + 5, { align: 'right' });
      } else {
        doc.text(name, xCfOffset + 1, yOffset + 5);
      }
      xCfOffset += cfColWidths[i];
    });
  }

  // --- PAGE 1 DESIGN ---

  // 1. Premium Document Frame Header (Top Banner)
  doc.setFillColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.rect(0, 0, pageWidth, 12, 'F');
  
  // Golden thin accent bar
  doc.setFillColor(cRefinedGold[0], cRefinedGold[1], cRefinedGold[2]);
  doc.rect(0, 12, pageWidth, 1.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('RECONCILED INVESTMENT LEDGER', marginX, 8);
  doc.text('OFFICIAL STATEMENT', pageWidth - marginX - 40, 8);

  y = 24;

  // 2. Main Title & Branding
  doc.setTextColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('UGANDA TREASURY TRACKER', marginX, y);
  
  y += 10;

  // 3. Statement Metadata Box (Multi-column)
  doc.setDrawColor(cBorderGray[0], cBorderGray[1], cBorderGray[2]);
  doc.setFillColor(cLightGray[0], cLightGray[1], cLightGray[2]);
  doc.rect(marginX, y, contentWidth, 24, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.text('ACCOUNT HOLDER DETAILS', marginX + 5, y + 5);
  
  doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
  doc.setFont('helvetica', 'normal');
  doc.text(`Identifier: ${userName || 'Active Investor'}`, marginX + 5, y + 10);
  doc.text(`Logged Email: ${userEmail || 'offline@google.auth'}`, marginX + 5, y + 14);

  // Right column of Metadata box
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.text('DOCUMENT CONTEXT', marginX + 100, y + 5);
  
  doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
  doc.setFont('helvetica', 'normal');
  const refNum = `UT-${todayStr.replace(/-/g, '')}-${bonds.length}`;
  doc.text(`Report Ref: ${refNum}`, marginX + 100, y + 10);
  doc.text(`System Valuation Date: ${todayStr}`, marginX + 100, y + 14);
  doc.text(`Security Class: Bank of Uganda Securities`, marginX + 100, y + 18);

  y += 30;

  // 4. Financial Statistics Grid (Solid Nile Blue Grid Blocks)
  doc.setFillColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.rect(marginX, y, contentWidth, 24, 'F');

  // Draw 3 dividers inside the stat banner
  doc.setDrawColor(20, 68, 114);
  doc.setLineWidth(0.4);
  const wMetricCol = contentWidth / 4;
  doc.line(marginX + wMetricCol, y + 3, marginX + wMetricCol, y + 21);
  doc.line(marginX + wMetricCol * 2, y + 3, marginX + wMetricCol * 2, y + 21);
  doc.line(marginX + wMetricCol * 3, y + 3, marginX + wMetricCol * 3, y + 21);

  // Labels and Values inside Stats Banner
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  doc.text('TOTAL FACE VALUE', marginX + 4, y + 6);
  doc.text('TOTAL INVESTED COST', marginX + wMetricCol + 4, y + 6);
  doc.text('ANNUAL NET INFLOWS', marginX + wMetricCol * 2 + 4, y + 6);
  doc.text('AVG COUPON / YTM', marginX + wMetricCol * 3 + 4, y + 6);

  // Print Values in Gold / White
  doc.setFontSize(10);
  doc.setTextColor(cRefinedGold[0], cRefinedGold[1], cRefinedGold[2]);
  doc.setFont('helvetica', 'bold');
  
  // Format values
  const fvStr = formatUGX(summary.totalFaceValue);
  const costStr = formatUGX(summary.totalCost);
  const annualNetStr = formatUGX(summary.totalAnnualCouponNet);
  const avgRateStr = `${summary.averageCouponRate.toFixed(2)}% / ${summary.averageTradedYield.toFixed(2)}%`;

  // Draw value text
  doc.text(fvStr, marginX + 4, y + 15);
  doc.text(costStr, marginX + wMetricCol + 4, y + 15);
  doc.text(annualNetStr, marginX + wMetricCol * 2 + 4, y + 15);
  doc.text(avgRateStr, marginX + wMetricCol * 3 + 4, y + 15);

  // Help footer under metric row
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(5.5);
  doc.setFont('helvetica', 'normal');
  doc.text('* Principal and coupons values displayed above are computed recursively based on official ledger yields.', marginX + 4, y + 21);

  y += 34;

  // 5. Section 1: Active Bond Inventory
  doc.setTextColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('ACTIVE SECURITY HOLDINGS (INVENTORY)', marginX, y);

  // Horizontal guide line
  y += 2;
  doc.setLineWidth(0.6);
  doc.setDrawColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.line(marginX, y, marginX + contentWidth, y);

  y += 5;

  if (bonds.length === 0) {
    // Empty state
    doc.setFillColor(cLightGray[0], cLightGray[1], cLightGray[2]);
    doc.rect(marginX, y, contentWidth, 18, 'F');
    doc.setTextColor(cPlaceholderBody[0], cPlaceholderBody[1], cPlaceholderBody[2]);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('No active government bonds registered in this account. Head over to the dashboard to begin loading assets.', marginX + 6, y + 10);
    y += 25;
  } else {
    // Inventory Table Header
    doc.setFillColor(cLightGray[0], cLightGray[1], cLightGray[2]);
    doc.rect(marginX, y, contentWidth, 7, 'F');
    
    doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);

    // Columns width maps
    const colWidths = [24, 38, 16, 16, 24, 24, 22, 18]; // Sums up to 182
    const colNames = ['ISIN CODE', 'SECURITY DESCRIPTION', 'COUPON', 'YIELD (YTM)', 'FACE VALUE', 'PURCHASE COST', 'MATURITY', 'WHT %'];
    
    let xOffset = marginX;
    colNames.forEach((name, i) => {
      // Right align numbers
      if (['FACE VALUE', 'PURCHASE COST', 'COUPON', 'YIELD (YTM)', 'WHT %'].includes(name)) {
        doc.text(name, xOffset + colWidths[i] - 1, y + 5, { align: 'right' });
      } else {
        doc.text(name, xOffset + 1, y + 5);
      }
      xOffset += colWidths[i];
    });

    y += 7.2;

    // Table rows
    bonds.forEach((bond, rowIdx) => {
      checkPageOverflow(10); // check if row fits
      
      // Zebra striping
      if (rowIdx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(marginX, y, contentWidth, 8.5, 'F');
      }

      // Draw subtle row divider
      doc.setDrawColor(cBorderGray[0], cBorderGray[1], cBorderGray[2]);
      doc.setLineWidth(0.2);
      doc.line(marginX, y + 8.5, marginX + contentWidth, y + 8.5);

      doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);

      let xCurrent = marginX;
      
      // ISIN Code (col index 0)
      doc.setFont('helvetica', 'bold');
      doc.text(bond.isin || 'N/A', xCurrent + 1, y + 4.8);
      xCurrent += colWidths[0];

      // Description (col index 1)
      doc.setFont('helvetica', 'normal');
      doc.text(bond.name.slice(0, 24), xCurrent + 1, y + 4.0);
      if (bond.broker) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(cPlaceholderBody[0], cPlaceholderBody[1], cPlaceholderBody[2]);
        doc.text(`Bank: ${bond.broker}`, xCurrent + 1, y + 7.2);
      }
      // Reset text style for subsequent columns
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
      xCurrent += colWidths[1];

      // Coupon Rate % (col index 2) - Right aligned
      const rateStr = `${bond.couponRate.toFixed(2)}%`;
      doc.text(rateStr, xCurrent + colWidths[2] - 1, y + 4.8, { align: 'right' });
      xCurrent += colWidths[2];

      // Yield (YTM) % (col index 3) - Right aligned
      const ytmStr = `${(bond.tradedYield ?? bond.couponRate).toFixed(2)}%`;
      doc.text(ytmStr, xCurrent + colWidths[3] - 1, y + 4.8, { align: 'right' });
      xCurrent += colWidths[3];

      // Face Value (col index 4) - Right aligned
      const fvValStr = formatUGX(bond.faceValue).replace('UGX', '').trim();
      doc.text(fvValStr, xCurrent + colWidths[4] - 1, y + 4.8, { align: 'right' });
      xCurrent += colWidths[4];

      // Purchase Cost (col index 5) - Right aligned
      const costValStr = formatUGX(bond.purchaseCost).replace('UGX', '').trim();
      doc.text(costValStr, xCurrent + colWidths[5] - 1, y + 4.8, { align: 'right' });
      xCurrent += colWidths[5];

      // Maturity Date (col index 6) - Left aligned
      doc.text(bond.maturityDate || 'N/A', xCurrent + 1, y + 4.8);
      xCurrent += colWidths[6];

      // Withholding Tax (col index 7) - Right aligned
      doc.text(`${bond.whtRate}%`, xCurrent + colWidths[7] - 1, y + 4.8, { align: 'right' });

      y += 8.5;
    });

    y += 8;
  }

  // 6. Section 2: Cashflow schedule
  checkPageOverflow(25); // verify if room for header and first rows exist on current page

  doc.setTextColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('PROJECTED INFLOW SCHEDULE (UPCOMING CASHFLOWS)', marginX, y);

  y += 2;
  doc.setLineWidth(0.6);
  doc.setDrawColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
  doc.line(marginX, y, marginX + contentWidth, y);

  y += 5;

  if (upcomingCashflows.length === 0) {
    // Empty state
    doc.setFillColor(cLightGray[0], cLightGray[1], cLightGray[2]);
    doc.rect(marginX, y, contentWidth, 18, 'F');
    doc.setTextColor(cPlaceholderBody[0], cPlaceholderBody[1], cPlaceholderBody[2]);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('No upcoming coupon payments or senior debt maturities scheduled.', marginX + 6, y + 10);
    y += 20;
  } else {
    // Cashflow table layout
    drawCashflowHeader(y);
    y += 7.2;

    upcomingCashflows.forEach((cf, rowIdx) => {
      const wasNewPage = checkPageOverflow(10);
      if (wasNewPage) {
        drawCashflowHeader(y);
        y += 7.2;
      }

      // Zebra striping
      if (rowIdx % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(marginX, y, contentWidth, 8.5, 'F');
      }

      // Border lines
      doc.setDrawColor(cBorderGray[0], cBorderGray[1], cBorderGray[2]);
      doc.setLineWidth(0.2);
      doc.line(marginX, y + 8.5, marginX + contentWidth, y + 8.5);

      doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);

      let xRowVal = marginX;

      // Event execution date
      doc.setFont('helvetica', 'bold');
      doc.text(cf.date, xRowVal + 1, y + 4.8);

      // Desc
      doc.setFont('helvetica', 'normal');
      doc.text(cf.bondName.slice(0, 24), xRowVal + cfColWidths[0] + 1, y + 4.0);
      
      const bond = bonds.find(b => b.id === cf.bondId);
      if (bond?.broker) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.5);
        doc.setTextColor(cPlaceholderBody[0], cPlaceholderBody[1], cPlaceholderBody[2]);
        doc.text(`Bank: ${bond.broker}`, xRowVal + cfColWidths[0] + 1, y + 7.2);
      }

      // Reset text style for subsequent columns
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);

      // Type (Coupon or Maturity)
      if (cf.type === 'Maturity') {
        doc.setTextColor(cRefinedGold[0], cRefinedGold[1], cRefinedGold[2]);
        doc.text('Maturity + Cpn', xRowVal + cfColWidths[0] + cfColWidths[1] + 1, y + 4.8);
      } else {
        doc.setTextColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
        doc.text('Coupon Paid', xRowVal + cfColWidths[0] + cfColWidths[1] + 1, y + 4.8);
      }

      // Gross Coupon Amount
      doc.setTextColor(cDeepSlate[0], cDeepSlate[1], cDeepSlate[2]);
      doc.setFont('helvetica', 'normal');
      const grossStr = formatUGX(cf.grossAmount).replace('UGX', '').trim();
      doc.text(grossStr, xRowVal + cfColWidths[0] + cfColWidths[1] + cfColWidths[2] + cfColWidths[3] - 1, y + 4.8, { align: 'right' });

      // WHT Amount
      const whtStr = formatUGX(cf.whtAmount).replace('UGX', '').trim();
      doc.text(whtStr, xRowVal + cfColWidths[0] + cfColWidths[1] + cfColWidths[2] + cfColWidths[3] + cfColWidths[4] - 1, y + 4.8, { align: 'right' });

      // Net Amount (If Maturity type, we sum the principal refund too!)
      const dispNetVal = cf.type === 'Maturity' ? (cf.netAmount + cf.principalAmount) : cf.netAmount;
      const netStr = formatUGX(dispNetVal).replace('UGX', '').trim();
      doc.setFont('helvetica', 'bold');
      doc.text(netStr, xRowVal + cfColWidths[0] + cfColWidths[1] + cfColWidths[2] + cfColWidths[3] + cfColWidths[4] + cfColWidths[5] - 1, y + 4.8, { align: 'right' });

      y += 8.5;
    });
  }

  // --- SECOND PASS: Headers, Footers and Watermarks ---
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Draw Footer Area
    doc.setLineWidth(0.3);
    doc.setDrawColor(cBorderGray[0], cBorderGray[1], cBorderGray[2]);
    doc.line(marginX, pageHeight - 12, marginX + contentWidth, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(cPlaceholderBody[0], cPlaceholderBody[1], cPlaceholderBody[2]);
    doc.text('STATEMENT ISSUED FOR FINANCIAL TRACKING PURPOSES ONLY • SECURE CLOUD ENCRYPTED', marginX, pageHeight - 8);
    
    const pageNumStr = `Page ${i} of ${totalPages}`;
    doc.text(pageNumStr, pageWidth - marginX - doc.getTextWidth(pageNumStr), pageHeight - 8);

    // Draw simple background header watermark logo on page 2 onwards (so we look uniform)
    if (i > 1) {
      doc.setFillColor(cNileBlue[0], cNileBlue[1], cNileBlue[2]);
      doc.rect(0, 0, pageWidth, 8, 'F');
      
      doc.setFillColor(cRefinedGold[0], cRefinedGold[1], cRefinedGold[2]);
      doc.rect(0, 8, pageWidth, 0.8, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.text('UGANDA TREASURY PORTFOLIO STATEMENT', marginX, 5.5);
      doc.text(`Reference: ${refNum}`, pageWidth - marginX - doc.getTextWidth(`Reference: ${refNum}`), 5.5);
    }
  }

  // Trigger Save / Download in client browser
  doc.save(`ugandan_treasury_bonds_${todayStr}.pdf`);
}
