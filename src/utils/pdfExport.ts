import { jsPDF } from 'jspdf';
import { QRProjectConfig } from '../types/qr';
import { renderQRToCanvas } from './qrRenderer';
import { getPayloadSummary } from './qrPayload';

export type PrintLayoutType = 'stickers' | 'business-cards' | 'table-tent';

export interface PrintSheetOptions {
  layout: PrintLayoutType;
  stickerGrid: '2x3' | '3x4' | '4x5';
  showCropMarks: boolean;
  showCaption: boolean;
  titleText: string;
  subtitleText: string;
}

function drawCropMarks(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  markLen = 2.8
) {
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.2);

  // Top-left
  doc.line(x - markLen, y, x - 0.8, y);
  doc.line(x, y - markLen, x, y - 0.8);
  // Top-right
  doc.line(x + w + 0.8, y, x + w + markLen, y);
  doc.line(x + w, y - markLen, x + w, y - 0.8);
  // Bottom-left
  doc.line(x - markLen, y + h, x - 0.8, y + h);
  doc.line(x, y + h + 0.8, x, y + h + markLen);
  // Bottom-right
  doc.line(x + w + 0.8, y + h, x + w + markLen, y + h);
  doc.line(x + w, y + h + 0.8, x + w, y + h + markLen);
}

/** Texte sur une seule ligne, coupé par « ... » s'il est trop long. */
function fitLine(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && doc.getTextWidth(`${cut}...`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

export function exportA4PrintPDF(
  config: QRProjectConfig,
  loadedLogos: Record<string, HTMLImageElement>,
  loadedBgImage: HTMLImageElement | null,
  options: PrintSheetOptions
) {
  const qrCanvas = document.createElement('canvas');
  const { layout: qrLayout } = renderQRToCanvas(
    qrCanvas,
    config,
    900,
    loadedLogos,
    loadedBgImage
  );
  const qrDataUrl = qrCanvas.toDataURL('image/png');
  const qrAspect = qrLayout.canvasWidth / qrLayout.canvasHeight;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const caption =
    options.titleText.trim() || config.name || getPayloadSummary(config.content);
  const subtitle = options.subtitleText.trim();

  if (options.layout === 'stickers') {
    const [colsStr, rowsStr] = options.stickerGrid.split('x');
    const cols = Number(colsStr);
    const rows = Number(rowsStr);

    const marginX = 14;
    const marginY = 14;
    const gap = 4;
    const cellW = (pageW - marginX * 2 - gap * (cols - 1)) / cols;
    const cellH = (pageH - marginY * 2 - gap * (rows - 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = marginX + c * (cellW + gap);
        const cy = marginY + r * (cellH + gap);

        if (options.showCropMarks) {
          drawCropMarks(doc, cx, cy, cellW, cellH);
        }

        const innerPad = 3.5;
        const captionSpace = options.showCaption ? (subtitle ? 10 : 7) : 0;
        const availW = cellW - innerPad * 2;
        const availH = cellH - innerPad * 2 - captionSpace;

        let drawW = availW;
        let drawH = drawW / qrAspect;
        if (drawH > availH) {
          drawH = availH;
          drawW = drawH * qrAspect;
        }

        const imgX = cx + (cellW - drawW) / 2;
        const imgY = cy + innerPad + (availH - drawH) / 2;
        doc.addImage(qrDataUrl, 'PNG', imgX, imgY, drawW, drawH, 'qr', 'FAST');

        if (options.showCaption) {
          const textY = cy + cellH - 3.2;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(cols >= 4 ? 7.5 : 9);
          doc.setTextColor(15, 23, 42);
          doc.text(fitLine(doc, caption, cellW - 5), cx + cellW / 2, subtitle ? textY - 3.4 : textY, {
            align: 'center',
          });
          if (subtitle) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(cols >= 4 ? 5.5 : 6.5);
            doc.setTextColor(71, 85, 105);
            doc.text(fitLine(doc, subtitle, cellW - 5), cx + cellW / 2, textY, { align: 'center' });
          }
        }
      }
    }
  } else if (options.layout === 'business-cards') {
    // Standard EU business card: 85 x 55 mm, 2 cols x 5 rows = 10 cards
    const cardW = 85;
    const cardH = 55;
    const cols = 2;
    const rows = 5;
    const gapX = 8;
    const gapY = 3;
    const totalW = cols * cardW + (cols - 1) * gapX;
    const totalH = rows * cardH + (rows - 1) * gapY;
    const startX = (pageW - totalW) / 2;
    const startY = (pageH - totalH) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * (cardW + gapX);
        const y = startY + r * (cardH + gapY);

        if (options.showCropMarks) {
          drawCropMarks(doc, x, y, cardW, cardH);
        }

        // Subtle card outline
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.2);
        doc.rect(x, y, cardW, cardH);

        // QR on left side of card
        const maxQrH = cardH - 12;
        let qrH = maxQrH;
        let qrW = qrH * qrAspect;
        if (qrW > 38) {
          qrW = 38;
          qrH = qrW / qrAspect;
        }
        const qrX = x + 6;
        const qrY = y + (cardH - qrH) / 2;
        doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrW, qrH, 'qr', 'FAST');

        // Text block on right side of card
        const textX = qrX + qrW + 5;
        const textMaxW = x + cardW - textX - 5;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(caption, textX, y + 22, { maxWidth: textMaxW });

        if (options.showCaption && subtitle) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(71, 85, 105);
          doc.text(subtitle, textX, y + 28, { maxWidth: textMaxW });
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(29, 78, 216);
        doc.text('Scannez pour accéder', textX, y + cardH - 9, {
          maxWidth: textMaxW,
        });
      }
    }
  } else if (options.layout === 'table-tent') {
    // Foldable A4 table tent: 2 halves (top rotated 180° for back face, bottom upright)
    const halfH = pageH / 2;
    const margin = 16;

    if (options.showCropMarks) {
      drawCropMarks(doc, margin, margin, pageW - margin * 2, pageH - margin * 2, 4);
    }

    // Center fold line
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.35);
    doc.setLineDashPattern([2.5, 2.5], 0);
    doc.line(margin, halfH, pageW - margin, halfH);
    doc.setLineDashPattern([], 0);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text('LIGNE DE PLIAGE', pageW / 2, halfH - 2, { align: 'center' });

    // Bottom half (upright)
    const maxQr = 78;
    let drawW = maxQr;
    let drawH = drawW / qrAspect;
    if (drawH > 88) {
      drawH = 88;
      drawW = drawH * qrAspect;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    doc.text(fitLine(doc, caption, pageW - 40), pageW / 2, halfH + 22, { align: 'center' });

    if (options.showCaption && subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(71, 85, 105);
      doc.text(fitLine(doc, subtitle, pageW - 44), pageW / 2, halfH + 30, { align: 'center' });
    }

    const bottomQrX = (pageW - drawW) / 2;
    const bottomQrY = halfH + 38;
    doc.addImage(qrDataUrl, 'PNG', bottomQrX, bottomQrY, drawW, drawH, 'qr', 'FAST');

    // jsPDF centre mal un texte retourné : on part de son bord droit, il s'écrit vers la gauche.
    const upsideDown = (text: string, y: number) =>
      doc.text(text, pageW / 2 + doc.getTextWidth(text) / 2, y, { angle: 180 });

    // Top half (rotated 180° via rotated canvas so both sides of tent read upright!)
    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = qrCanvas.width;
    rotCanvas.height = qrCanvas.height;
    const rCtx = rotCanvas.getContext('2d');
    if (rCtx) {
      rCtx.translate(rotCanvas.width / 2, rotCanvas.height / 2);
      rCtx.rotate(Math.PI);
      rCtx.drawImage(qrCanvas, -qrCanvas.width / 2, -qrCanvas.height / 2);
    }
    const rotQrDataUrl = rotCanvas.toDataURL('image/png');

    const topQrX = (pageW - drawW) / 2;
    const topQrY = halfH - 38 - drawH;
    doc.addImage(rotQrDataUrl, 'PNG', topQrX, topQrY, drawW, drawH, 'verso', 'FAST');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42);
    upsideDown(fitLine(doc, caption, pageW - 40), halfH - 22);

    if (options.showCaption && subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(71, 85, 105);
      upsideDown(fitLine(doc, subtitle, pageW - 44), halfH - 30);
    }
  }

  const safeName =
    (config.name || 'myqr')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'myqr';
  doc.save(`${safeName}-planche-a4.pdf`);
}
