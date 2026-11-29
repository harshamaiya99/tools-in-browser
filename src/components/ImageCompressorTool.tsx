import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  ImageDown,
  ImagePlus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeProvider";

type OutputFormat = "image/jpeg" | "image/webp" | "image/png";

const MAX_DIMENSION = 12000;
const outputFormats: Array<{ value: OutputFormat; label: string; extension: string }> = [
  { value: "image/jpeg", label: "JPEG", extension: "jpg" },
  { value: "image/webp", label: "WebP", extension: "webp" },
  { value: "image/png", label: "PNG", extension: "png" },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function clampDimension(value: number) {
  return Math.max(1, Math.min(MAX_DIMENSION, Math.round(value)));
}

export function ImageCompressorTool({ onBack }: { onBack: () => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bitmapRef = useRef<ImageBitmap | null>(null);
  const operationRef = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [outputUrl, setOutputUrl] = useState("");
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [originalDimensions, setOriginalDimensions] = useState<{ width: number; height: number } | null>(null);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [quality, setQuality] = useState(80);
  const [busy, setBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const maxScale = originalDimensions
    ? Math.min(1, MAX_DIMENSION / originalDimensions.width, MAX_DIMENSION / originalDimensions.height)
    : 1;
  const maxOutputWidth = originalDimensions ? Math.max(1, Math.floor(originalDimensions.width * maxScale)) : MAX_DIMENSION;
  const maxOutputHeight = originalDimensions ? Math.max(1, Math.floor(originalDimensions.height * maxScale)) : MAX_DIMENSION;

  useEffect(() => {
    if (!sourceUrl) return;
    return () => URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => {
    if (!outputBlob) {
      setOutputUrl("");
      return;
    }
    const url = URL.createObjectURL(outputBlob);
    setOutputUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [outputBlob]);

  useEffect(() => () => bitmapRef.current?.close(), []);

  const clearOutput = () => {
    setOutputBlob(null);
    setError(null);
  };

  const openImage = async (nextFile?: File) => {
    if (!nextFile) return;
    if (!nextFile.type.startsWith("image/")) {
      setError("Choose a supported image file.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const operation = ++operationRef.current;
    bitmapRef.current?.close();
    bitmapRef.current = null;
    setFile(nextFile);
    setSourceUrl(URL.createObjectURL(nextFile));
    setOriginalDimensions(null);
    setOutputBlob(null);
    setBusy(false);
    setError(null);

    try {
      const bitmap = await createImageBitmap(nextFile);
      if (operation !== operationRef.current) {
        bitmap.close();
        return;
      }
      bitmapRef.current = bitmap;
      const scale = Math.min(1, MAX_DIMENSION / bitmap.width, MAX_DIMENSION / bitmap.height);
      const initialWidth = Math.max(1, Math.round(bitmap.width * scale));
      const initialHeight = Math.max(1, Math.round(bitmap.height * scale));
      setOriginalDimensions({ width: bitmap.width, height: bitmap.height });
      setWidth(initialWidth);
      setHeight(initialHeight);
      setFormat("image/webp");
    } catch (cause) {
      if (operation !== operationRef.current) return;
      setError(cause instanceof Error ? `Could not open this image: ${cause.message}` : "Could not open this image.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const clearImage = () => {
    operationRef.current++;
    bitmapRef.current?.close();
    bitmapRef.current = null;
    setFile(null);
    setSourceUrl("");
    setOutputBlob(null);
    setBusy(false);
    setOriginalDimensions(null);
    setWidth(0);
    setHeight(0);
    setError(null);
  };

  const changeWidth = (nextWidth: number) => {
    if (!originalDimensions || !Number.isFinite(nextWidth)) return;
    const next = Math.min(maxOutputWidth, clampDimension(nextWidth));
    setWidth(next);
    setHeight(Math.max(1, Math.round(next * originalDimensions.height / originalDimensions.width)));
    clearOutput();
  };

  const changeHeight = (nextHeight: number) => {
    if (!originalDimensions || !Number.isFinite(nextHeight)) return;
    const next = Math.min(maxOutputHeight, clampDimension(nextHeight));
    setHeight(next);
    setWidth(Math.max(1, Math.round(next * originalDimensions.width / originalDimensions.height)));
    clearOutput();
  };

  const editWidth = (rawValue: string) => {
    if (rawValue === "") {
      setWidth(0);
      setHeight(0);
      clearOutput();
      return;
    }
    changeWidth(Number(rawValue));
  };

  const editHeight = (rawValue: string) => {
    if (rawValue === "") {
      setWidth(0);
      setHeight(0);
      clearOutput();
      return;
    }
    changeHeight(Number(rawValue));
  };

  const compress = async () => {
    const bitmap = bitmapRef.current;
    if (!file || !bitmap || !width || !height) return;
    const operation = ++operationRef.current;
    setBusy(true);
    setError(null);
    setOutputBlob(null);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is not supported by this browser.");
      if (format === "image/jpeg") {
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => result ? resolve(result) : reject(new Error("The browser could not encode this image.")),
          format,
          format === "image/png" ? undefined : quality / 100,
        );
      });
      if (operation !== operationRef.current) return;
      if (blob.type !== format) {
        throw new Error(`${outputFormats.find((item) => item.value === format)?.label} export is not supported by this browser.`);
      }
      setOutputBlob(blob);
    } catch (cause) {
      if (operation !== operationRef.current) return;
      setError(cause instanceof Error ? cause.message : "Could not compress this image.");
    } finally {
      if (operation === operationRef.current) setBusy(false);
    }
  };

  const download = () => {
    if (!outputBlob || !file) return;
    const selectedFormat = outputFormats.find((item) => item.value === format);
    if (!selectedFormat) return;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    const anchor = document.createElement("a");
    anchor.href = outputUrl;
    anchor.download = `${baseName}-compressed.${selectedFormat.extension}`;
    anchor.click();
  };

  const selectFormat = (nextFormat: OutputFormat) => {
    setFormat(nextFormat);
    clearOutput();
  };

  const selectQuality = (nextQuality: number) => {
    setQuality(nextQuality);
    clearOutput();
  };

  const reduction = file && outputBlob
    ? Math.round((1 - outputBlob.size / file.size) * 100)
    : null;

  return (
    <main className="app-shell image-compressor-shell">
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
          <div className="image-compressor-brand-mark"><ImageDown aria-hidden="true" /></div>
          <div className="hidden min-w-0 sm:block">
            <div className="brand-title">Image Compressor</div>
            <div className="brand-subtitle">Reduce file size and resize images</div>
          </div>
        </div>
        <div className="image-compressor-toolbar-actions">
          <div className="image-compressor-privacy"><ShieldCheck aria-hidden="true" /> Processed in your browser</div>
          <ThemeToggle />
        </div>
      </header>

      <section className="image-compressor-workspace">
        <div className="image-compressor-heading">
          <div>
            <h1>Compress an image</h1>
            <p>Resize with the original aspect ratio or choose a lighter image format. Your image stays on this device.</p>
          </div>
        </div>

        <div className="image-compressor-grid">
          <section className="image-compressor-card image-compressor-source">
            <div className="image-compressor-card-heading">
              <span className="pane-kicker">SOURCE IMAGE</span>
              {file && (
                <div className="image-compressor-source-actions">
                  <Button variant="outline" size="sm" className="pane-action-button" onClick={() => fileInputRef.current?.click()}>
                    <ImagePlus aria-hidden="true" /> Change
                  </Button>
                  <Button variant="outline" size="icon" className="pane-action-button pane-action-icon" onClick={clearImage} aria-label="Remove image" title="Remove image">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
            <div
              className={`image-compressor-original-preview ${isDragging ? "image-compressor-drop-active" : ""} ${file ? "" : "image-compressor-source-empty"}`}
              onDragEnter={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setIsDragging(false);
                void openImage(event.dataTransfer.files[0]);
              }}
            >
              {sourceUrl ? (
                <img src={sourceUrl} alt={`Original ${file?.name ?? "image"}`} />
              ) : (
                <button type="button" className="image-compressor-upload" onClick={() => fileInputRef.current?.click()}>
                  <span className="image-compressor-upload-icon"><ImagePlus aria-hidden="true" /></span>
                  <strong>Choose an image</strong>
                  <span>or drag and drop a file here</span>
                  <span className="image-compressor-upload-cta">Browse files</span>
                </button>
              )}
            </div>
            <div className="image-compressor-source-footer">
              <span className="image-compressor-file-name" title={file?.name}>{file?.name ?? "JPEG, PNG, WebP, GIF"}</span>
              {file && <span>{formatBytes(file.size)}</span>}
            </div>
          </section>

          <section className="image-compressor-card image-compressor-controls">
            <div className="image-compressor-card-heading">
              <span className="pane-kicker">SETTINGS</span>
            </div>
            <div className="image-compressor-settings-body">
              <div className="image-compressor-dimensions">
                <label htmlFor="image-output-width">
                  Width
                  <span><input id="image-output-width" type="number" min="1" max={maxOutputWidth} value={width || ""} onChange={(event) => editWidth(event.currentTarget.value)} disabled={!originalDimensions} /> px</span>
                </label>
                <span className="image-compressor-ratio" aria-label="Aspect ratio is locked">↔</span>
                <label htmlFor="image-output-height">
                  Height
                  <span><input id="image-output-height" type="number" min="1" max={maxOutputHeight} value={height || ""} onChange={(event) => editHeight(event.currentTarget.value)} disabled={!originalDimensions} /> px</span>
                </label>
              </div>
              <p className="image-compressor-help">Aspect ratio stays locked. Maximum dimension: {MAX_DIMENSION.toLocaleString()} px.</p>

              <div className="image-compressor-field">
                <label htmlFor="image-output-format">Output format</label>
                <select id="image-output-format" value={format} onChange={(event) => selectFormat(event.currentTarget.value as OutputFormat)} disabled={!file}>
                  {outputFormats.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </div>

              <div className={`image-compressor-field image-compressor-quality ${format === "image/png" ? "image-compressor-disabled" : ""}`}>
                <label htmlFor="image-output-quality">
                  Quality <span>{format === "image/png" ? "Lossless" : `${quality}%`}</span>
                </label>
                <input
                  id="image-output-quality"
                  type="range"
                  min="10"
                  max="100"
                  step="1"
                  value={quality}
                  onChange={(event) => selectQuality(Number(event.currentTarget.value))}
                  disabled={!file || format === "image/png"}
                />
                <span className="image-compressor-help">PNG is lossless; JPEG and WebP use the selected quality.</span>
              </div>
            </div>
            <Button className="image-compressor-run-button" onClick={() => void compress()} disabled={!originalDimensions || busy}>
              <ImageDown aria-hidden="true" /> {busy ? "Compressing…" : "Compress image"}
            </Button>
          </section>

          <section className="image-compressor-card image-compressor-result">
            <div className="image-compressor-card-heading">
              <span className="pane-kicker">RESULT</span>
              {outputBlob && (
                <Button variant="outline" size="sm" className="pane-action-button" onClick={download}>
                  <Download aria-hidden="true" /> Download
                </Button>
              )}
            </div>
            <div className="image-compressor-result-preview">
              {outputUrl ? (
                <img src={outputUrl} alt={`Compressed ${file?.name ?? "image"}`} />
              ) : (
                <div className="image-compressor-empty-state">
                  <div className="image-compressor-empty-icon"><ImageDown aria-hidden="true" /></div>
                  <strong>Your compressed image will appear here</strong>
                  <span>Choose an image and adjust settings to get started.</span>
                </div>
              )}
            </div>
            <div className="image-compressor-stats">
              <div><span>Original</span><strong>{file ? formatBytes(file.size) : "—"}</strong></div>
              <div><span>Compressed</span><strong>{outputBlob ? formatBytes(outputBlob.size) : "—"}</strong></div>
              <div><span>Change</span><strong className={reduction !== null && reduction > 0 ? "image-compressor-saved" : ""}>{reduction === null ? "—" : reduction > 0 ? `${reduction}% smaller` : reduction < 0 ? `${Math.abs(reduction)}% larger` : "Same size"}</strong></div>
            </div>
            <div className="image-compressor-result-footer">
              <span>{outputBlob ? outputFormats.find((item) => item.value === format)?.label : "Ready when you are"}</span>
              <span>{outputBlob ? "Image stays on this device" : "No upload required"}</span>
            </div>
          </section>
          </div>

        {error && <div className="image-compressor-error" role="alert">{error}</div>}
        <input
          ref={fileInputRef}
          className="sr-only"
          type="file"
          accept="image/*"
          aria-label="Choose image"
          onChange={(event) => void openImage(event.currentTarget.files?.[0])}
        />
      </section>
    </main>
  );
}
