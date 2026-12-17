import { moneyInr, moneyUsd } from './helpers'

function escHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function fmtMoney(val, isInr) {
  return isInr ? moneyInr(val) : moneyUsd(val)
}

export function buildOrderBillHtml(order, restaurantMeta = {}) {
  const isInr = Number(order?.total ?? 0) >= 25
  const lineItems =
    Array.isArray(order?.lineItems) && order.lineItems.length > 0
      ? order.lineItems
      : [
          {
            name: order?.lines || `${order?.items || 1} item(s)`,
            qty: order?.items || 1,
            price: Number(order?.subtotal ?? order?.total ?? 0),
          },
        ]

  const subtotal =
    order?.subtotal != null
      ? Number(order.subtotal)
      : Math.round((Number(order?.total || 0) / 1.05) * 100) / 100
  const deliveryFee = Number(order?.deliveryFee ?? 0)
  const gst =
    order?.gst != null
      ? Number(order.gst)
      : Math.round((Number(order?.total || 0) - subtotal) * 100) / 100
  const discount = Number(order?.discount ?? 0)
  const tip = Number(order?.tip ?? 0)
  const total = Number(order?.total ?? subtotal + deliveryFee + gst + tip - discount)
  const restaurantPhone = restaurantMeta?.phone || '+91 495 270 4411'
  const helplinePhone = '+91 1800-419-2980'
  const dateStr = order?.placedAt || new Date(order?.orderAt || Date.now()).toLocaleString('en-IN')

  const rowsHtml = lineItems
    .map((item) => {
      const qty = Number(item.qty || 1)
      const unit = Number(item.price || 0)
      const lineTotal = unit * qty
      return `
        <tr>
          <td>${escHtml(item.name)}</td>
          <td style="text-align:center;">${qty}</td>
          <td style="text-align:right;">${escHtml(fmtMoney(unit, isInr))}</td>
          <td style="text-align:right;font-weight:700;">${escHtml(fmtMoney(lineTotal, isInr))}</td>
        </tr>
      `
    })
    .join('')

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Bytzo Invoice - ${escHtml(order?.id || 'Order')}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif;
      color: #1b1530;
      background: #f6f3ff;
    }
    .invoice {
      max-width: 680px;
      margin: 0 auto;
      background: #fff;
      border-radius: 18px;
      border: 1px solid #e6dff5;
      overflow: hidden;
      box-shadow: 0 12px 32px rgba(74, 20, 140, 0.12);
    }
    .top {
      background: linear-gradient(120deg, #21143f 0%, #5b21b6 65%, #6d28d9 100%);
      color: #fff;
      padding: 22px 26px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .brand { font-size: 26px; font-weight: 800; letter-spacing: -0.6px; }
    .brand span { color: #8ee02e; }
    .inv-meta { text-align: right; font-size: 13px; color: #e5dcff; }
    .body { padding: 24px 26px; }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 20px;
      font-size: 13.5px;
    }
    .box {
      background: #faf8ff;
      border: 1px solid #ebe4fa;
      border-radius: 12px;
      padding: 12px 14px;
    }
    .box h4 {
      margin: 0 0 6px;
      font-size: 11.5px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6b6585;
    }
    .box p { margin: 2px 0; line-height: 1.45; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13.5px; }
    th {
      text-align: left;
      padding: 10px 8px;
      border-bottom: 2px solid #e6dff5;
      font-size: 12px;
      text-transform: uppercase;
      color: #6b6585;
    }
    td { padding: 10px 8px; border-bottom: 1px solid #f2ecfc; }
    .totals { margin-top: 16px; margin-left: auto; max-width: 300px; font-size: 14px; }
    .t-row { display: flex; justify-content: space-between; padding: 5px 0; color: #4a4362; }
    .t-row.grand {
      border-top: 2px dashed #d8cef0;
      margin-top: 8px;
      padding-top: 10px;
      font-size: 17px;
      font-weight: 800;
      color: #1b1530;
    }
    .foot {
      margin-top: 22px;
      padding-top: 14px;
      border-top: 1px solid #eee7fa;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      font-size: 12.5px;
      color: #6b6585;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .invoice { box-shadow: none; border: 0; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="invoice">
    <div class="top">
      <div>
        <div class="brand">byt<span>zo</span></div>
        <div style="font-size:12.5px;color:#d9ccff;margin-top:2px;">Official Order Bill &amp; Tax Receipt</div>
      </div>
      <div class="inv-meta">
        <div><strong>Order ID:</strong> ${escHtml(order?.id || '—')}</div>
        <div><strong>Date:</strong> ${escHtml(dateStr)}</div>
        <div><strong>Txn Ref:</strong> ${escHtml(order?.txnId || 'BYTZO-RECEIPT')}</div>
      </div>
    </div>

    <div class="body">
      <div class="grid">
        <div class="box">
          <h4>Billed To (Customer)</h4>
          <p><strong>${escHtml(order?.cust || 'Customer')}</strong></p>
          ${order?.custPhone ? `<p>Phone: ${escHtml(order.custPhone)}</p>` : ''}
          ${order?.custEmail ? `<p>Email: ${escHtml(order.custEmail)}</p>` : ''}
          ${order?.address ? `<p>Address: ${escHtml(order.address)}</p>` : ''}
        </div>
        <div class="box">
          <h4>Restaurant / Kitchen</h4>
          <p><strong>${escHtml(order?.rest || 'Bytzo Partner Kitchen')}</strong></p>
          <p>Kitchen Helpline: ${escHtml(restaurantPhone)}</p>
          <p>Payment: ${escHtml(order?.methodLabel || order?.pay || 'Paid')}</p>
          <p>Status: ${escHtml((order?.paymentStatus || 'paid').toUpperCase())}</p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th style="text-align:center;">Qty</th>
            <th style="text-align:right;">Price</th>
            <th style="text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      <div class="totals">
        <div class="t-row"><span>Item Subtotal</span><span>${escHtml(fmtMoney(subtotal, isInr))}</span></div>
        ${discount > 0 ? `<div class="t-row" style="color:#15803d;"><span>Promo Discount</span><span>−${escHtml(fmtMoney(discount, isInr))}</span></div>` : ''}
        <div class="t-row"><span>Delivery Fee</span><span>${deliveryFee === 0 ? 'FREE' : escHtml(fmtMoney(deliveryFee, isInr))}</span></div>
        <div class="t-row"><span>GST</span><span>${escHtml(fmtMoney(gst, isInr))}</span></div>
        ${tip > 0 ? `<div class="t-row"><span>Rider Tip</span><span>${escHtml(fmtMoney(tip, isInr))}</span></div>` : ''}
        <div class="t-row grand"><span>Total Payable</span><span>${escHtml(fmtMoney(total, isInr))}</span></div>
      </div>

      <div class="foot">
        <span>Bytzo 24×7 Support Helpline: <strong>${escHtml(helplinePhone)}</strong></span>
        <span>Thank you for ordering with Bytzo!</span>
      </div>
    </div>
  </div>
</body>
</html>`
}

export function printOrderBill(order, restaurantMeta = {}) {
  if (!order) return
  const html = buildOrderBillHtml(order, restaurantMeta)
  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.setAttribute('aria-hidden', 'true')
  document.body.appendChild(iframe)

  const doc = iframe.contentWindow?.document
  if (!doc) {
    document.body.removeChild(iframe)
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe)
      }, 1500)
    }
  }, 150)
}

export function downloadOrderBill(order, restaurantMeta = {}) {
  if (!order) return
  const html = buildOrderBillHtml(order, restaurantMeta)
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Bytzo-Bill-${order.id || 'order'}.html`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
