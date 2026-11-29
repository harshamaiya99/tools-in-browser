import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Check, Command, Keyboard } from "lucide-react";
import { LatexEditorPane, type EditorError } from "@/components/LatexEditorPane";
import { LatexPreviewPane } from "@/components/LatexPreviewPane";
import { EditorStatus, Toolbar } from "@/components/Toolbar";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Separator } from "@/components/ui/separator";
import { templates } from "@/data/templates";
import { ToolsHome } from "@/components/ToolsHome";
import { ThemeProvider } from "@/components/ThemeProvider";
import { tools } from "@/data/tools";

const MarkdownEditor = lazy(() =>
  import("@/components/MarkdownEditor").then((module)  => ({ default: module.MarkdownEditor })),
);
const EncodingTool = lazy(() =>
  import("@/components/EncodingTool").then((module) => ({ default: module.EncodingTool })),
);
const QrCodeTool = lazy(() =>
  import("@/components/QrCodeTool").then((module) => ({ default: module.QrCodeTool })),
);
const PaintTool = lazy(() =>
  import("@/components/PaintTool").then((module) => ({ default: module.PaintTool })),
);
const ImageCompressorTool = lazy(() =>
  import("@/components/ImageCompressorTool").then((module) => ({ default: module.ImageCompressorTool })),
);
const PdfToolkit = lazy(() =>
  import("@/components/PdfToolkit").then((module) => ({ default: module.PdfToolkit })),
);

const STORAGE_KEY = "latex-studio-source";

function getToolFromHash(): string | null {
  const match = window.location.hash.match(/^#tool\/([^/]+)$/);
  if (!match) return null;
  const toolId = match[1];
  return tools.some((tool) => tool.id === toolId) ? toolId : null;
}

function readSavedSource(): { source: string; error: string | null } {
  try {
    return {
      source: localStorage.getItem(STORAGE_KEY) ?? templates[0].content,
      error: null,
    };
  } catch {
    return {
      source: templates[0].content,
      error: "Browser storage is unavailable; changes cannot be saved.",
    };
  }
}

interface CompileWorkerMessage {
  type: "status" | "result" | "failure";
  id?: number;
  message?: string;
  status?: string;
  diagnostics?: Array<{
    severity: string;
    file: string | null;
    line: number | null;
    message: string;
  }>;
  missingFiles?: string[];
  unsupportedFiles?: string[];
  pdf?: ArrayBuffer;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToolRouter />
    </ThemeProvider>
  );
}

function ToolRouter() {
  const [activeTool, setActiveTool] = useState<string | null>(getToolFromHash);

  useEffect(() => {
    const syncToolFromUrl = () => setActiveTool(getToolFromHash());
    window.addEventListener("hashchange", syncToolFromUrl);
    return () => window.removeEventListener("hashchange", syncToolFromUrl);
  }, []);

  const openTool = (toolId: string) => {
    window.location.hash = `tool/${toolId}`;
  };

  const goHome = () => {
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );
    setActiveTool(null);
  };

  if (!activeTool) {
    return <ToolsHome onOpenTool={openTool} />;
  }

  if (activeTool === "markdown-editor") {
    return (
      <Suspense fallback={<main className="markdown-loading">Opening Markdown Editor…</main>}>
        <MarkdownEditor onBack={goHome} />
      </Suspense>
    );
  }

  if (activeTool === "encoding") {
    return (
      <Suspense fallback={<main className="markdown-loading">Opening Text Encoder…</main>}>
        <EncodingTool onBack={goHome} />
      </Suspense>
    );
  }

  if (activeTool === "qr-code-generator") {
    return (
      <Suspense fallback={<main className="markdown-loading">Opening QR Code Generator…</main>}>
        <QrCodeTool onBack={goHome} />
      </Suspense>
    );
  }

  if (activeTool === "paint") {
    return (
      <Suspense fallback={<main className="markdown-loading">Opening Paint Studio…</main>}>
        <PaintTool onBack={goHome} />
      </Suspense>
    );
  }

  if (activeTool === "image-compressor") {
    return (
      <Suspense fallback={<main className="markdown-loading">Opening Image Compressor…</main>}>
        <ImageCompressorTool onBack={goHome} />
      </Suspense>
    );
  }

  if (activeTool === "pdf-toolkit") {
    return (
      <Suspense fallback={<main className="markdown-loading">Opening PDF Toolkit…</main>}>
        <PdfToolkit onBack={goHome} />
      </Suspense>
    );
  }

  if (activeTool !== "latex-editor") {
    return <ToolsHome onOpenTool={openTool} />;
  }

  return <LatexEditor onBack={goHome} />;
}

function LatexEditor({ onBack }: { onBack: () => void }) {
  const [savedState] = useState(readSavedSource);
  const [source, setSource] = useState(savedState.source);
  const [storageError, setStorageError] = useState(savedState.error);
  const [previewUrl, setPreviewUrl] = useState("");
  const [compileError, setCompileError] = useState<EditorError | null>(null);
  const [compiledAt, setCompiledAt] = useState<Date | null>(null);
  const [fileName, setFileName] = useState("untitled.tex");
  const [runFeedback, setRunFeedback] = useState<"success" | "error" | null>(null);
  const [compilerMessage, setCompilerMessage] = useState("First run loads the browser compiler and TeX bundle (about 20 MB).");
  const debounceRef = useRef<number | undefined>(undefined);
  const feedbackTimeoutRef = useRef<number | undefined>(undefined);
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const latestRequestRef = useRef(0);
  const lastRunRequestRef = useRef(0);

  const compile = useCallback(() => {
    if (!workerRef.current) {
      setCompileError({ message: "The browser LaTeX engine is not available. Reload the page and try again." });
      return 0;
    }
    const requestId = ++requestIdRef.current;
    latestRequestRef.current = requestId;
    setCompilerMessage("Preparing browser LaTeX engine…");
    workerRef.current.postMessage({
      type: "compile",
      id: requestId,
      source,
      entry: fileName.toLowerCase().endsWith(".tex") ? fileName : `${fileName}.tex`,
    });
    return requestId;
  }, [fileName, source]);

  const run = useCallback(() => {
    const requestId = compile();
    if (!requestId) {
      setRunFeedback("error");
      return;
    }
    lastRunRequestRef.current = requestId;
    setRunFeedback(null);
    window.clearTimeout(feedbackTimeoutRef.current);
  }, [compile]);

  useEffect(() => {
    const worker = new Worker(new URL("./tex.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<CompileWorkerMessage>) => {
      const message = event.data;
      if (message.id !== latestRequestRef.current) return;

      if (message.type === "status") {
        setCompilerMessage(message.message ?? "Compiling…");
        return;
      }

      if (message.type === "failure") {
        const errorMessage = message.message ?? "The browser LaTeX engine failed to start.";
        setCompilerMessage(errorMessage);
        setCompileError({ message: errorMessage });
        if (message.id === lastRunRequestRef.current) {
          setRunFeedback("error");
          feedbackTimeoutRef.current = window.setTimeout(() => setRunFeedback(null), 1400);
        }
        return;
      }

      const diagnostics = message.diagnostics ?? [];
      const errors = diagnostics.filter((diagnostic) => diagnostic.severity === "error");
      const firstError = errors[0];
      if (message.status === "failed" && message.message) {
        setCompileError({ message: message.message });
      } else if (firstError) {
        const location = firstError.file
          ? `${firstError.file}${firstError.line ? `:${firstError.line}` : ""}: `
          : firstError.line
            ? `Line ${firstError.line}: `
            : "";
        const packageFile = /\.(?:sty|cls|def|fd|bst|bbx|cbx|lbx|tex)$/i;
        const unsupported = (message.unsupportedFiles ?? [])
          .filter((file) => packageFile.test(file))
          .slice(0, 5);
        setCompileError({
          message: `${location}${firstError.message}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ""}${unsupported.length ? ` These packages are not included in the browser compiler: ${unsupported.join(", ")}. A local TeX installation may have them available.` : ""}`,
          line: firstError.line ?? undefined,
        });
      } else {
        setCompileError(null);
      }

      if (message.pdf) {
        const url = URL.createObjectURL(new Blob([message.pdf], { type: "application/pdf" }));
        setPreviewUrl((previousUrl) => {
          if (previousUrl) URL.revokeObjectURL(previousUrl);
          return url;
        });
      }

      const succeeded = message.status !== "failed" && Boolean(message.pdf);
      const hasErrors = message.status === "failed" || errors.length > 0;
      setCompilerMessage(
        succeeded
          ? hasErrors
            ? "PDF generated with TeX errors; review the diagnostic."
            : "PDF generated in your browser."
          : message.message ?? "No PDF was produced. Review the compiler diagnostic.",
      );
      if (succeeded) setCompiledAt(new Date());

      if (message.id === lastRunRequestRef.current) {
        setRunFeedback(succeeded && !hasErrors ? "success" : "error");
        window.clearTimeout(feedbackTimeoutRef.current);
        feedbackTimeoutRef.current = window.setTimeout(() => setRunFeedback(null), 1400);
      }
    };

    worker.onerror = (event) => {
      const errorMessage = event.message || "The browser LaTeX worker failed.";
      setCompilerMessage(errorMessage);
      setCompileError({ message: errorMessage });
      setRunFeedback("error");
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
      window.clearTimeout(feedbackTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, source);
      setStorageError(null);
    } catch {
      setStorageError("Browser storage is unavailable; changes cannot be saved.");
    }
  }, [source]);

  useEffect(() => {
    window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(compile, 400);
    return () => window.clearTimeout(debounceRef.current);
  }, [compile]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        run();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [run]);

  useEffect(
    () => () => window.clearTimeout(feedbackTimeoutRef.current),
    [],
  );

  const download = () => {
    const blob = new Blob([source], { type: "application/x-tex;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName.toLowerCase().endsWith(".tex") ? fileName : `${fileName}.tex`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="app-shell">
      <Toolbar
        runFeedback={runFeedback}
        onRun={run}
        onBack={onBack}
        onSelectTemplate={(content) => {
          setSource(content);
          setFileName("untitled.tex");
          setCompileError(null);
        }}
      />

      <div className="workspace">
        <ResizablePanelGroup direction="horizontal" className="workspace-panels">
          <ResizablePanel defaultSize={50} minSize={25}>
            <LatexEditorPane
              value={source}
              onChange={setSource}
              error={compileError}
              onDismissError={() => setCompileError(null)}
              onDownload={download}
              onOpenFile={() => document.querySelector<HTMLInputElement>('input[type="file"]')?.click()}
              onFileError={(message) => setCompileError({ message })}
              onFileOpen={(content, name) => {
                setSource(content);
                setFileName(name);
                setCompileError(null);
              }}
            />
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize={50} minSize={25}>
            <LatexPreviewPane
              pdfUrl={previewUrl}
              compiledAt={compiledAt}
              compilerMessage={compilerMessage}
              fileName={fileName}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <footer className="statusbar">
        <div className="status-left">
          <span className={`status-indicator ${compileError || storageError ? "status-error" : ""}`} title={storageError ?? undefined}>
            {compileError || storageError ? <span className="status-dot" /> : <Check className="size-3" />}
            {compileError ? "Needs attention" : storageError ? "Not saved" : "All changes saved"}
          </span>
          <Separator orientation="vertical" className="status-separator" />
          <EditorStatus fileName={fileName} />
          <span className="status-desktop">Local · Your work stays in this browser</span>
        </div>
        <div className="status-shortcuts">
          <Keyboard className="size-3.5" />
          <span><kbd><Command className="size-2.5" /></kbd><kbd>↵</kbd> Run</span>
        </div>
      </footer>
    </main>
  );
}
