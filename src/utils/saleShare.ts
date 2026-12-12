import { OPTICAL_LOGO_SRC } from '../data/seedData';
import {
  LabOrder,
  OpticalSettings,
  PrintFormat,
  SaleNote,
} from '../types/optical';
import { formatDateTime, formatMXN, formatShortDate } from './formatters';

export function normalizeWhatsAppPhone(rawPhone?: string): string {
  const digits = (rawPhone ?? '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `52${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('52')) {
    return digits;
  }
  if (digits.length === 13 && digits.startsWith('521')) {
    return digits;
  }
  return digits;
}

export function buildSaleShareText(
  sale: SaleNote,
  settings: OpticalSettings,
  linkedLabOrder?: LabOrder | null
): string {
  const lines: string[] = [];

  lines.push(`*${settings.nombreOptica}*`);
  if (settings.eslogan) {
    lines.push(settings.eslogan);
  }
  lines.push('--------------------------------');
  lines.push(`*Nota de Venta:* ${sale.folio}`);
  lines.push(`*Fecha:* ${formatDateTime(sale.fecha)}`);
  lines.push(`*Paciente:* ${sale.patientName}`);

  if (sale.labOrderFolio) {
    lines.push(`*Orden de Lab:* ${sale.labOrderFolio}`);
  }
  if (linkedLabOrder?.fechaPromesa) {
    lines.push(
      `*Fecha promesa de entrega:* ${formatShortDate(linkedLabOrder.fechaPromesa)}`
    );
  }

  lines.push('');
  lines.push('*Detalle de conceptos:*');
  sale.items.forEach((item) => {
    const subtotal = item.cantidad * item.precioUnitario;
    lines.push(`• ${item.cantidad}x ${item.descripcion} — ${formatMXN(subtotal)}`);
  });

  lines.push('');
  lines.push(`*Total:* ${formatMXN(sale.total)}`);
  if (sale.pagos.length > 0) {
    sale.pagos.forEach((pago) => {
      lines.push(`• Pago (${pago.metodo}): ${formatMXN(pago.monto)}`);
    });
  } else {
    lines.push(`• Pagado: ${formatMXN(sale.totalPagado)}`);
  }

  if (sale.saldoRestante > 0) {
    lines.push(`*Saldo restante:* ${formatMXN(sale.saldoRestante)}`);
  } else {
    lines.push('*Estado:* Nota liquidada');
  }

  if (sale.observaciones) {
    lines.push('');
    lines.push(`*Observaciones:* ${sale.observaciones}`);
  }

  lines.push('');
  if (settings.pieTicket) {
    lines.push(settings.pieTicket);
  }
  if (settings.direccion) {
    lines.push(`Dirección: ${settings.direccion}`);
  }
  const contact = settings.whatsapp || settings.telefono;
  if (contact) {
    lines.push(`Tel / WhatsApp: ${contact}`);
  }

  return lines.join('\n');
}

export function buildSaleEmailSubject(
  sale: SaleNote,
  settings: OpticalSettings
): string {
  return `Nota de Venta ${sale.folio} — ${settings.nombreOptica}`;
}

export function buildWhatsAppShareUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsAppPhone(phone);
  const encodedText = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

export function buildMailtoUrl(
  email: string,
  subject: string,
  body: string
): string {
  const cleanEmail = email.trim();
  return `mailto:${encodeURIComponent(cleanEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;
}

export function buildGmailComposeUrl(
  email: string,
  subject: string,
  body: string
): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    su: subject,
    body,
  });
  if (email.trim()) {
    params.set('to', email.trim());
  }
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || (words.length === 1 && words[0] === '')) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawDashedLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color = '#CBD5E1'
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function renderTicket80mmCanvas(
  sale: SaleNote,
  settings: OpticalSettings,
  logo: HTMLImageElement | null,
  linkedLabOrder?: LabOrder | null
): Promise<HTMLCanvasElement> {
  const width = 440;
  const padX = 24;
  const contentW = width - padX * 2;
  const scale = 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;

  mCtx.font = '12px "DM Sans", system-ui, sans-serif';
  const addressLines = wrapLines(mCtx, settings.direccion || '', contentW);
  const footerLines = wrapLines(mCtx, settings.pieTicket || '', contentW);
  const obsLines = sale.observaciones
    ? wrapLines(mCtx, `Obs: ${sale.observaciones}`, contentW)
    : [];

  mCtx.font = '12px "DM Sans", system-ui, sans-serif';
  const itemRows = sale.items.map((item) => ({
    item,
    lines: wrapLines(mCtx, `${item.cantidad}x ${item.descripcion}`, contentW - 105),
  }));

  // Calcular altura exacta del ticket
  let y = 24;
  if (logo) y += 64;
  y += 22; // nombreOptica
  if (settings.eslogan) y += 16;
  if (settings.rfc) y += 16;
  y += addressLines.length * 16;
  y += 18; // telefono / whatsapp
  y += 16; // separador

  y += 18; // NOTA DE VENTA
  y += 18; // Fecha
  y += 18; // Cliente
  if (sale.labOrderFolio) y += 18;
  if (linkedLabOrder?.fechaPromesa) y += 18;
  y += 16; // separador

  y += 24; // encabezado CONCEPTO | IMPORTE
  itemRows.forEach((row) => {
    y += Math.max(1, row.lines.length) * 16 + 8;
  });
  y += 14; // separador

  y += 24; // TOTAL MXN
  y += Math.max(1, sale.pagos.length) * 18;
  y += 26; // SALDO RESTANTE
  y += 14; // separador

  if (obsLines.length > 0) {
    y += obsLines.length * 16 + 16;
  }
  y += footerLines.length * 15 + 48;

  const height = Math.max(460, y);
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  let cy = 24;
  if (logo) {
    const ratio = logo.width / logo.height;
    const drawH = 54;
    const drawW = Math.min(200, drawH * ratio);
    ctx.drawImage(logo, (width - drawW) / 2, cy, drawW, drawH);
    cy += drawH + 10;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(settings.nombreOptica.toUpperCase(), width / 2, cy + 12);
  cy += 20;

  if (settings.eslogan) {
    ctx.fillStyle = '#475569';
    ctx.font = '11px "DM Sans", system-ui, sans-serif';
    ctx.fillText(settings.eslogan, width / 2, cy + 10);
    cy += 16;
  }

  if (settings.rfc) {
    ctx.fillStyle = '#334155';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(`RFC: ${settings.rfc}`, width / 2, cy + 10);
    cy += 16;
  }

  ctx.fillStyle = '#334155';
  ctx.font = '11px "DM Sans", system-ui, sans-serif';
  addressLines.forEach((line) => {
    ctx.fillText(line, width / 2, cy + 11);
    cy += 16;
  });

  const phoneText =
    settings.whatsapp && settings.whatsapp === settings.telefono
      ? `Tel / WhatsApp: ${settings.telefono}`
      : `Tel: ${settings.telefono}${settings.whatsapp ? ` · WA: ${settings.whatsapp}` : ''}`;
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.fillText(phoneText, width / 2, cy + 11);
  cy += 20;

  drawDashedLine(ctx, padX, width - padX, cy);
  cy += 14;

  // Datos de venta
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText('NOTA DE VENTA:', padX, cy + 10);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F766E';
  ctx.fillText(sale.folio, width - padX, cy + 10);
  cy += 18;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '11px "JetBrains Mono", monospace';
  ctx.fillText('Fecha:', padX, cy + 10);
  ctx.textAlign = 'right';
  ctx.fillText(formatDateTime(sale.fecha), width - padX, cy + 10);
  cy += 18;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '12px "DM Sans", system-ui, sans-serif';
  const clientLabel = `Cliente: ${sale.patientName}${
    sale.patientPhone ? ` (${sale.patientPhone})` : ''
  }`;
  ctx.fillText(clientLabel.slice(0, 56), padX, cy + 10);
  cy += 18;

  if (sale.labOrderFolio) {
    ctx.fillStyle = '#334155';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText(`Orden Lab: ${sale.labOrderFolio}`, padX, cy + 10);
    cy += 18;
  }

  if (linkedLabOrder?.fechaPromesa) {
    ctx.fillStyle = '#334155';
    ctx.font = '11px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      `Fecha promesa: ${formatShortDate(linkedLabOrder.fechaPromesa)}`,
      padX,
      cy + 10
    );
    cy += 18;
  }

  cy += 4;
  drawDashedLine(ctx, padX, width - padX, cy);
  cy += 14;

  // Cabecera conceptos
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.fillText('CONCEPTO', padX, cy + 8);
  ctx.textAlign = 'right';
  ctx.fillText('IMPORTE', width - padX, cy + 8);
  cy += 14;

  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 12;

  itemRows.forEach(({ item, lines }) => {
    const subtotal = formatMXN(item.cantidad * item.precioUnitario);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0F172A';
    ctx.font = '12px "DM Sans", system-ui, sans-serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, padX, cy + 10);
      if (idx === 0) {
        ctx.textAlign = 'right';
        ctx.font = 'bold 12px "JetBrains Mono", monospace';
        ctx.fillText(subtotal, width - padX, cy + 10);
        ctx.textAlign = 'left';
        ctx.font = '12px "DM Sans", system-ui, sans-serif';
      }
      cy += 16;
    });
    cy += 6;
  });

  drawDashedLine(ctx, padX, width - padX, cy);
  cy += 16;

  // Totales
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText('TOTAL MXN:', padX, cy + 10);
  ctx.textAlign = 'right';
  ctx.fillText(formatMXN(sale.total), width - padX, cy + 10);
  cy += 22;

  if (sale.pagos.length > 0) {
    sale.pagos.forEach((p) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillText(`Pago (${p.metodo}):`, padX, cy + 9);
      ctx.textAlign = 'right';
      ctx.fillText(`-${formatMXN(p.monto)}`, width - padX, cy + 9);
      cy += 18;
    });
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText('Pagado:', padX, cy + 9);
    ctx.textAlign = 'right';
    ctx.fillText(formatMXN(sale.totalPagado), width - padX, cy + 9);
    cy += 18;
  }

  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 14;

  ctx.textAlign = 'left';
  ctx.fillStyle = sale.saldoRestante > 0 ? '#B45309' : '#047857';
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.fillText('SALDO RESTANTE:', padX, cy + 10);
  ctx.textAlign = 'right';
  ctx.fillText(formatMXN(sale.saldoRestante), width - padX, cy + 10);
  cy += 20;

  drawDashedLine(ctx, padX, width - padX, cy);
  cy += 14;

  if (obsLines.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#334155';
    ctx.font = '11px "DM Sans", system-ui, sans-serif';
    obsLines.forEach((line) => {
      ctx.fillText(line, padX, cy + 10);
      cy += 16;
    });
    cy += 4;
    drawDashedLine(ctx, padX, width - padX, cy);
    cy += 14;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#475569';
  ctx.font = '10.5px "DM Sans", system-ui, sans-serif';
  footerLines.forEach((line) => {
    ctx.fillText(line, width / 2, cy + 10);
    cy += 15;
  });

  cy += 8;
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.fillText('¡GRACIAS POR SU PREFERENCIA!', width / 2, cy + 10);

  return canvas;
}

async function renderCartaCanvas(
  sale: SaleNote,
  settings: OpticalSettings,
  logo: HTMLImageElement | null,
  linkedLabOrder?: LabOrder | null
): Promise<HTMLCanvasElement> {
  const width = 920;
  const padX = 48;
  const contentW = width - padX * 2;
  const scale = 2;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d')!;
  mCtx.font = '13px "DM Sans", system-ui, sans-serif';
  const itemDescWidth = 370;

  const itemRows = sale.items.map((item) => ({
    item,
    lines: wrapLines(mCtx, item.descripcion, itemDescWidth),
  }));

  mCtx.font = '12px "DM Sans", system-ui, sans-serif';
  const footerLines = wrapLines(mCtx, settings.pieTicket || '', contentW);
  const obsLines = sale.observaciones
    ? wrapLines(mCtx, `Observaciones: ${sale.observaciones}`, 380)
    : [];

  let itemsHeight = 36;
  itemRows.forEach((r) => {
    itemsHeight += Math.max(1, r.lines.length) * 18 + 16;
  });

  const paymentsHeight =
    Math.max(1, sale.pagos.length) * 24 + (obsLines.length > 0 ? obsLines.length * 17 + 16 : 0);
  const totalsHeight = Math.max(126, paymentsHeight + 36);
  const height = Math.max(660, 240 + itemsHeight + totalsHeight + footerLines.length * 16 + 70);

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

  // Header
  let cy = 40;
  let infoX = padX;
  if (logo) {
    const ratio = logo.width / logo.height;
    const drawH = 64;
    const drawW = Math.min(180, drawH * ratio);
    ctx.drawImage(logo, padX, cy, drawW, drawH);
    infoX = padX + drawW + 20;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 21px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(settings.nombreOptica, infoX, cy + 20);

  let infoY = cy + 38;
  if (settings.eslogan) {
    ctx.fillStyle = '#64748B';
    ctx.font = '12px "DM Sans", system-ui, sans-serif';
    ctx.fillText(settings.eslogan, infoX, infoY);
    infoY += 18;
  }
  ctx.fillStyle = '#475569';
  ctx.font = '12px "DM Sans", system-ui, sans-serif';
  if (settings.rfc) {
    ctx.fillText(`RFC: ${settings.rfc}`, infoX, infoY);
    infoY += 16;
  }
  const dirLines = wrapLines(ctx, settings.direccion || '', 410);
  dirLines.forEach((line) => {
    ctx.fillText(line, infoX, infoY);
    infoY += 16;
  });
  const contactLine =
    settings.whatsapp && settings.whatsapp === settings.telefono
      ? `Tel. y WhatsApp: ${settings.telefono}`
      : `Tel. ${settings.telefono}${settings.whatsapp ? ` · WhatsApp ${settings.whatsapp}` : ''}`;
  ctx.fillText(contactLine, infoX, infoY);

  // Folio Box
  const boxW = 225;
  const boxH = 82;
  const boxX = width - padX - boxW;
  drawRoundedRect(ctx, boxX, cy, boxW, boxH, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '12px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Nota de Venta', boxX + boxW - 18, cy + 24);
  ctx.fillStyle = '#0F766E';
  ctx.font = 'bold 21px "JetBrains Mono", monospace';
  ctx.fillText(sale.folio, boxX + boxW - 18, cy + 50);
  ctx.fillStyle = '#475569';
  ctx.font = '11.5px "JetBrains Mono", monospace';
  ctx.fillText(formatDateTime(sale.fecha), boxX + boxW - 18, cy + 70);

  cy = Math.max(infoY + 18, cy + boxH + 22);
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 22;

  // Datos del paciente y referencia
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '12px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Paciente / Cliente', padX, cy);
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText(sale.patientName, padX, cy + 20);
  if (sale.patientPhone) {
    ctx.fillStyle = '#475569';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText(`Tel. ${sale.patientPhone}`, padX, cy + 38);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '12px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Referencia de trabajo', width - padX, cy);
  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 13.5px "JetBrains Mono", monospace';
  ctx.fillText(
    sale.labOrderFolio
      ? `Orden de Laboratorio ${sale.labOrderFolio}`
      : 'Venta directa de mostrador',
    width - padX,
    cy + 20
  );
  if (linkedLabOrder?.fechaPromesa) {
    ctx.fillStyle = '#475569';
    ctx.font = '12px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      `Fecha promesa: ${formatShortDate(linkedLabOrder.fechaPromesa)}`,
      width - padX,
      cy + 38
    );
  }

  cy += 58;
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 24;

  // Tabla de conceptos
  const colCat = padX;
  const colDesc = padX + 120;
  const colQty = width - padX - 245;
  const colPU = width - padX - 125;
  const colImp = width - padX;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = 'bold 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Categoría', colCat, cy);
  ctx.fillText('Descripción', colDesc, cy);
  ctx.textAlign = 'right';
  ctx.fillText('Cant.', colQty, cy);
  ctx.fillText('P. Unitario', colPU, cy);
  ctx.fillText('Importe', colImp, cy);
  cy += 12;

  ctx.strokeStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 18;

  itemRows.forEach(({ item, lines }) => {
    const subtotal = formatMXN(item.cantidad * item.precioUnitario);
    const unitPrice = formatMXN(item.precioUnitario);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '12px "DM Sans", system-ui, sans-serif';
    ctx.fillText(item.categoria, colCat, cy + 4);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px "DM Sans", system-ui, sans-serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, colDesc, cy + 4 + idx * 18);
    });

    ctx.textAlign = 'right';
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(String(item.cantidad), colQty, cy + 4);
    ctx.fillStyle = '#475569';
    ctx.fillText(unitPrice, colPU, cy + 4);
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.fillText(subtotal, colImp, cy + 4);

    cy += Math.max(1, lines.length) * 18 + 14;
    ctx.strokeStyle = '#F1F5F9';
    ctx.beginPath();
    ctx.moveTo(padX, cy - 8);
    ctx.lineTo(width - padX, cy - 8);
    ctx.stroke();
  });

  cy += 10;
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 24;

  // Pagos y totales
  const leftW = 395;
  let py = cy;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Historial de pagos / anticipos', padX, py);
  py += 20;

  if (sale.pagos.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '12px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Sin anticipo registrado.', padX, py);
    py += 20;
  } else {
    sale.pagos.forEach((p) => {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = '12px "DM Sans", system-ui, sans-serif';
      const label = `${p.metodo}${p.nota ? ` · ${p.nota}` : ''}`;
      ctx.fillText(label.slice(0, 44), padX, py);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.fillText(formatMXN(p.monto), padX + leftW, py);
      py += 22;
    });
  }

  if (obsLines.length > 0) {
    py += 6;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#475569';
    ctx.font = '12px "DM Sans", system-ui, sans-serif';
    obsLines.forEach((line) => {
      ctx.fillText(line, padX, py);
      py += 17;
    });
  }

  // Totals box on right
  const tBoxW = 385;
  const tBoxH = 114;
  const tBoxX = width - padX - tBoxW;
  drawRoundedRect(ctx, tBoxX, cy - 6, tBoxW, tBoxH, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '13.5px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Total', tBoxX + 18, cy + 20);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText(formatMXN(sale.total), tBoxX + tBoxW - 18, cy + 20);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '13.5px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Total pagado / anticipo', tBoxX + 18, cy + 46);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#047857';
  ctx.font = 'bold 14px "JetBrains Mono", monospace';
  ctx.fillText(formatMXN(sale.totalPagado), tBoxX + tBoxW - 18, cy + 46);

  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(tBoxX + 18, cy + 62);
  ctx.lineTo(tBoxX + tBoxW - 18, cy + 62);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 15px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Saldo restante', tBoxX + 18, cy + 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = sale.saldoRestante > 0 ? '#B45309' : '#047857';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.fillText(formatMXN(sale.saldoRestante), tBoxX + tBoxW - 18, cy + 88);

  cy = Math.max(py, cy + tBoxH) + 24;
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(padX, cy);
  ctx.lineTo(width - padX, cy);
  ctx.stroke();
  cy += 20;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '11.5px "DM Sans", system-ui, sans-serif';
  footerLines.forEach((line) => {
    ctx.fillText(line, padX, cy);
    cy += 16;
  });

  return canvas;
}

export async function renderSaleNotePng(
  sale: SaleNote,
  settings: OpticalSettings,
  format: PrintFormat,
  linkedLabOrder?: LabOrder | null
): Promise<{ blob: Blob; dataUrl: string; filename: string }> {
  const logo = await loadLogoImage(OPTICAL_LOGO_SRC);
  const canvas =
    format === '80mm'
      ? await renderTicket80mmCanvas(sale, settings, logo, linkedLabOrder)
      : await renderCartaCanvas(sale, settings, logo, linkedLabOrder);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error('No se pudo exportar la imagen PNG.'));
        }
      },
      'image/png',
      1.0
    );
  });

  const safeFolio = sale.folio.replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `Nota-${safeFolio}-${format}.png`;
  return { blob, dataUrl, filename };
}

export function downloadBlobAsFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyPngBlobToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export function canSharePngFile(blob: Blob, filename: string): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  ) {
    return false;
  }
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function sharePngWithNavigator(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<boolean> {
  if (!canSharePngFile(blob, filename)) return false;
  try {
    const file = new File([blob], filename, { type: 'image/png' });
    await navigator.share({ files: [file], title, text });
    return true;
  } catch {
    return false;
  }
}
