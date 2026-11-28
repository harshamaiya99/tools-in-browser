import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { ArrowLeft, Download, QrCode, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeProvider";

type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export function QrCodeTool({ onBack }: { onBack: () => void }) {
  const [value, setValue] = useState("");
  const [size, setSize] = useState(320);
  const [errorCorrectionLevel, setErrorCorrectionLevel] = useState<ErrorCorrectionLevel>("M");
  const [dataUrl, setDataUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const generationRef = useRef(0);

  useEffect(() => {
    const generation = ++generationRef.current;
    if (!value) {
      setDataUrl("");
      setError(null);
      return;
    }

    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      errorCorrectionLevel,
      color: { dark: "#111114", light: "#ffffff" },
    })
      .then((result) => {
        if (generation !== generationRef.current) return;
        setDataUrl(result);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (generation !== generationRef.current) return;
        setDataUrl("");
        setError(cause instanceof Error ? cause.message : "Could not generate a QR code from this content.");
      });

    return () => {
      generationRef.current++;
    };
  }, [value, size, errorCorrectionLevel]);

  const download = () => {
    if (!dataUrl) return;
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = "qrcode.png";
    anchor.click();
  };

  const clear = () => {
    setValue("");
    setError(null);
  };

  return (
    <main className="app-shell qr-app-shell">
      <header className="toolbar">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="toolbar-icon editor-home-button"
            onClick={onBack}
            aria-label="Back to all tools"
            title="Back to all tools"
          >
            <ArrowLeft />
          </Button>
          <div className="qr-brand-mark"><QrCode aria-hidden="true" /></div>
          <div className="hidden min-w-0 sm:block">
            <div className="brand-title">QR Code Generator</div>
            <div className="brand-subtitle">Create and download QR codes instantly</div>
          </div>
        </div>
        <div className="qr-toolbar-actions">
          <div className="qr-privacy-note"><ShieldCheck aria-hidden="true" /> Generated in your browser</div>
          <ThemeToggle />
        </div>
      </header>

      <section className="qr-workspace">
        <div className="qr-page-heading">
          <div>
            <span className="pane-kicker">QUICK & PRIVATE</span>
            <h1>Create a QR code</h1>
            <p>Enter text or a URL. Your QR code updates automatically as you type.</p>
          </div>
          <Button variant="outline" size="sm" className="pane-action-button" onClick={clear} disabled={!value}>
            <Trash2 aria-hidden="true" /> Clear
          </Button>
        </div>

        <div className="qr-workspace-grid">
          <section className="qr-card qr-input-card">
            <div className="qr-card-heading">
              <span className="pane-kicker">CONTENT</span>
              <span>{value.length.toLocaleString()} characters</span>
            </div>
            <label className="qr-input-label" htmlFor="qr-content">Text or URL</label>
            <textarea
              id="qr-content"
              value={value}
              onChange={(event) => setValue(event.currentTarget.value)}
              placeholder="https://example.com or any text…"
              spellCheck={false}
            />
            <div className="qr-controls">
              <label>
                <span>Image size</span>
                <select value={size} onChange={(event) => setSize(Number(event.currentTarget.value))}>
                  <option value={256}>256 × 256</option>
                  <option value={320}>320 × 320</option>
                  <option value={512}>512 × 512</option>
                  <option value={1024}>1024 × 1024</option>
                </select>
              </label>
              <label>
                <span>Error correction</span>
                <select
                  value={errorCorrectionLevel}
                  onChange={(event) => setErrorCorrectionLevel(event.currentTarget.value as ErrorCorrectionLevel)}
                >
                  <option value="L">Low · 7%</option>
                  <option value="M">Medium · 15%</option>
                  <option value="Q">Quartile · 25%</option>
                  <option value="H">High · 30%</option>
                </select>
              </label>
            </div>
            <p className="qr-help-text">Higher error correction makes the code more resilient but denser.</p>
          </section>

          <section className="qr-card qr-result-card">
            <div className="qr-card-heading">
              <span className="pane-kicker">PREVIEW</span>
              <Button
                variant="outline"
                size="sm"
                className="pane-action-button"
                onClick={download}
                disabled={!dataUrl}
              >
                <Download aria-hidden="true" /> Download PNG
              </Button>
            </div>
            <div className="qr-preview-area">
              {dataUrl ? (
                <div className="qr-image-frame">
                  <img src={dataUrl} alt="Generated QR code" />
                </div>
              ) : (
                <div className="qr-empty-state">
                  <div className="qr-empty-icon"><QrCode aria-hidden="true" /></div>
                  <strong>Your QR code will appear here</strong>
                  <span>Enter some text or a URL to get started.</span>
                </div>
              )}
              {error && <div className="qr-error" role="alert">{error}</div>}
            </div>
            <div className="qr-result-footer">
              <span>{dataUrl ? `${size} × ${size} px · PNG` : "Ready when you are"}</span>
              <span>Text stays on this device</span>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
