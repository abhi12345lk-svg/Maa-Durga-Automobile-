/**
 * WhatsApp 1-Click Sharing Utility for Maa Durga Automobile
 * Opens official wa.me link directly in WhatsApp Web or Mobile App
 */

export const cleanPhoneNumber = (phone) => {
  if (!phone) return '';
  let digits = String(phone).replace(/[^0-9]/g, '');
  if (digits.length === 10) {
    digits = '91' + digits;
  }
  return digits;
};

export const openWhatsApp = (phone, text) => {
  const cleanPhone = cleanPhoneNumber(phone);
  const encoded = encodeURIComponent(text || '');
  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

/**
 * 1. Share EMI Payment Receipt via WhatsApp
 */
export const shareEmiPaymentReceipt = ({
  customerName,
  customerMobile,
  accountNumber,
  vehicleName,
  registrationNumber,
  amountPaid,
  paymentMode = 'Cash',
  referenceNumber = '',
  remainingOutstanding = 0,
  paidDate = new Date()
}) => {
  const formattedDate = new Date(paidDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const msg = 
`🧾 *MAA DURGA AUTOMOBILE - PAYMENT RECEIPT*
────────────────────────
Dear *${customerName || 'Customer'}*,
We have received your installment payment.

*Receipt Details:*
• *Account No:* ${accountNumber || 'N/A'}
• *Vehicle:* ${vehicleName || ''} (${registrationNumber || 'N/A'})
• *Amount Paid:* ₹${Number(amountPaid || 0).toLocaleString('en-IN')}
• *Payment Mode:* ${paymentMode}${referenceNumber ? ` (Ref: ${referenceNumber})` : ''}
• *Payment Date:* ${formattedDate}
• *Remaining Balance:* ₹${Number(remainingOutstanding || 0).toLocaleString('en-IN')}

────────────────────────
Thank you for your timely payment!
📍 Station Road, Raipur / Dhamtari (C.G.)
📞 Helpline: +91 98271 23456`;

  openWhatsApp(customerMobile, msg);
};

/**
 * 2. Share EMI Due / Overdue Reminder via WhatsApp
 */
export const shareEmiDueReminder = ({
  customerName,
  customerMobile,
  accountNumber,
  vehicleName,
  registrationNumber,
  monthlyEmi = 0,
  dueDate,
  outstandingAmount = 0,
  isOverdue = false
}) => {
  const formattedDueDate = dueDate ? new Date(dueDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }) : 'Due Date';

  const header = isOverdue 
    ? `🚨 *MAA DURGA AUTOMOBILE - OVERDUE EMI NOTICE*`
    : `📅 *MAA DURGA AUTOMOBILE - MONTHLY EMI REMINDER*`;

  const msg =
`${header}
────────────────────────
Dear *${customerName || 'Customer'}*,
This is a gentle reminder regarding your vehicle finance installment.

• *Vehicle:* ${vehicleName || ''} (${registrationNumber || 'N/A'})
• *Account No:* ${accountNumber || 'N/A'}
• *Installment Amount:* ₹${Number(monthlyEmi || 0).toLocaleString('en-IN')}
• *Due Date:* ${formattedDueDate}
• *Total Outstanding:* ₹${Number(outstandingAmount || 0).toLocaleString('en-IN')}

Please deposit on or before the due date to maintain a clear ledger score and avoid late penalty charges.

────────────────────────
Maa Durga Automobile · Raipur (C.G.)
Helpline: +91 98271 23456`;

  openWhatsApp(customerMobile, msg);
};

/**
 * 3. Share Pre-Delivery Work Proof & 1-Month Warranty Certificate via WhatsApp
 */
export const shareWorkProofSummary = (workProofData) => {
  if (!workProofData) return;
  const sale = workProofData.sale || {};
  const vehicle = workProofData.vehicle || {};
  const jobs = workProofData.preDeliveryRefurbishment?.jobs || [];
  const warrantyDays = sale.warrantyDaysRemaining !== undefined ? sale.warrantyDaysRemaining : 30;

  const jobSummary = jobs.length > 0 
    ? jobs.map(j => {
        const pText = Array.isArray(j.partsUsed)
          ? j.partsUsed.map(p => (typeof p === 'object' && p !== null ? `${p.partName || p.name || 'Part'} (x${p.quantity || 1})` : String(p))).join(', ')
          : (typeof j.partsUsed === 'object' && j.partsUsed !== null ? (j.partsUsed.partName || 'Part') : String(j.partsUsed || 'OEM Spares'));
        return `  ✔ ${j.description || 'Inspection & Tune-up'} (${pText})`;
      }).join('\n')
    : '  ✔ Complete Multi-Point Safety Check & Road Testing';

  const msg =
`🚗 *MAA DURGA AUTOMOBILE - PRE-DELIVERY WORK PROOF & WARRANTY*
────────────────────────
Customer: *${sale.customerName || 'Valued Patron'}*
Vehicle: *${vehicle.make || ''} ${vehicle.model || ''}*
Reg Plate: *${workProofData.registrationNumber || 'N/A'}*
Invoice No: *${sale.invoiceNo || 'N/A'}*

🛠️ *WORKSHOP CERTIFIED WORK PERFORMED:*
${jobSummary}

🛡️ *1-MONTH WARRANTY COVERAGE:*
Status: *Active* (${warrantyDays} Days Remaining)
Covers engine, gearbox, electricals, and pre-delivery serviced components.

✅ *TRAFFIC CHALLAN & RTO:*
Challan Status: Cleared (Zero Dues)
Ownership transfer paperwork lodged with RTO.

────────────────────────
Thank you for purchasing with us!
Maa Durga Automobile · Station Road, Raipur (C.G.)
📞 Office: +91 98271 23456`;

  openWhatsApp(sale.customerPhone, msg);
};

/**
 * 4. Share Cheque / EMI Bounced Notice via WhatsApp
 */
export const shareEmiBouncedNotice = ({
  customerName,
  customerMobile,
  accountNumber,
  vehicleName,
  registrationNumber,
  installmentNo,
  amount = 0,
  bounceCharge = 500,
  bounceReason = 'Cheque Return / ECS Mandate Return',
  totalOutstanding = 0
}) => {
  const msg =
`⚠️ *MAA DURGA AUTOMOBILE - URGENT BOUNCE NOTICE*
────────────────────────
Dear *${customerName || 'Customer'}*,
Your vehicle installment payment has *BOUNCED* / returned unpaid.

• *Vehicle:* ${vehicleName || ''} (${registrationNumber || 'N/A'})
• *Account / Loan No:* ${accountNumber || 'N/A'}
• *Installment #:* ${installmentNo || 1}
• *EMI Amount:* ₹${Number(amount || 0).toLocaleString('en-IN')}
• *Return / Bounce Charge:* ₹${Number(bounceCharge || 0).toLocaleString('en-IN')}
• *Return Reason:* ${bounceReason}
• *Current Outstanding:* ₹${Number(totalOutstanding || 0).toLocaleString('en-IN')}

🚨 *Action Required:*
Please clear this overdue installment immediately along with the return charge at our showroom counter to prevent vehicle seizure and adverse credit reporting.

────────────────────────
Maa Durga Automobile · Station Road, Raipur (C.G.)
📞 Helpline: +91 98271 23456`;

  openWhatsApp(customerMobile, msg);
};
