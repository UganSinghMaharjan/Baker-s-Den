import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

const STUDIO_INFO = {
  name: "Baker's Den",
  subtitle: 'Artisanal Slow-Bakery & Cake Atelier',
  address: 'Baluwatar, Kathmandu, Nepal',
  phone: '01-4511886, 01-4516560',
  email: 'concierge@bakersden.atelier',
};

function formatRs(amount) {
  const num = Number(amount) || 0;
  return `Rs. ${num.toLocaleString('en-IN')}`;
}

function formatNptDateTime(iso) {
  try {
    return new Date(iso || Date.now()).toLocaleString('en-US', {
      timeZone: 'Asia/Kathmandu',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso || '');
  }
}

/**
 * Generates an invoice PDF Buffer on the server strictly from a stored order record.
 */
export async function generateOrderInvoicePdf(order, options = {}) {
  const clientOrigin = String(
    options.clientOrigin ||
      process.env.CLIENT_URL ||
      process.env.CLIENT_ORIGIN ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : '') ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '')
  ).replace(/\/+$/, '');

  const trackingCode = order.trackingId || 'BD-PENDING';
  const trackUrl = clientOrigin
    ? `${clientOrigin}/track?id=${encodeURIComponent(trackingCode)}`
    : `/track?id=${encodeURIComponent(trackingCode)}`;
  const qrBuffer = await QRCode.toBuffer(trackUrl, {
    type: 'png',
    width: 140,
    margin: 1,
    color: { dark: '#3b2115', light: '#ffffff' },
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    const left = 42;
    const right = 553;
    const width = right - left;

    // Header
    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor('#4f2e1b')
      .text(STUDIO_INFO.name, left, 42);

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#6e5244')
      .text(STUDIO_INFO.subtitle, left, 68)
      .text(`${STUDIO_INFO.address}  |  Tel: ${STUDIO_INFO.phone}`, left, 82)
      .text(STUDIO_INFO.email, left, 95);

    // Invoice Meta (Top Right)
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#3b2115')
      .text('TAX INVOICE', 350, 44, { width: 203, align: 'right' });

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#6e5244')
      .text(`Invoice No: INV-${trackingCode}`, 350, 62, { width: 203, align: 'right' })
      .text(`Tracking Code: ${trackingCode}`, 350, 76, { width: 203, align: 'right' })
      .text(`Order Date: ${formatNptDateTime(order.createdAt)}`, 335, 90, {
        width: 218,
        align: 'right',
      })
      .text(`Invoice Date: ${formatNptDateTime(new Date().toISOString())}`, 335, 104, {
        width: 218,
        align: 'right',
      });

    doc.moveTo(left, 132).lineTo(right, 132).strokeColor('#eddcd2').lineWidth(1).stroke();

    // Customer & Delivery + Payment Summary Boxes
    const boxY = 142;
    const boxH = 92;
    const colGap = 14;
    const colW = (width - colGap) / 2;

    doc
      .roundedRect(left, boxY, colW, boxH, 8)
      .fillAndStroke('#fdf5f0', '#eddcd2');

    const addrText =
      order.delivery?.method === 'pickup'
        ? 'Store Pickup: Baluwatar, Kathmandu Studio'
        : `${order.delivery?.addressLine1 || ''}${
            order.delivery?.area ? `, ${order.delivery.area}` : ''
          }, ${order.delivery?.city || 'Kathmandu'} ${order.delivery?.postalCode || ''}`;

    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#8c5338')
      .text('BILLED TO & FULFILLMENT', left + 12, boxY + 10);

    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#3b2115')
      .text(order.customer?.name || 'Guest Patron', left + 12, boxY + 24, {
        width: colW - 24,
      });

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#6e5244')
      .text(`Phone: ${order.customer?.phone || '-'}`, left + 12, boxY + 38, {
        width: colW - 24,
      })
      .text(addrText, left + 12, boxY + 51, { width: colW - 24, height: 26 })
      .text(
        `Slot: ${order.delivery?.date || '-'} (${order.delivery?.slot || '-'})`,
        left + 12,
        boxY + 75,
        { width: colW - 24 }
      );

    const rightBoxX = left + colW + colGap;
    doc
      .roundedRect(rightBoxX, boxY, colW, boxH, 8)
      .fillAndStroke('#fdf5f0', '#eddcd2');

    const methodLabel = String(order.payment?.method || 'cod').toUpperCase();
    const payStatusLabel = order.payment?.status || 'Pending Payment';

    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#8c5338')
      .text('PAYMENT & ORDER STATUS', rightBoxX + 12, boxY + 10);

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#3b2115')
      .text(`Payment Method: ${methodLabel}`, rightBoxX + 12, boxY + 26, {
        width: colW - 24,
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(payStatusLabel === 'Paid' ? '#2e5a36' : '#8c5338')
      .text(`Payment Status: ${payStatusLabel}`, rightBoxX + 12, boxY + 42, {
        width: colW - 24,
      });

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#3b2115')
      .text(`Order Status: ${order.orderStatus || 'Placed'}`, rightBoxX + 12, boxY + 58, {
        width: colW - 24,
      });

    if (order.estimatedReadyAt) {
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#4f2e1b')
        .text(
          `Est. Ready: ${formatNptDateTime(order.estimatedReadyAt)}`,
          rightBoxX + 12,
          boxY + 73,
          { width: colW - 24 }
        );
    } else if (order.gift?.isGift && order.gift?.recipientName) {
      doc
        .font('Helvetica-Oblique')
        .fontSize(8.5)
        .fillColor('#8c5338')
        .text(`Gift for: ${order.gift.recipientName}`, rightBoxX + 12, boxY + 74, {
          width: colW - 24,
        });
    }

    // Itemized Table Header
    let y = boxY + boxH + 18;
    doc.rect(left, y, width, 24).fill('#fceee6');

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#4f2e1b')
      .text('ITEM DESCRIPTION', left + 10, y + 7, { width: 250 })
      .text('QTY', left + 270, y + 7, { width: 45, align: 'center' })
      .text('UNIT PRICE', left + 325, y + 7, { width: 95, align: 'right' })
      .text('LINE TOTAL', left + 430, y + 7, { width: 70, align: 'right' });

    y += 28;

    // Items with multi-line wrapping support
    for (const item of order.items || []) {
      const label = item.weight ? `${item.name} (${item.weight})` : String(item.name || '');
      doc.font('Helvetica').fontSize(9.5);
      const textHeight = doc.heightOfString(label, { width: 250 });
      const rowH = Math.max(22, textHeight + 10);

      // Page break guard for very large multi-item orders
      if (y + rowH > 680) {
        doc.addPage();
        y = 50;
      }

      doc
        .fillColor('#3b2115')
        .text(label, left + 10, y + 4, { width: 250 })
        .text(String(item.quantity || 1), left + 270, y + 4, {
          width: 45,
          align: 'center',
        })
        .text(formatRs(item.price), left + 325, y + 4, { width: 95, align: 'right' })
        .font('Helvetica-Bold')
        .text(formatRs(item.lineTotal || item.price * item.quantity), left + 430, y + 4, {
          width: 70,
          align: 'right',
        });

      y += rowH;
      doc
        .moveTo(left, y)
        .lineTo(right, y)
        .strokeColor('#f0dfd6')
        .lineWidth(0.7)
        .stroke();
    }

    // Totals Block
    if (y + 230 > 780) {
      doc.addPage();
      y = 50;
    }

    y += 14;
    const totalsX = 330;
    const totalsLabelW = 135;
    const totalsValX = 468;
    const totalsValW = 85;

    const addTotalRow = (label, value, bold = false, color = '#3b2115') => {
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(bold ? 12 : 9.5)
        .fillColor(color)
        .text(label, totalsX, y, { width: totalsLabelW })
        .text(value, totalsValX, y, { width: totalsValW, align: 'right' });
      y += bold ? 20 : 16;
    };

    const subtotal = Number(order.totals?.subtotal || 0);
    const deliveryFee = Number(order.totals?.deliveryFee || 0);
    const discount = Number(order.discountAmount ?? order.totals?.discount ?? 0);
    const tax = Number(order.totals?.tax || 0);
    const grandTotal = Number(order.totals?.grandTotal || 0);

    addTotalRow('Subtotal:', formatRs(subtotal));
    addTotalRow('Delivery Fee:', deliveryFee === 0 ? 'FREE' : formatRs(deliveryFee));
    if (discount > 0) {
      addTotalRow('Discount:', `- ${formatRs(discount)}`, false, '#2e5a36');
    }
    addTotalRow('GST (5%):', formatRs(tax));

    doc.moveTo(totalsX, y).lineTo(right, y).strokeColor('#eddcd2').lineWidth(1).stroke();
    y += 6;
    addTotalRow('Grand Total:', formatRs(grandTotal), true, '#4f2e1b');

    // Highlighted Order Tracking & QR Code Box
    y += 16;
    const trackBoxH = 114;
    doc
      .roundedRect(left, y, width, trackBoxH, 10)
      .fillAndStroke('#fceee6', '#7c523e');

    doc.image(qrBuffer, right - 106, y + 11, { width: 92, height: 92 });

    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#8c5338')
      .text('TRACK YOUR ORDER LIVE', left + 16, y + 14, { width: 360 });

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#3b2115')
      .text(
        `Enter this code and your phone's last 4 digits at ${clientOrigin}/track (or scan QR):`,
        left + 16,
        y + 30,
        { width: 365 }
      );

    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor('#4f2e1b')
      .text(trackingCode, left + 16, y + 54, { width: 365 });

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#6e5244')
      .text(
        'Present this invoice during delivery or Baluwatar studio pickup. Keep your code private.',
        left + 16,
        y + 88,
        { width: 365 }
      );

    doc.end();
  });
}
