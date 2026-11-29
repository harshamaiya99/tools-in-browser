import { useEffect, useRef, useState } from "react";
import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ArrowDown, ArrowLeft, ArrowUp, Crop, Download, FileArchive, FileImage, FilePlus2, FileStack, FileText, Image, RotateCcw, RotateCw, Scissors, ShieldCheck, Stamp, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeProvider";

interface PdfSource {
  id: string;
  file: File;
  bytes: Uint8Array;
  pageCount: number;
}

interface PdfPage {
  sourceId: string;
  pageIndex: number;
}

interface PdfOutput {
  id: string;
  name: string;
  url: string;
  size: number;
  pageCount: number;
  format: "PDF" | "JPEG" | "PNG" | "TEXT";
  sizeChange?: number;
}

type PdfMode = "merge" | "split" | "extract" | "organize" | "compress" | "rotate-pages" | "rotate-crop" | "page-numbers" | "watermark" | "sign" | "metadata" | "images-to-pdf" | "pdf-to-jpg" | "pdf-to-png" | "extract-text";

const compressionPresets = {
  balanced: { dpi: 120, quality: 0.72, label: "Balanced" },
  smaller: { dpi: 90, quality: 0.58, label: "Smaller file" },
  clearer: { dpi: 160, quality: 0.84, label: "Clearer text and images" },
} as const;

type CompressionPreset = keyof typeof compressionPresets;

const pdfTools: Array<{
  id: PdfMode;
  title: string;
  description: string;
  action: string;
  Icon: typeof FileText;
}> = [
  { id: "merge", title: "Merge PDF", description: "Combine PDF files into one document in the order you choose.", action: "Choose PDFs", Icon: FileStack },
  { id: "split", title: "Split PDF", description: "Separate selected page ranges into individual PDF files.", action: "Choose a PDF", Icon: Scissors },
  { id: "extract", title: "Extract pages", description: "Select specific pages and save them together as a new PDF.", action: "Choose a PDF", Icon: FileStack },
  { id: "organize", title: "Organize PDF", description: "Reorder pages or remove the ones you don't need.", action: "Choose a PDF", Icon: FileText },
  { id: "compress", title: "Compress PDF", description: "Reduce file size by optimizing page image quality and resolution.", action: "Choose a PDF", Icon: FileArchive },
  { id: "rotate-pages", title: "Rotate pages", description: "Rotate individual pages without changing the others.", action: "Choose a PDF", Icon: RotateCw },
  { id: "rotate-crop", title: "Rotate & crop", description: "Rotate pages and trim their margins by percentage.", action: "Choose a PDF", Icon: Crop },
  { id: "page-numbers", title: "Add page numbers", description: "Add page numbers to every page of your PDF.", action: "Choose a PDF", Icon: FileText },
  { id: "watermark", title: "Watermark PDF", description: "Stamp every page with custom watermark text.", action: "Choose a PDF", Icon: Stamp },
  { id: "sign", title: "Sign PDF", description: "Draw a signature and place it on a page in your document.", action: "Choose a PDF", Icon: Stamp },
  { id: "metadata", title: "Edit PDF metadata", description: "Update the document title, author, and subject.", action: "Choose a PDF", Icon: FileText },
  { id: "images-to-pdf", title: "Images to PDF", description: "Turn JPG, PNG, and other browser-supported images into PDF pages.", action: "Choose images", Icon: Image },
  { id: "pdf-to-jpg", title: "PDF to JPG", description: "Convert each page of a PDF into a downloadable JPG image.", action: "Choose a PDF", Icon: FileImage },
  { id: "pdf-to-png", title: "PDF to PNG", description: "Convert each page of a PDF into a downloadable PNG image.", action: "Choose a PDF", Icon: FileImage },
  { id: "extract-text", title: "Extract text", description: "Save selectable PDF text as a plain text file.", action: "Choose a PDF", Icon: FileText },
];

function pageKey(page: PdfPage): string {
  return `${page.sourceId}:${page.pageIndex}`;
}

function parsePageRanges(value: string, pageCount: number): number[][] {
  const parts = value.split(";");
  if (!value.trim() || parts.some((part) => !part.trim())) {
    throw new Error("Enter one or more page ranges, separated with semicolons.");
  }

  return parts.map((part) => {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error(`“${part.trim()}” is not a valid range. Use formats like 1-3; 5-7.`);

    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last > pageCount) {
      throw new Error(`Page ranges must be between 1 and ${pageCount}, with the first page no greater than the last.`);
    }

    return Array.from({ length: last - first + 1 }, (_, index) => first - 1 + index);
  });
}

async function imageFileToPdf(file: File): Promise<Uint8Array> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`The image “${file.name}” could not be decoded by this browser.`);
  }
  try {
    if (bitmap.width * bitmap.height > 25_000_000) {
      throw new Error(`The image “${file.name}” is too large to convert safely (maximum 25 megapixels).`);
    }

    const pdfDocument = await PDFDocument.create();
    let image;
    if (file.type === "image/jpeg") {
      image = await pdfDocument.embedJpg(await file.arrayBuffer());
    } else if (file.type === "image/png") {
      image = await pdfDocument.embedPng(await file.arrayBuffer());
    } else {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error(`The image “${file.name}” could not be converted in this browser.`);
      context.drawImage(bitmap, 0, 0);
      const png = await new Promise<Uint8Array>((resolve, reject) => {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            reject(new Error(`The image “${file.name}” could not be converted in this browser.`));
            return;
          }
          resolve(new Uint8Array(await blob.arrayBuffer()));
        }, "image/png");
      });
      image = await pdfDocument.embedPng(png);
      canvas.width = 0;
      canvas.height = 0;
    }

    const pageWidth = image.width > image.height ? 841.89 : 595.28;
    const pageHeight = image.width > image.height ? 595.28 : 841.89;
    const scale = Math.min((pageWidth - 48) / image.width, (pageHeight - 48) / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    const page = pdfDocument.addPage([pageWidth, pageHeight]);
    page.drawImage(image, {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height,
    });
    return pdfDocument.save();
  } finally {
    bitmap.close();
  }
}

export function PdfToolkit({ onBack }: { onBack: () => void }) {
  const [activeMode, setActiveMode] = useState<PdfMode | null>(null);
  const [sources, setSources] = useState<PdfSource[]>([]);
  const [pages, setPages] = useState<PdfPage[]>([]);
  const [splitRanges, setSplitRanges] = useState("");
  const [selectedPages, setSelectedPages] = useState<Set<string>>(new Set());
  const [outputs, setOutputs] = useState<PdfOutput[]>([]);
  const [rotation, setRotation] = useState(0);
  const [cropPercent, setCropPercent] = useState(0);
  const [numberPages, setNumberPages] = useState(false);
  const [watermark, setWatermark] = useState("");
  const [pageRotations, setPageRotations] = useState<Map<string, number>>(new Map());
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [signaturePageKey, setSignaturePageKey] = useState("");
  const [signatureDrawing, setSignatureDrawing] = useState(false);
  const [metadataTitle, setMetadataTitle] = useState("");
  const [metadataAuthor, setMetadataAuthor] = useState("");
  const [metadataSubject, setMetadataSubject] = useState("");
  const [compressionPreset, setCompressionPreset] = useState<CompressionPreset>("balanced");
  const [operationProgress, setOperationProgress] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [draggedPageIndex, setDraggedPageIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const signatureCanvasRef = useRef<HTMLCanvasElement>(null);
  const pageSignature = pages.map(pageKey).sort().join("|");
  const sourceIdRef = useRef(0);
  const outputsRef = useRef<PdfOutput[]>([]);

  useEffect(() => () => {
    outputsRef.current.forEach((output) => URL.revokeObjectURL(output.url));
  }, []);

  useEffect(() => {
    if (!pages.length || !sources.length) return;
    let cancelled = false;
    const renderTasks: RenderTask[] = [];
    const documents = new Map<string, Promise<PDFDocumentProxy>>();

    const renderPreviews = async () => {
      setPreviewError(null);
      const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      GlobalWorkerOptions.workerSrc = worker.default;

      for (const page of pages) {
        if (cancelled) return;
        const key = pageKey(page);
        const canvas = pageCanvasesRef.current.get(key);
        const source = sources.find((item) => item.id === page.sourceId);
        if (!canvas || !source) continue;

        let documentTask = documents.get(source.id);
        if (!documentTask) {
          documentTask = getDocument({ data: new Uint8Array(source.bytes) }).promise;
          documents.set(source.id, documentTask);
        }
        const pdf = await documentTask;
        const pdfPage = await pdf.getPage(page.pageIndex + 1);
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(0.42, 170 / baseViewport.width, 220 / baseViewport.height);
        const viewport = pdfPage.getViewport({ scale });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Your browser could not create a page preview.");
        const task = pdfPage.render({ canvasContext: context, viewport });
        renderTasks.push(task);
        await task.promise;
      }
    };

    void renderPreviews()
      .catch((cause: unknown) => {
        if (!cancelled) {
          setPreviewError(cause instanceof Error ? `Page previews could not be rendered: ${cause.message}` : "Page previews could not be rendered.");
        }
      })
      .finally(() => {
        for (const documentTask of documents.values()) {
          void documentTask.then((pdf) => pdf.destroy()).catch(() => undefined);
        }
      });

    return () => {
      cancelled = true;
      renderTasks.forEach((task) => task.cancel());
    };
  }, [pageSignature, sources]);

  const clearOutputs = () => {
    outputsRef.current.forEach((output) => URL.revokeObjectURL(output.url));
    outputsRef.current = [];
    setOutputs([]);
  };

  const addFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length || busy) return;
    if (activeMode !== "merge" && activeMode !== "images-to-pdf" && files.length > 1) {
      setError("Choose one file at a time for this tool.");
      return;
    }

    setBusy(true);
    setError(null);
    clearOutputs();
    try {
      const loaded: PdfSource[] = [];
      for (const file of files) {
        try {
          let bytes: Uint8Array;
          const extension = file.name.toLowerCase().split(".").pop();
          const isPdf = file.type === "application/pdf" || extension === "pdf";
          const isImage = file.type.startsWith("image/") || ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"].includes(extension ?? "");
          if (activeMode === "images-to-pdf" && !isImage) {
            throw new Error(`“${file.name}” is not a supported image file.`);
          }
          if (activeMode !== "images-to-pdf" && !isPdf) {
            throw new Error(`“${file.name}” is not a PDF file.`);
          }
          if (isPdf) {
            bytes = new Uint8Array(await file.arrayBuffer());
          } else if (isImage) {
            bytes = await imageFileToPdf(file);
          } else {
            throw new Error(`“${file.name}” is not a supported file.`);
          }
          const document = await PDFDocument.load(bytes);
          const pageCount = document.getPageCount();
          if (pageCount === 0) throw new Error("This PDF has no pages.");
          loaded.push({
            id: `pdf-${++sourceIdRef.current}`,
            file,
            bytes,
            pageCount,
          });
        } catch (cause) {
          if (cause instanceof Error && (
            cause.message === "This PDF has no pages."
            || cause.message.startsWith("“")
            || cause.message.startsWith("The image")
          )) throw cause;
          throw new Error(`Could not open “${file.name}”. The PDF may be damaged, encrypted, or unsupported.`);
        }
      }

      setSources((current) => [...current, ...loaded]);
      setPages((current) => [
        ...current,
        ...loaded.flatMap((source) => Array.from({ length: source.pageCount }, (_, pageIndex) => ({
          sourceId: source.id,
          pageIndex,
        }))),
      ]);
      if (activeMode === "sign" && loaded[0]) {
        setSignaturePageKey(`${loaded[0].id}:0`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read the selected PDF files.");
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeSource = (sourceId: string) => {
    clearOutputs();
    setSources((current) => current.filter((source) => source.id !== sourceId));
    setPages((current) => current.filter((page) => page.sourceId !== sourceId));
    setSelectedPages((current) => new Set([...current].filter((key) => !key.startsWith(`${sourceId}:`))));
    setPageRotations((current) => new Map([...current].filter(([key]) => !key.startsWith(`${sourceId}:`))));
    if (signaturePageKey.startsWith(`${sourceId}:`)) {
      setSignaturePageKey("");
      clearSignature();
    }
    setError(null);
  };

  const removePage = (pageIndex: number) => {
    clearOutputs();
    const removed = pages[pageIndex];
    if (removed) setSelectedPages((current) => {
      const next = new Set(current);
      next.delete(pageKey(removed));
      return next;
    });
    if (removed) setPageRotations((current) => {
      const next = new Map(current);
      next.delete(pageKey(removed));
      return next;
    });
    setPages((current) => current.filter((_, index) => index !== pageIndex));
    setError(null);
  };

  const movePage = (pageIndex: number, direction: -1 | 1) => {
    const destination = pageIndex + direction;
    if (destination < 0 || destination >= pages.length) return;
    reorderPage(pageIndex, destination);
  };

  const reorderPage = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= pages.length || toIndex >= pages.length) return;
    clearOutputs();
    setPages((current) => {
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setError(null);
  };

  const createPdf = async (selectedPages: PdfPage[], fileName: string, applyEdits = false): Promise<PdfOutput> => {
    const sourceDocuments = new Map<string, PDFDocument>();
    const outputDocument = await PDFDocument.create();
    for (const page of selectedPages) {
      let sourceDocument = sourceDocuments.get(page.sourceId);
      if (!sourceDocument) {
        const source = sources.find((item) => item.id === page.sourceId);
        if (!source) throw new Error("A source PDF is no longer available. Add the file again and retry.");
        sourceDocument = await PDFDocument.load(new Uint8Array(source.bytes));
        sourceDocuments.set(page.sourceId, sourceDocument);
      }
      const [copiedPage] = await outputDocument.copyPages(sourceDocument, [page.pageIndex]);
      outputDocument.addPage(copiedPage);
    }

    if (applyEdits) {
      const font = await outputDocument.embedFont(StandardFonts.Helvetica);
      const signatureBytes = activeMode === "sign" && signatureData
        ? Uint8Array.from(atob(signatureData.split(",")[1]), (character) => character.charCodeAt(0))
        : null;
      const signatureImage = signatureBytes ? await outputDocument.embedPng(signatureBytes) : null;
      for (const [index, page] of outputDocument.getPages().entries()) {
        const pageRotation = rotation + (activeMode === "rotate-pages" ? pageRotations.get(pageKey(selectedPages[index])) ?? 0 : 0);
        if (pageRotation) {
          page.setRotation(degrees((page.getRotation().angle + pageRotation + 360) % 360));
        }

        if (cropPercent > 0) {
          const box = page.getCropBox();
          const horizontalInset = box.width * cropPercent / 100;
          const verticalInset = box.height * cropPercent / 100;
          page.setCropBox(
            box.x + horizontalInset,
            box.y + verticalInset,
            box.width - horizontalInset * 2,
            box.height - verticalInset * 2,
          );
        }

        const box = page.getCropBox();
        if (numberPages) {
          const label = `${index + 1} / ${selectedPages.length}`;
          const size = 10;
          const textWidth = font.widthOfTextAtSize(label, size);
          page.drawText(label, {
            x: box.x + (box.width - textWidth) / 2,
            y: box.y + 12,
            size,
            font,
            color: rgb(0.35, 0.35, 0.35),
          });
        }
        if (watermark.trim()) {
          const label = watermark.trim().slice(0, 100);
          const size = Math.min(42, Math.max(18, 1800 / Math.max(label.length, 1)));
          const textWidth = font.widthOfTextAtSize(label, size);
          page.drawText(label, {
            x: box.x + (box.width - textWidth) / 2,
            y: box.y + (box.height - size) / 2,
            size,
            font,
            color: rgb(0.45, 0.45, 0.45),
            opacity: 0.22,
            rotate: degrees(-35),
          });
        }
        if (signatureImage && pageKey(selectedPages[index]) === signaturePageKey) {
          const signatureWidth = Math.min(170, box.width * 0.35);
          const signatureHeight = signatureWidth * signatureImage.height / signatureImage.width;
          page.drawImage(signatureImage, {
            x: box.x + (box.width - signatureWidth) / 2,
            y: box.y + 24,
            width: signatureWidth,
            height: signatureHeight,
          });
        }
      }
      if (activeMode === "metadata") {
        outputDocument.setTitle(metadataTitle.trim());
        outputDocument.setAuthor(metadataAuthor.trim());
        outputDocument.setSubject(metadataSubject.trim());
      }
    }

    const bytes = await outputDocument.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    return {
      id: `${Date.now()}-${Math.random()}`,
      name: fileName,
      url,
      size: bytes.byteLength,
      pageCount: selectedPages.length,
      format: "PDF",
    };
  };

  const exportEditedPdf = async () => {
    if (!pages.length) return;
    const pagesToExport = activeMode === "extract"
      ? pages.filter((page) => selectedPages.has(pageKey(page)))
      : pages;
    if (!pagesToExport.length) {
      setError("Select at least one page to extract.");
      return;
    }
    setBusy(true);
    setError(null);
    clearOutputs();
    try {
      const fileName = activeMode === "merge"
        ? "merged-document.pdf"
        : activeMode === "extract"
          ? "extracted-pages.pdf"
          : activeMode === "images-to-pdf"
            ? "images.pdf"
            : "edited-document.pdf";
      const applyEnhancements = activeMode === "rotate-crop"
        || activeMode === "rotate-pages"
        || activeMode === "page-numbers"
        || activeMode === "watermark"
        || activeMode === "sign"
        || activeMode === "metadata";
      const output = await createPdf(pagesToExport, fileName, applyEnhancements);
      outputsRef.current = [output];
      setOutputs([output]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the edited PDF.");
    } finally {
      setBusy(false);
    }
  };

  const exportAsImages = async (format: "JPEG" | "PNG") => {
    if (!pages.length || busy) return;
    setBusy(true);
    setError(null);
    clearOutputs();
    const created: PdfOutput[] = [];
    let pdf: { destroy: () => Promise<void>; numPages: number } | null = null;
    try {
      const applyEnhancements = activeMode === "rotate-crop" || activeMode === "page-numbers" || activeMode === "watermark";
      const editedPdf = await createPdf(pages, "render-source.pdf", applyEnhancements);
      let pdfBytes: Uint8Array;
      try {
        const response = await fetch(editedPdf.url);
        pdfBytes = new Uint8Array(await response.arrayBuffer());
      } finally {
        URL.revokeObjectURL(editedPdf.url);
      }
      const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      GlobalWorkerOptions.workerSrc = worker.default;
      const loadingTask = getDocument({ data: pdfBytes });
      pdf = await loadingTask.promise;
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await loadingTask.promise.then((document) => document.getPage(pageNumber));
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.min(1.7, 2400 / Math.max(baseViewport.width, baseViewport.height), Math.sqrt(5_000_000 / (baseViewport.width * baseViewport.height)));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Your browser could not create an image canvas.");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport }).promise;
        const mimeType = format === "JPEG" ? "image/jpeg" : "image/png";
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((result) => result ? resolve(result) : reject(new Error(`Could not render page ${pageNumber} as an image.`)), mimeType, format === "JPEG" ? 0.9 : undefined);
        });
        const url = URL.createObjectURL(blob);
        created.push({
          id: `${Date.now()}-${pageNumber}`,
          name: `page-${String(pageNumber).padStart(3, "0")}.${format === "JPEG" ? "jpg" : "png"}`,
          url,
          size: blob.size,
          pageCount: 1,
          format,
        });
        canvas.width = 0;
        canvas.height = 0;
      }
      outputsRef.current = created;
      setOutputs(created);
    } catch (cause) {
      created.forEach((output) => URL.revokeObjectURL(output.url));
      setError(cause instanceof Error ? cause.message : "Could not convert the PDF pages to JPEG images.");
    } finally {
      if (pdf) await pdf.destroy();
      setBusy(false);
    }
  };

  const extractPdfText = async () => {
    if (!sources.length || busy) return;
    setBusy(true);
    setError(null);
    clearOutputs();
    let pdf: PDFDocumentProxy | null = null;
    try {
      const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      GlobalWorkerOptions.workerSrc = worker.default;
      pdf = await getDocument({ data: new Uint8Array(sources[0].bytes) }).promise;
      const pageTexts: string[] = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        setOperationProgress(`Extracting text from page ${pageNumber} of ${pdf.numPages}…`);
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const text = content.items
          .flatMap((item) => "str" in item ? [item.str] : [])
          .join(" ")
          .replace(/[ \t]+/g, " ")
          .trim();
        pageTexts.push(`--- Page ${pageNumber} ---\n${text}`);
      }
      const text = pageTexts.join("\n\n");
      if (!text.replace(/--- Page \d+ ---/g, "").trim()) {
        throw new Error("No selectable text was found. Scanned pages need OCR, which this tool does not provide.");
      }
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const output: PdfOutput = {
        id: `${Date.now()}-text`,
        name: "extracted-text.txt",
        url: URL.createObjectURL(blob),
        size: blob.size,
        pageCount: pdf.numPages,
        format: "TEXT",
      };
      outputsRef.current = [output];
      setOutputs([output]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not extract text from the PDF.");
    } finally {
      if (pdf) await pdf.destroy();
      setOperationProgress("");
      setBusy(false);
    }
  };

  const compressPdf = async () => {
    if (sources.length !== 1 || busy) return;
    const source = sources[0];
    setBusy(true);
    setError(null);
    setOperationProgress("Preparing pages…");
    clearOutputs();
    let pdf: PDFDocumentProxy | null = null;
    try {
      const [{ getDocument, GlobalWorkerOptions }, worker] = await Promise.all([
        import("pdfjs-dist"),
        import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
      ]);
      GlobalWorkerOptions.workerSrc = worker.default;
      pdf = await getDocument({ data: new Uint8Array(source.bytes) }).promise;
      const preset = compressionPresets[compressionPreset];
      const outputDocument = await PDFDocument.create();

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        setOperationProgress(`Optimizing page ${pageNumber} of ${pdf.numPages}…`);
        const page = await pdf.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        const requestedScale = preset.dpi / 72;
        const pixelLimitScale = Math.sqrt(12_000_000 / (baseViewport.width * baseViewport.height));
        const viewport = page.getViewport({ scale: Math.min(requestedScale, pixelLimitScale) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        try {
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Your browser could not create an image canvas.");
          context.fillStyle = "#fff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: context, viewport }).promise;
          const jpegBytes = await new Promise<Uint8Array>((resolve, reject) => {
            canvas.toBlob(async (blob) => {
              if (!blob) {
                reject(new Error(`Could not optimize page ${pageNumber} as an image.`));
                return;
              }
              resolve(new Uint8Array(await blob.arrayBuffer()));
            }, "image/jpeg", preset.quality);
          });
          const image = await outputDocument.embedJpg(jpegBytes);
          const outputPage = outputDocument.addPage([baseViewport.width, baseViewport.height]);
          outputPage.drawImage(image, {
            x: 0,
            y: 0,
            width: baseViewport.width,
            height: baseViewport.height,
          });
        } finally {
          canvas.width = 0;
          canvas.height = 0;
        }
      }

      const bytes = await outputDocument.save();
      const output: PdfOutput = {
        id: `${Date.now()}-compressed`,
        name: "compressed.pdf",
        url: URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })),
        size: bytes.byteLength,
        pageCount: pdf.numPages,
        format: "PDF",
        sizeChange: Math.round((1 - bytes.byteLength / source.bytes.byteLength) * 100),
      };
      outputsRef.current = [output];
      setOutputs([output]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not compress the PDF.");
    } finally {
      if (pdf) await pdf.destroy();
      setOperationProgress("");
      setBusy(false);
    }
  };

  const splitPdf = async () => {
    if (!pages.length) return;
    setBusy(true);
    setError(null);
    clearOutputs();
    const created: PdfOutput[] = [];
    try {
      const ranges = parsePageRanges(splitRanges, pages.length);
      for (const [index, range] of ranges.entries()) {
        created.push(await createPdf(range.map((pageIndex) => pages[pageIndex]), `split-${index + 1}.pdf`));
      }
      outputsRef.current = created;
      setOutputs(created);
    } catch (cause) {
      created.forEach((output) => URL.revokeObjectURL(output.url));
      setError(cause instanceof Error ? cause.message : "Could not split the PDF.");
    } finally {
      setBusy(false);
    }
  };

  const clearAll = () => {
    clearOutputs();
    setSources([]);
    setPages([]);
    setSelectedPages(new Set());
    setSplitRanges("");
    setRotation(0);
    setCropPercent(0);
    setNumberPages(false);
    setWatermark("");
    setPageRotations(new Map());
    setSignatureData(null);
    const signatureCanvas = signatureCanvasRef.current;
    signatureCanvas?.getContext("2d")?.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
    setSignaturePageKey("");
    setMetadataTitle("");
    setMetadataAuthor("");
    setMetadataSubject("");
    setCompressionPreset("balanced");
    setOperationProgress("");
    setError(null);
  };

  const finishSignature = () => {
    setSignatureDrawing(false);
    const canvas = signatureCanvasRef.current;
    if (canvas) setSignatureData(canvas.toDataURL("image/png"));
  };

  const clearSignature = () => {
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureData(null);
  };

  const startMode = (mode: PdfMode) => {
    clearAll();
    setActiveMode(mode);
  };

  const selectedTool = activeMode ? pdfTools.find((tool) => tool.id === activeMode) : null;
  const sourceById = new Map(sources.map((source) => [source.id, source]));

  return (
    <main className="app-shell pdf-toolkit-shell">
      <header className="toolbar">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="icon" className="toolbar-icon editor-home-button" onClick={onBack} aria-label="Back to all tools" title="Back to all tools">
            <ArrowLeft />
          </Button>
          <div className="pdf-toolkit-brand-mark"><FileText aria-hidden="true" /></div>
          <div className="hidden min-w-0 sm:block">
            <div className="brand-title">PDF Toolkit</div>
            <div className="brand-subtitle">Merge, split, and organize PDF pages</div>
          </div>
        </div>
        <div className="pdf-toolkit-toolbar-actions">
          <div className="pdf-toolkit-privacy"><ShieldCheck aria-hidden="true" /> Processed in your browser</div>
          <ThemeToggle />
        </div>
      </header>

      {!activeMode ? (
        <section className="pdf-toolkit-dashboard">
          <div className="pdf-toolkit-dashboard-heading">
            <h1>PDF Toolkit</h1>
            <p>Choose a tool to work with your PDFs. Files are processed locally in your browser.</p>
          </div>
          <div className="pdf-toolkit-tool-grid">
            {pdfTools.map(({ id, title, description, Icon }) => (
              <button type="button" className={`pdf-toolkit-tool-tile pdf-toolkit-tile-${id}`} key={id} onClick={() => startMode(id)}>
                <span className="pdf-toolkit-tile-icon"><Icon aria-hidden="true" /></span>
                <strong>{title}</strong>
                <span>{description}</span>
              </button>
            ))}
          </div>
          <div className="pdf-toolkit-local-note"><ShieldCheck aria-hidden="true" /> PDF files are processed locally in your browser and are never uploaded.</div>
        </section>
      ) : (
      <section className="pdf-toolkit-workspace">
        <div className="pdf-toolkit-heading">
          <div>
            <h1>{selectedTool?.title}</h1>
            <p>{selectedTool?.description} Files stay on this device.</p>
          </div>
          <div className="pdf-toolkit-heading-actions">
            <Button variant="outline" size="sm" className="pane-action-button" onClick={() => { clearAll(); setActiveMode(null); }} disabled={busy}>
              <ArrowLeft aria-hidden="true" /> All PDF tools
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="pane-action-button"
              onClick={clearAll}
              disabled={busy || (!sources.length && !outputs.length && !splitRanges && rotation === 0 && cropPercent === 0 && !numberPages && !watermark && pageRotations.size === 0 && !signatureData && !metadataTitle && !metadataAuthor && !metadataSubject && compressionPreset === "balanced")}
            >
              <Trash2 aria-hidden="true" /> Clear
            </Button>
          </div>
        </div>

        <div
          className={`pdf-toolkit-dropzone ${dragging ? "pdf-toolkit-dropzone-active" : ""}`}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void addFiles(event.dataTransfer.files);
          }}
        >
          <FilePlus2 aria-hidden="true" />
          <div><strong>Drop {activeMode === "images-to-pdf" ? "images" : "PDF files"} here</strong><span>{activeMode === "merge" ? "PDF pages are added in file order; add more files to merge them." : activeMode === "images-to-pdf" ? "Images are fitted to PDF pages and added in the order selected." : activeMode === "pdf-to-jpg" ? "Each page is converted to a downloadable JPG image." : "Choose a PDF file to get started."}</span></div>
          <Button variant="outline" size="sm" className="pane-action-button" onClick={() => fileInputRef.current?.click()} disabled={busy}>
            {busy ? "Reading…" : selectedTool?.action}
          </Button>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept={activeMode === "images-to-pdf" ? "image/*" : "application/pdf,.pdf"}
            multiple={activeMode === "merge" || activeMode === "images-to-pdf"}
            onChange={(event) => void addFiles(event.currentTarget.files ?? [])}
          />
        </div>

        <div className="pdf-toolkit-layout">
          <section className="pdf-toolkit-card pdf-toolkit-pages-card">
            <div className="pdf-toolkit-card-heading">
              <span className="pane-kicker">{activeMode === "merge" ? "MERGE ORDER" : activeMode === "images-to-pdf" ? "IMAGE ORDER" : "PAGES"}</span>
              <span>{pages.length} {pages.length === 1 ? "page" : "pages"}</span>
              {activeMode === "extract" && pages.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="pdf-toolkit-select-all"
                  onClick={() => {
                    clearOutputs();
                    setSelectedPages(selectedPages.size === pages.length ? new Set() : new Set(pages.map(pageKey)));
                  }}
                >
                  {selectedPages.size === pages.length ? "Clear selection" : "Select all"}
                </Button>
              )}
            </div>
            {sources.length > 0 && (
              <div className="pdf-toolkit-sources">
                {sources.map((source) => (
                  <div className="pdf-toolkit-source" key={source.id}>
                    <span title={source.file.name}><FileText aria-hidden="true" />{source.file.name}<small>{source.pageCount} {source.pageCount === 1 ? "page" : "pages"}</small></span>
                    <Button variant="ghost" size="icon" className="pdf-toolkit-icon-button" onClick={() => removeSource(source.id)} disabled={busy} aria-label={`Remove ${source.file.name}`} title={`Remove ${source.file.name}`}>
                      <X aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            {pages.length ? (
              <ol className="pdf-toolkit-page-list">
                {pages.map((page, index) => {
                  const source = sourceById.get(page.sourceId);
                  return (
                    <li
                      key={pageKey(page)}
                      className={`pdf-toolkit-page ${activeMode === "extract" && selectedPages.has(pageKey(page)) ? "pdf-toolkit-page-selected" : ""} ${draggedPageIndex === index ? "pdf-toolkit-page-dragging" : ""}`}
                      draggable={(activeMode === "merge" || activeMode === "organize") && !busy}
                      onDragStart={(event) => {
                        if (activeMode !== "merge" && activeMode !== "organize") return;
                        setDraggedPageIndex(index);
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", String(index));
                      }}
                      onDragOver={(event) => {
                        if (draggedPageIndex !== null) {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                        }
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        const fromIndex = draggedPageIndex ?? Number(event.dataTransfer.getData("text/plain"));
                        if (Number.isInteger(fromIndex)) reorderPage(fromIndex, index);
                        setDraggedPageIndex(null);
                      }}
                      onDragEnd={() => setDraggedPageIndex(null)}
                    >
                      {activeMode === "extract" && (
                        <label className="pdf-toolkit-page-select" aria-label={`Select page ${page.pageIndex + 1} from ${source?.file.name ?? "PDF"}`}>
                          <input
                            type="checkbox"
                            checked={selectedPages.has(pageKey(page))}
                            onChange={(event) => {
                              clearOutputs();
                              setSelectedPages((current) => {
                                const next = new Set(current);
                                if (event.currentTarget.checked) next.add(pageKey(page));
                                else next.delete(pageKey(page));
                                return next;
                              });
                            }}
                          />
                        </label>
                      )}
                      <div className="pdf-toolkit-page-preview">
                        <canvas
                          ref={(canvas) => {
                            if (canvas) pageCanvasesRef.current.set(pageKey(page), canvas);
                            else pageCanvasesRef.current.delete(pageKey(page));
                          }}
                          aria-label={`Preview of page ${page.pageIndex + 1}`}
                        />
                        <span className="pdf-toolkit-page-preview-placeholder"><FileText aria-hidden="true" /></span>
                      </div>
                      <div className="pdf-toolkit-page-meta">
                        <span className="pdf-toolkit-page-number">{index + 1}</span>
                        <span className="pdf-toolkit-page-copy">
                          <strong>Page {page.pageIndex + 1}</strong>
                          <span title={source?.file.name}>{source?.file.name ?? "PDF"}</span>
                        </span>
                        {(activeMode === "merge" || activeMode === "organize" || activeMode === "rotate-pages") && (
                          <div className="pdf-toolkit-page-actions">
                            {(activeMode === "merge" || activeMode === "organize") && (
                              <>
                                <Button variant="ghost" size="icon" className="pdf-toolkit-icon-button" onClick={() => movePage(index, -1)} disabled={index === 0 || busy} aria-label={`Move page ${index + 1} up`} title="Move up">
                                  <ArrowUp aria-hidden="true" />
                                </Button>
                                <Button variant="ghost" size="icon" className="pdf-toolkit-icon-button" onClick={() => movePage(index, 1)} disabled={index === pages.length - 1 || busy} aria-label={`Move page ${index + 1} down`} title="Move down">
                                  <ArrowDown aria-hidden="true" />
                                </Button>
                              </>
                            )}
                            {activeMode === "organize" && (
                              <Button variant="ghost" size="icon" className="pdf-toolkit-icon-button pdf-toolkit-remove-button" onClick={() => removePage(index)} disabled={busy} aria-label={`Delete page ${index + 1}`} title="Delete page">
                                <Trash2 aria-hidden="true" />
                              </Button>
                            )}
                            {activeMode === "rotate-pages" && (
                              <div className="pdf-toolkit-page-actions">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="pdf-toolkit-icon-button"
                                  onClick={() => {
                                    clearOutputs();
                                    setPageRotations((current) => {
                                      const next = new Map(current);
                                      next.set(pageKey(page), ((next.get(pageKey(page)) ?? 0) + 270) % 360);
                                      return next;
                                    });
                                  }}
                                  disabled={busy}
                                  aria-label={`Rotate page ${page.pageIndex + 1} left`}
                                  title="Rotate left"
                                >
                                  <RotateCcw aria-hidden="true" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="pdf-toolkit-icon-button"
                                  onClick={() => {
                                    clearOutputs();
                                    setPageRotations((current) => {
                                      const next = new Map(current);
                                      next.set(pageKey(page), ((next.get(pageKey(page)) ?? 0) + 90) % 360);
                                      return next;
                                    });
                                  }}
                                  disabled={busy}
                                  aria-label={`Rotate page ${page.pageIndex + 1} right`}
                                  title="Rotate right"
                                >
                                  <RotateCw aria-hidden="true" />
                                </Button>
                                <span className="pdf-toolkit-page-rotation">{pageRotations.get(pageKey(page)) ?? 0}°</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="pdf-toolkit-empty">
                <FileText aria-hidden="true" />
                <strong>Your pages will appear here</strong>
                <span>Choose or drop one or more PDF files to get started.</span>
              </div>
            )}
          </section>
          {previewError && <div className="pdf-toolkit-error" role="status">{previewError}</div>}

          <aside className="pdf-toolkit-side">
            {activeMode === "split" && (
              <section className="pdf-toolkit-card pdf-toolkit-split-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">SPLIT BY RANGES</span></div>
                <div className="pdf-toolkit-split-body">
                  <p>Separate page ranges into individual PDF files. Use semicolons between ranges.</p>
                  <label htmlFor="pdf-split-ranges">Page ranges</label>
                  <input id="pdf-split-ranges" value={splitRanges} onChange={(event) => { clearOutputs(); setSplitRanges(event.currentTarget.value); }} placeholder="1-3; 4-6" disabled={!pages.length || busy} />
                  <span className="pdf-toolkit-hint">Example: 1-3; 5 creates two files.</span>
                  <Button className="pdf-toolkit-primary-action" onClick={() => void splitPdf()} disabled={!pages.length || busy}>
                    <Scissors aria-hidden="true" /> {busy ? "Splitting…" : "Split PDF"}
                  </Button>
                </div>
              </section>
            )}

            {activeMode === "extract" && (
              <section className="pdf-toolkit-card pdf-toolkit-actions-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">EXTRACT PAGES</span></div>
                <p>Select the pages you want, then save them together as a new PDF.</p>
                <div className="pdf-toolkit-extract-count">{selectedPages.size} of {pages.length} pages selected</div>
                <Button className="pdf-toolkit-primary-action" onClick={() => void exportEditedPdf()} disabled={!selectedPages.size || busy}>
                  <Download aria-hidden="true" /> {busy ? "Preparing PDF…" : "Extract selected pages"}
                </Button>
              </section>
            )}

            {activeMode === "compress" && (
              <section className="pdf-toolkit-card pdf-toolkit-compress-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">COMPRESSION LEVEL</span></div>
                <div className="pdf-toolkit-compress-body">
                  <label htmlFor="pdf-compression-preset">Image quality</label>
                  <select
                    id="pdf-compression-preset"
                    className="pdf-toolkit-compression-select"
                    value={compressionPreset}
                    onChange={(event) => {
                      clearOutputs();
                      const value = event.currentTarget.value;
                      if (value === "balanced" || value === "smaller" || value === "clearer") {
                        setCompressionPreset(value);
                      }
                    }}
                    disabled={!pages.length || busy}
                  >
                    {Object.entries(compressionPresets).map(([value, preset]) => (
                      <option key={value} value={value}>{preset.label} · {preset.dpi} DPI</option>
                    ))}
                  </select>
                  <p className="pdf-toolkit-compress-warning">
                    Pages are converted to images. Text will no longer be selectable or searchable, and quality may decrease. Already-optimized PDFs may not get smaller.
                  </p>
                  {operationProgress && <span className="pdf-toolkit-compress-progress" role="status">{operationProgress}</span>}
                </div>
                <Button className="pdf-toolkit-primary-action" onClick={() => void compressPdf()} disabled={sources.length !== 1 || busy}>
                  <FileArchive aria-hidden="true" /> {busy ? "Compressing…" : "Compress PDF"}
                </Button>
              </section>
            )}

            {activeMode === "rotate-pages" && (
              <section className="pdf-toolkit-card pdf-toolkit-actions-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">ROTATE PAGES</span></div>
                <p>Use the turn buttons on each page preview. Rotation will be applied when you export.</p>
                <Button className="pdf-toolkit-primary-action" onClick={() => void exportEditedPdf()} disabled={!pages.length || busy}>
                  <Download aria-hidden="true" /> {busy ? "Preparing PDF…" : "Export rotated PDF"}
                </Button>
              </section>
            )}

            {activeMode === "sign" && (
              <section className="pdf-toolkit-card pdf-toolkit-sign-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">DRAW SIGNATURE</span></div>
                <div className="pdf-toolkit-sign-body">
                  <p>Draw with your mouse, touch, or stylus. This adds a visual signature only; it is not a cryptographic signature.</p>
                  <canvas
                    ref={signatureCanvasRef}
                    className="pdf-toolkit-sign-canvas"
                    width={480}
                    height={150}
                    aria-label="Draw signature"
                    onPointerDown={(event) => {
                      const canvas = event.currentTarget;
                      const context = canvas.getContext("2d");
                      if (!context) return;
                      clearOutputs();
                      const bounds = canvas.getBoundingClientRect();
                      const x = (event.clientX - bounds.left) * canvas.width / bounds.width;
                      const y = (event.clientY - bounds.top) * canvas.height / bounds.height;
                      canvas.setPointerCapture(event.pointerId);
                      context.beginPath();
                      context.moveTo(x, y);
                      setSignatureDrawing(true);
                    }}
                    onPointerMove={(event) => {
                      if (!signatureDrawing) return;
                      const canvas = event.currentTarget;
                      const context = canvas.getContext("2d");
                      if (!context) return;
                      const bounds = canvas.getBoundingClientRect();
                      context.lineWidth = 3;
                      context.lineCap = "round";
                      context.lineJoin = "round";
                      context.strokeStyle = "#18231d";
                      context.lineTo((event.clientX - bounds.left) * canvas.width / bounds.width, (event.clientY - bounds.top) * canvas.height / bounds.height);
                      context.stroke();
                    }}
                    onPointerUp={finishSignature}
                    onPointerCancel={finishSignature}
                  />
                  <div className="pdf-toolkit-sign-fields">
                    <label htmlFor="pdf-sign-page">Place on page</label>
                    <select
                      id="pdf-sign-page"
                      className="pdf-toolkit-compression-select"
                      value={signaturePageKey}
                      onChange={(event) => {
                        clearOutputs();
                        setSignaturePageKey(event.currentTarget.value);
                      }}
                      disabled={!pages.length || busy}
                    >
                      {pages.map((page, index) => (
                        <option key={pageKey(page)} value={pageKey(page)}>Page {index + 1} · {sourceById.get(page.sourceId)?.file.name ?? "PDF"}</option>
                      ))}
                    </select>
                    <Button variant="outline" size="sm" className="pane-action-button" onClick={clearSignature} disabled={!signatureData || busy}>Clear signature</Button>
                  </div>
                  {operationProgress && <span className="pdf-toolkit-compress-progress" role="status">{operationProgress}</span>}
                </div>
                <Button className="pdf-toolkit-primary-action" onClick={() => void exportEditedPdf()} disabled={!pages.length || !signatureData || !signaturePageKey || busy}>
                  <Download aria-hidden="true" /> {busy ? "Preparing PDF…" : "Export signed PDF"}
                </Button>
              </section>
            )}

            {activeMode === "metadata" && (
              <section className="pdf-toolkit-card pdf-toolkit-metadata-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">DOCUMENT DETAILS</span></div>
                <div className="pdf-toolkit-metadata-body">
                  <label htmlFor="pdf-meta-title">Title</label>
                  <input id="pdf-meta-title" value={metadataTitle} onChange={(event) => { clearOutputs(); setMetadataTitle(event.currentTarget.value); }} maxLength={200} disabled={!pages.length || busy} />
                  <label htmlFor="pdf-meta-author">Author</label>
                  <input id="pdf-meta-author" value={metadataAuthor} onChange={(event) => { clearOutputs(); setMetadataAuthor(event.currentTarget.value); }} maxLength={200} disabled={!pages.length || busy} />
                  <label htmlFor="pdf-meta-subject">Subject</label>
                  <input id="pdf-meta-subject" value={metadataSubject} onChange={(event) => { clearOutputs(); setMetadataSubject(event.currentTarget.value); }} maxLength={300} disabled={!pages.length || busy} />
                  <span className="pdf-toolkit-hint">Blank fields will be saved as blank. The page content is preserved.</span>
                </div>
                <Button className="pdf-toolkit-primary-action" onClick={() => void exportEditedPdf()} disabled={!pages.length || busy}>
                  <Download aria-hidden="true" /> {busy ? "Preparing PDF…" : "Save metadata"}
                </Button>
              </section>
            )}

            {activeMode === "extract-text" && (
              <section className="pdf-toolkit-card pdf-toolkit-actions-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">EXTRACT TEXT</span></div>
                <p>Save selectable text as a plain text file. Scanned pages require OCR and won’t produce extracted text.</p>
                {operationProgress && <span className="pdf-toolkit-compress-progress pdf-toolkit-text-progress" role="status">{operationProgress}</span>}
                <Button className="pdf-toolkit-primary-action" onClick={() => void extractPdfText()} disabled={!sources.length || busy}>
                  <FileText aria-hidden="true" /> {busy ? "Extracting…" : "Extract text"}
                </Button>
              </section>
            )}

            {(activeMode === "rotate-crop" || activeMode === "page-numbers" || activeMode === "watermark") && (
              <section className="pdf-toolkit-card pdf-toolkit-enhance-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">{activeMode === "rotate-crop" ? "ROTATION & CROP" : activeMode === "page-numbers" ? "PAGE NUMBERS" : "WATERMARK"}</span></div>
                <div className="pdf-toolkit-enhance-body">
                  {activeMode === "rotate-crop" && (
                    <>
                      <span className="pdf-toolkit-field-label">Rotate every page</span>
                      <div className="pdf-toolkit-rotate-controls">
                        <Button variant="outline" size="sm" className="pane-action-button" onClick={() => { clearOutputs(); setRotation((value) => (value + 270) % 360); }} disabled={!pages.length || busy} aria-label="Rotate all pages left">
                          <RotateCcw aria-hidden="true" /> Left
                        </Button>
                        <Button variant="outline" size="sm" className="pane-action-button" onClick={() => { clearOutputs(); setRotation((value) => (value + 90) % 360); }} disabled={!pages.length || busy} aria-label="Rotate all pages right">
                          <RotateCw aria-hidden="true" /> Right
                        </Button>
                        <span>{rotation}°</span>
                        {rotation !== 0 && <Button variant="ghost" size="icon" className="pdf-toolkit-icon-button" onClick={() => { clearOutputs(); setRotation(0); }} aria-label="Reset rotation" title="Reset rotation"><X aria-hidden="true" /></Button>}
                      </div>
                      <label htmlFor="pdf-crop-margin">Crop margins</label>
                      <div className="pdf-toolkit-crop-controls">
                        <input id="pdf-crop-margin" type="range" min="0" max="40" step="1" value={cropPercent} onChange={(event) => { clearOutputs(); setCropPercent(Number(event.currentTarget.value)); }} disabled={!pages.length || busy} />
                        <span>{cropPercent}%</span>
                      </div>
                      <span className="pdf-toolkit-hint">Removes the same percentage from each edge.</span>
                    </>
                  )}
                  {activeMode === "page-numbers" && (
                    <>
                      <label className="pdf-toolkit-check">
                        <input type="checkbox" checked={numberPages} onChange={(event) => { clearOutputs(); setNumberPages(event.currentTarget.checked); }} disabled={!pages.length || busy} />
                        Add page numbers
                      </label>
                    </>
                  )}
                  {activeMode === "watermark" && (
                    <>
                      <label htmlFor="pdf-watermark">Watermark text</label>
                      <input id="pdf-watermark" value={watermark} onChange={(event) => { clearOutputs(); setWatermark(event.currentTarget.value); }} placeholder="Text across each page" maxLength={100} disabled={!pages.length || busy} />
                    </>
                  )}
                  {activeMode === "rotate-crop" && <span className="pdf-toolkit-hint">Changes apply when you export the PDF.</span>}
                </div>
                <Button
                  className="pdf-toolkit-primary-action"
                  onClick={() => void exportEditedPdf()}
                  disabled={!pages.length || busy || (activeMode === "page-numbers" && !numberPages) || (activeMode === "watermark" && !watermark.trim())}
                >
                  <Download aria-hidden="true" /> {busy ? "Preparing PDF…" : activeMode === "page-numbers" ? "Add page numbers" : activeMode === "watermark" ? "Apply watermark" : "Export PDF"}
                </Button>
              </section>
            )}

            {(activeMode === "pdf-to-jpg" || activeMode === "pdf-to-png") && (
              <section className="pdf-toolkit-card pdf-toolkit-actions-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">CONVERT PAGES</span></div>
                <p>Render each PDF page as a high-quality {activeMode === "pdf-to-jpg" ? "JPG" : "PNG"} image.</p>
                <Button className="pdf-toolkit-primary-action" onClick={() => void exportAsImages(activeMode === "pdf-to-jpg" ? "JPEG" : "PNG")} disabled={!pages.length || busy}>
                  <FileImage aria-hidden="true" /> {busy ? "Converting…" : `Convert to ${activeMode === "pdf-to-jpg" ? "JPG" : "PNG"}`}
                </Button>
              </section>
            )}

            {(activeMode === "merge" || activeMode === "organize" || activeMode === "images-to-pdf") && (
              <section className="pdf-toolkit-card pdf-toolkit-actions-card">
                <div className="pdf-toolkit-card-heading"><span className="pane-kicker">{activeMode === "merge" ? "MERGE FILES" : activeMode === "images-to-pdf" ? "CREATE PDF" : "SAVE CHANGES"}</span></div>
                <p>{activeMode === "merge" ? "Combine the selected PDFs into one file in the page order shown." : activeMode === "images-to-pdf" ? "Combine the selected images into a single PDF document." : "Export the reordered and selected pages as a new PDF."}</p>
                <Button className="pdf-toolkit-primary-action" onClick={() => void exportEditedPdf()} disabled={!pages.length || busy}>
                  <Download aria-hidden="true" /> {busy ? "Preparing PDF…" : activeMode === "merge" ? "Merge PDFs" : activeMode === "images-to-pdf" ? "Create PDF" : "Export organized PDF"}
                </Button>
              </section>
            )}

            {outputs.length > 0 && (
              <section className="pdf-toolkit-card pdf-toolkit-output-card" aria-live="polite">
                <div className="pdf-toolkit-card-heading">
                  <span className="pane-kicker">READY TO DOWNLOAD</span>
                  <span>{outputs.length} {outputs.length === 1 ? "file" : "files"}</span>
                </div>
                <div className="pdf-toolkit-output-list">
                  {outputs.map((output) => (
                    <a className="pdf-toolkit-output" key={output.id} href={output.url} download={output.name} target={output.format === "JPEG" || output.format === "PNG" ? "_blank" : undefined} rel="noreferrer">
                      <span>
                        {output.format === "PDF" || output.format === "TEXT" ? <FileText aria-hidden="true" /> : <FileImage aria-hidden="true" />}
                        <span>
                          <strong>{output.name}</strong>
                          <small>
                            {output.format === "PDF" ? `${output.pageCount} ${output.pageCount === 1 ? "page" : "pages"} · ` : output.format === "TEXT" ? "Text file · " : `${output.format} image · `}
                            {(output.size / 1024).toFixed(0)} KB
                            {output.sizeChange !== undefined && ` · ${output.sizeChange === 0 ? "same size" : `${Math.abs(output.sizeChange)}% ${output.sizeChange > 0 ? "smaller" : "larger"}`}`}
                          </small>
                        </span>
                      </span>
                      <Download aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>

        {error && <div className="pdf-toolkit-error" role="alert">{error}</div>}
        <div className="pdf-toolkit-local-note"><ShieldCheck aria-hidden="true" /> PDF files are processed locally and are never uploaded.</div>
      </section>
      )}
    </main>
  );
}
