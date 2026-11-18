/**
 * Apex Horizon Motors — Unified Vehicle Costing & Financial Calculation Engine
 * 
 * Formula:
 * Actual Vehicle Cost = Purchase Cost + Repair Cost + Parts Cost + Labour Cost + RTO/Documentation + Transportation + Other Expenses
 * Suggested Selling Price = Actual Vehicle Cost + Desired Profit Margin
 * Expected Profit = Suggested Selling Price - Actual Vehicle Cost
 * Actual Profit after sale = Final Sale Price - Actual Vehicle Cost
 */

export function calculateActualVehicleCost({
  purchaseCost = 0,
  repairCost = 0,
  partsCost = 0,
  labourCost = 0,
  rtoCost = 0,
  transportCost = 0,
  otherCost = 0
}) {
  const purchase = Math.max(0, Number(purchaseCost) || 0);
  const repair = Math.max(0, Number(repairCost) || 0);
  const parts = Math.max(0, Number(partsCost) || 0);
  const labour = Math.max(0, Number(labourCost) || 0);
  const rto = Math.max(0, Number(rtoCost) || 0);
  const transport = Math.max(0, Number(transportCost) || 0);
  const other = Math.max(0, Number(otherCost) || 0);

  return Math.round((purchase + repair + parts + labour + rto + transport + other) * 100) / 100;
}

export function calculateSuggestedSellingPrice(actualVehicleCost, desiredMarginPercent = 15) {
  const cost = Math.max(0, Number(actualVehicleCost) || 0);
  const marginPct = Math.max(0, Number(desiredMarginPercent) || 0);
  const marginAmount = (cost * marginPct) / 100;
  return Math.round((cost + marginAmount) * 100) / 100;
}

export function calculateExpectedProfit(suggestedSellingPrice, actualVehicleCost) {
  const price = Math.max(0, Number(suggestedSellingPrice) || 0);
  const cost = Math.max(0, Number(actualVehicleCost) || 0);
  return Math.round((price - cost) * 100) / 100;
}

export function calculateActualProfit(finalSalePrice, actualVehicleCost) {
  const sale = Math.max(0, Number(finalSalePrice) || 0);
  const cost = Math.max(0, Number(actualVehicleCost) || 0);
  return Math.round((sale - cost) * 100) / 100;
}

/**
 * Service Bill Formula:
 * Final Service Bill = Labour + Parts + Consumables + Washing + Other Charges - Discount (+ Tax)
 */
export function calculateServiceBill({
  labour = 0,
  parts = 0,
  consumables = 0,
  washing = 0,
  otherCharges = 0,
  discount = 0,
  taxPercent = 18,
  paidAmount = 0
}) {
  const l = Math.max(0, Number(labour) || 0);
  const p = Math.max(0, Number(parts) || 0);
  const c = Math.max(0, Number(consumables) || 0);
  const w = Math.max(0, Number(washing) || 0);
  const o = Math.max(0, Number(otherCharges) || 0);
  const d = Math.max(0, Number(discount) || 0);
  const tPct = Math.max(0, Number(taxPercent) || 0);
  const paid = Math.max(0, Number(paidAmount) || 0);

  const subtotal = Math.max(0, (l + p + c + w + o) - d);
  const taxAmount = (subtotal * tPct) / 100;
  const grandTotal = Math.round((subtotal + taxAmount) * 100) / 100;
  const due = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);

  let status = 'Unpaid';
  if (due <= 0 && grandTotal > 0) status = 'Paid';
  else if (paid > 0 && due > 0) status = 'Partially Paid';

  return {
    labour: l,
    parts: p,
    consumables: c,
    washing: w,
    otherCharges: o,
    discount: d,
    subtotal: Math.round(subtotal * 100) / 100,
    taxAmount: Math.round(taxAmount * 100) / 100,
    grandTotal,
    paidAmount: paid,
    dueAmount: due,
    paymentStatus: status
  };
}

/**
 * Finance Outstanding Formula:
 * Outstanding = Total Payable - Total Amount Received
 */
export function calculateFinanceOutstanding(totalPayable, amountReceived) {
  const payable = Math.max(0, Number(totalPayable) || 0);
  const received = Math.max(0, Number(amountReceived) || 0);
  return Math.max(0, Math.round((payable - received) * 100) / 100);
}
