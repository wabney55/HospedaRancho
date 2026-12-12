"use client";

import { ChangeEvent, PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Download, Eraser, FileSignature, Upload } from "lucide-react";
import { EmptyState, LoadingBlock, Notice, PageHeading } from "@/components/ui";
import { currentMonth } from "@/lib/dates";
import { money, shortDate } from "@/lib/format";
import { paymentMethodLabel } from "@/lib/payment-methods";
import { FinanceTabs } from "@/components/finance-tabs";

type ReceiptRow = {
  id: string;
  amount: number;
  paymentCount: number;
  paidAt: string | null;
  methods: string[];
  booking: { id: string; clientName: string; startDate: string; endDate: string; totalDays: number };
};

function normalizeSignatureImage(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const scale = Math.min(1, 900 / image.width, 280 / image.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Não foi possível processar a imagem.");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            const offset = (y * canvas.width + x) * 4;
            const red = pixels.data[offset], green = pixels.data[offset + 1], blue = pixels.data[offset + 2];
            const brightness = (red + green + blue) / 3;
            const colorSpread = Math.max(red, green, blue) - Math.min(red, green, blue);
            if (red > 246 && green > 246 && blue > 246) pixels.data[offset + 3] = 0;
            else if (brightness > 218 && colorSpread < 20) pixels.data[offset + 3] = Math.min(pixels.data[offset + 3], Math.max(0, Math.round((246 - brightness) * 8)));
            if (pixels.data[offset + 3] > 12) {
              minX = Math.min(minX, x); minY = Math.min(minY, y);
              maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
            }
          }
        }
        if (maxX < minX || maxY < minY) throw new Error("Não encontrei uma assinatura escura na imagem. Tente uma foto mais nítida.");
        context.putImageData(pixels, 0, 0);
        const padding = 14;
        const cropX = Math.max(0, minX - padding), cropY = Math.max(0, minY - padding);
        const cropWidth = Math.min(canvas.width - cropX, maxX - minX + padding * 2);
        const cropHeight = Math.min(canvas.height - cropY, maxY - minY + padding * 2);
        const cropped = document.createElement("canvas");
        cropped.width = cropWidth; cropped.height = cropHeight;
        const croppedContext = cropped.getContext("2d");
        if (!croppedContext) throw new Error("Não foi possível recortar a assinatura.");
        croppedContext.drawImage(canvas, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
        const data = cropped.toDataURL("image/png");
        if (data.length > 480000) throw new Error("A imagem ficou grande demais. Recorte a foto para mostrar apenas a assinatura e tente novamente.");
        resolve(data);
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Não foi possível abrir essa imagem.")); };
    image.src = url;
  });
}

export function Receipts({ role }: { role: string }) {
  const isManager = role === "ADMIN" || role === "SUPER_ADMIN";
  const [month, setMonth] = useState(currentMonth());
  const [search, setSearch] = useState("");
  const [receipts, setReceipts] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [signature, setSignature] = useState<string | null>(null);
  const [pendingSignature, setPendingSignature] = useState<string | null>(null);
  const [signatureLoaded, setSignatureLoaded] = useState(false);
  const [signatureBusy, setSignatureBusy] = useState(false);
  const [signatureError, setSignatureError] = useState("");
  const [notice, setNotice] = useState("");
  const [pageError, setPageError] = useState("");
  const [canvasHasInk, setCanvasHasInk] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setPageError("");
    fetch("/api/receipts?month=" + month)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Não foi possível carregar os recibos.");
        return data;
      })
      .then((data) => { if (alive) setReceipts(data.receipts || []); })
      .catch((error) => { if (alive) setPageError(error instanceof Error ? error.message : "Não foi possível carregar os recibos."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [month]);

  useEffect(() => {
    if (!isManager) { setSignatureLoaded(true); return; }
    let alive = true;
    fetch("/api/settings/receipt-signature")
      .then((response) => response.json())
      .then((data) => { if (alive) setSignature(data.signatureData || null); })
      .catch(() => { if (alive) setSignatureError("Não foi possível carregar a assinatura salva."); })
      .finally(() => { if (alive) setSignatureLoaded(true); });
    return () => { alive = false; };
  }, [isManager]);

  function pointerPosition(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
    };
  }

  function startDrawing(event: ReactPointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const context = canvas.getContext("2d");
    if (!context) return;
    canvas.setPointerCapture(event.pointerId);
    const point = pointerPosition(event);
    context.beginPath(); context.moveTo(point.x, point.y);
    context.lineWidth = 5; context.lineCap = "round"; context.lineJoin = "round"; context.strokeStyle = "#183f32";
    drawingRef.current = true;
    setCanvasHasInk(true);
  }

  function continueDrawing(event: ReactPointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const context = event.currentTarget.getContext("2d");
    if (!context) return;
    const point = pointerPosition(event);
    context.lineTo(point.x, point.y); context.stroke();
  }

  function stopDrawing() { drawingRef.current = false; }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    setCanvasHasInk(false);
    setSignatureError("");
  }

  async function saveSignature(signatureData: string | null) {
    setSignatureBusy(true); setSignatureError(""); setNotice("");
    try {
      const response = await fetch("/api/settings/receipt-signature", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signatureData }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar a assinatura.");
      setSignature(data.signatureData || null); setPendingSignature(null); setCanvasHasInk(false);
      setNotice(data.signatureData ? "Assinatura salva. Ela aparecerá nos próximos recibos." : "Assinatura removida.");
      clearCanvas();
    } catch (error) {
      setSignatureError(error instanceof Error ? error.message : "Não foi possível salvar a assinatura.");
    } finally {
      setSignatureBusy(false);
    }
  }

  async function importSignature(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setSignatureError(""); setNotice("");
    if (!file.type.startsWith("image/")) { setSignatureError("Escolha uma foto ou imagem da assinatura."); return; }
    if (file.size > 10 * 1024 * 1024) { setSignatureError("A imagem deve ter menos de 10 MB."); return; }
    try {
      const data = await normalizeSignatureImage(file);
      setPendingSignature(data);
    } catch (error) {
      setSignatureError(error instanceof Error ? error.message : "Não foi possível processar a imagem.");
    }
  }

  const filtered = receipts.filter((receipt) => receipt.booking.clientName.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR")));

  return <>
    <PageHeading eyebrow="Financeiro" title="Recibos" description="Emita um recibo PDF com o total recebido em cada hospedagem, somando todas as parcelas." action={<input aria-label="Filtrar por mês" className="field" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />} />
    <FinanceTabs active="receipts" role={role} />
    {notice ? <Notice>{notice}</Notice> : null}
    {pageError ? <Notice tone="error">{pageError}</Notice> : null}
    {isManager ? <section className="card card-pad receipt-signature-card">
      <div className="card-header"><div><h2>Assinatura dos recibos</h2><p>Desenhe na tela ou importe uma imagem. A assinatura será salva para os próximos recibos.</p></div><FileSignature size={18} color="#78937a" /></div>
      {signatureError ? <Notice tone="error">{signatureError}</Notice> : null}
      <div className="receipt-signature-grid">
        <div>
          <div className="field-label">Desenhar assinatura</div>
          <canvas ref={canvasRef} width={900} height={240} className="signature-canvas" aria-label="Área para desenhar a assinatura" onPointerDown={startDrawing} onPointerMove={continueDrawing} onPointerUp={stopDrawing} onPointerCancel={stopDrawing} />
          <div className="receipt-signature-actions">
            <button type="button" className="button button-secondary button-small" onClick={clearCanvas}><Eraser size={14} /> Limpar</button>
            <button type="button" className="button button-primary button-small" disabled={!canvasHasInk || signatureBusy} onClick={() => { const data = canvasRef.current?.toDataURL("image/png"); if (data) void saveSignature(data); }}>{signatureBusy ? "Salvando..." : "Salvar desenho"}</button>
          </div>
        </div>
        <div className="receipt-signature-import">
          <div className="field-label">Ou importar uma foto</div>
          <label className="button button-secondary button-small receipt-upload-button"><Upload size={14} /> Escolher imagem<input type="file" accept="image/*" onChange={importSignature} /></label>
          <p className="field-hint">Uma foto de folha clara funciona melhor. O sistema remove o fundo branco e recorta a assinatura.</p>
          {pendingSignature ? <div className="receipt-signature-preview"><img src={pendingSignature} alt="Prévia da assinatura importada" /><button type="button" className="button button-primary button-small" disabled={signatureBusy} onClick={() => void saveSignature(pendingSignature)}>{signatureBusy ? "Salvando..." : "Salvar imagem"}</button></div> : null}
          {signatureLoaded && signature ? <div className="receipt-signature-saved"><span className="field-label">Assinatura salva</span><img src={signature} alt="Assinatura que será impressa nos recibos" /><button type="button" className="button button-danger button-small" disabled={signatureBusy} onClick={() => void saveSignature(null)}>Remover assinatura salva</button></div> : null}
          {!signatureLoaded ? <div className="field-hint">Carregando assinatura salva...</div> : null}
        </div>
      </div>
      {notice ? <div className="field-hint">A assinatura salva será aplicada somente aos recibos emitidos daqui em diante.</div> : null}
    </section> : null}

    <section className="card card-pad" style={{ marginTop: 14 }}>
      <div className="card-header"><div><h2>Hospedagens com pagamentos</h2><p>O recibo soma todos os pagamentos recebidos da hospedagem, inclusive parcelas de outros meses.</p></div></div>
      <div className="toolbar receipt-toolbar">
        <input className="field" aria-label="Buscar pelo nome do cliente" placeholder="Buscar pelo nome do cliente" value={search} onChange={(event) => setSearch(event.target.value)} />
        <span className="status-pill">{filtered.length} recibos</span>
      </div>
      {loading ? <LoadingBlock label="Carregando pagamentos..." /> : filtered.length ? <div className="receipt-table-wrap">
        <table className="receipt-table">
          <thead><tr><th>Último pagamento</th><th>Cliente</th><th>Hospedagem</th><th>Total recebido</th><th>Parcelas</th><th>Forma(s)</th><th></th></tr></thead>
          <tbody>{filtered.map((receipt) => <tr key={receipt.id}>
            <td>{receipt.paidAt ? shortDate(receipt.paidAt) : "—"}</td>
            <td><strong>{receipt.booking.clientName}</strong></td>
            <td><Link href={"/agendamentos/" + receipt.booking.id}>{shortDate(receipt.booking.startDate)} – {shortDate(receipt.booking.endDate)}</Link></td>
            <td><strong>{money(receipt.amount)}</strong></td>
            <td>{receipt.paymentCount} pagamento{receipt.paymentCount === 1 ? "" : "s"}</td>
            <td>{receipt.methods.map(paymentMethodLabel).join(", ")}</td>
            <td><a className="button button-secondary button-small" href={"/api/receipts/booking/" + receipt.booking.id}><Download size={13} /> Emitir recibo total</a></td>
          </tr>)}</tbody>
        </table>
      </div> : <EmptyState title="Nenhuma hospedagem com pagamento neste mês" detail="As hospedagens aparecerão aqui quando receberem algum pagamento no mês selecionado." />}
      {!loading && receipts.length >= 250 ? <div className="field-hint">Exibindo as 250 hospedagens mais recentes com recebimento no mês.</div> : null}
    </section>
  </>;
}

