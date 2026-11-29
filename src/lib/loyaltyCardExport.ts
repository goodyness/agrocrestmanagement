import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { encodeLoyaltyQrValue } from "./loyalty";

export interface LoyaltyCardExportParams {
  customerName: string;
  contactLabel: string;
  qrToken: string;
  cycleNumber: number;
}

async function renderCardCanvas(params: LoyaltyCardExportParams): Promise<HTMLCanvasElement> {
  const qrValue = encodeLoyaltyQrValue(params.qrToken);
  const qrUrl = await QRCode.toDataURL(qrValue, {
    width: 360,
    margin: 2,
    color: { dark: "#173e2a", light: "#ffffff" },
  });

  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrUrl;
  });

  const width = 900;
  const height = 520;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Left emerald panel
  const grad = ctx.createLinearGradient(0, 0, 520, height);
  grad.addColorStop(0, "#0d291b");
  grad.addColorStop(1, "#174b30");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 520, height);

  // Subtle decorative border
  ctx.strokeStyle = "#d1fae5";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Left panel typography
  ctx.fillStyle = "#a7f3d0";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText("AGROCREST FARM", 48, 76);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px Arial, sans-serif";
  ctx.fillText("Rewards Card", 48, 130);

  ctx.fillStyle = "#d1fae5";
  ctx.font = "20px Arial, sans-serif";
  ctx.fillText("Your purchases. Your rewards.", 48, 166);

  ctx.fillStyle = "#a7f3d0";
  ctx.font = "bold 16px Arial, sans-serif";
  ctx.fillText("MEMBER NAME", 48, 250);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.fillText(params.customerName.slice(0, 26), 48, 290);

  if (params.contactLabel) {
    ctx.fillStyle = "#d1fae5";
    ctx.font = "20px Arial, sans-serif";
    ctx.fillText(params.contactLabel, 48, 328);
  }

  ctx.fillStyle = "#a7f3d0";
  ctx.font = "18px Arial, sans-serif";
  ctx.fillText(`Cycle #${params.cycleNumber} · Show QR at checkout or pickup`, 48, 446);

  // Right QR panel
  ctx.drawImage(qrImg, 560, 74, 290, 290);

  ctx.fillStyle = "#173e2a";
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "center";
  ctx.fillText(qrValue.slice(0, 22), 705, 396);
  if (qrValue.length > 22) {
    ctx.fillText(qrValue.slice(22), 705, 422);
  }

  ctx.fillStyle = "#4b5563";
  ctx.font = "16px Arial, sans-serif";
  ctx.fillText("Scan to stamp sale or redeem gift", 705, 462);

  return canvas;
}

export async function downloadLoyaltyCardPng(params: LoyaltyCardExportParams) {
  const canvas = await renderCardCanvas(params);
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `agrocrest-rewards-${params.customerName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function downloadLoyaltyCardPdf(params: LoyaltyCardExportParams) {
  const canvas = await renderCardCanvas(params);
  const imgData = canvas.toDataURL("image/png");
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [148, 86],
  });
  doc.addImage(imgData, "PNG", 0, 0, 148, 86);
  doc.save(`agrocrest-rewards-${params.customerName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
}
