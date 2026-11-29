import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { markdown } from "@codemirror/lang-markdown";
import DOMPurify from "dompurify";
import { marked } from "marked";
import {
  ArrowDownToLine,
  ArrowLeft,
  FileText,
  FolderOpen,
  Sparkles,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { markdownTemplates } from "@/data/markdown-templates";
import { ThemeToggle } from "@/components/ThemeProvider";

const STORAGE_KEY = "tools-in-browser-markdown-source";
const DEFAULT_DOCUMENT = markdownTemplates[0].content;

function readSavedDocument(): { source: string; error: string | null } {
  try {
    return {
      source: localStorage.getItem(STORAGE_KEY) ?? DEFAULT_DOCUMENT,
      error: null,
    };
  } catch {
    return {
      source: DEFAULT_DOCUMENT,
      error: "Browser storage is unavailable; changes cannot be saved.",
    };
  }
}

export function MarkdownEditor({ onBack }: { onBack: () => void }) {
  const [savedDocument] = useState(readSavedDocument);
  const [source, setSource] = useState(savedDocument.source);
  const [fileName, setFileName] = useState("untitled.md");
  const [storageError, setStorageError] = useState(savedDocument.error);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const previewHtml = useMemo(() => {
    const html = marked.parse(source, { async: false });
    return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
  }, [source]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, source);
      setStorageError(null);
    } catch {
      setStorageError("Browser storage is unavailable; changes cannot be saved.");
    }
  }, [source]);

  const saveSource = (value: string) => {
    setSource(value);
    setFileError(null);
  };

  const openFile = (file?: File) => {
    if (!file) return;
    if (!/\.(md|markdown)$/i.test(file.name)) {
      setFileError(`"${file.name}" is not a Markdown file. Choose a .md or .markdown file.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setFileError(`Unable to read "${file.name}" as text.`);
        return;
      }
      saveSource(reader.result);
      setFileName(file.name);
    };
    reader.onerror = () => setFileError(`Unable to read "${file.name}".`);
    reader.readAsText(file);
  };

  const download = () => {
    const blob = new Blob([source], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName.toLowerCase().endsWith(".md") || fileName.toLowerCase().endsWith(".markdown")
      ? fileName
      : `${fileName}.md`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const loadTemplate = (content: string) => {
    saveSource(content);
    setFileName("untitled.md");
  };

  return (
    <TooltipProvider delayDuration={350}>
      <main className="app-shell markdown-app-shell">
        <header className="toolbar markdown-toolbar">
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
            <div className="markdown-brand-mark"><FileText aria-hidden="true" /></div>
            <div className="hidden min-w-0 sm:block">
              <div className="brand-title">Markdown Editor</div>
              <div className="brand-subtitle">Write clearly. Preview instantly.</div>
            </div>
          </div>

          <div className="toolbar-actions markdown-toolbar-actions">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="toolbar-button">
                  <Sparkles /> <span className="hidden md:inline">Templates</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>Start with a template</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {markdownTemplates.map((template) => (
                  <DropdownMenuItem
                    key={template.id}
                    onSelect={() => loadTemplate(template.content)}
                    className="flex-col items-start gap-0.5 py-2"
                  >
                    <span className="font-medium">{template.name}</span>
                    <span className="text-xs text-muted-foreground">{template.description}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="toolbar-divider" />
          </div>
        </header>

        <div className="workspace">
          <ResizablePanelGroup direction="horizontal" className="workspace-panels">
            <ResizablePanel defaultSize={50} minSize={25}>
              <section
                className={`editor-pane markdown-editor-pane ${isDragging ? "editor-pane-dragging" : ""}`}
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
                  openFile(event.dataTransfer.files[0]);
                }}
              >
                <div className="pane-heading">
                  <div className="pane-heading-left">
                    <span className="pane-kicker">SOURCE</span>
                    <span className="pane-title">Editor</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={inputRef}
                      type="file"
                      accept=".md,.markdown,text/markdown,text/plain"
                      className="sr-only"
                      aria-label="Open a Markdown file"
                      onChange={(event) => {
                        openFile(event.currentTarget.files?.[0]);
                        event.currentTarget.value = "";
                      }}
                    />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="pane-action-button"
                          onClick={() => inputRef.current?.click()}
                          aria-label="Open Markdown file"
                        >
                          <FolderOpen /> <span>Open .md</span>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Open .md or .markdown file</TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          className="pane-action-button pane-action-icon"
                          onClick={download}
                          aria-label="Download Markdown file"
                        >
                          <ArrowDownToLine />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Download .md</TooltipContent>
                    </Tooltip>
                    <span className="language-chip">Markdown</span>
                  </div>
                </div>
                <ScrollArea className="editor-scroll">
                  <CodeMirror
                    value={source}
                    height="100%"
                    minHeight="100%"
                    extensions={[markdown()]}
                    onChange={saveSource}
                    basicSetup={{
                      lineNumbers: true,
                      foldGutter: true,
                      highlightActiveLine: true,
                      bracketMatching: true,
                      indentOnInput: true,
                    }}
                    className="latex-codemirror markdown-codemirror"
                    aria-label="Markdown source editor"
                  />
                </ScrollArea>
                {fileError && (
                  <div className="markdown-file-error" role="alert">
                    <span>{fileError}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="error-dismiss"
                      onClick={() => setFileError(null)}
                      aria-label="Dismiss file error"
                    >
                      <X />
                    </Button>
                  </div>
                )}
                {isDragging && (
                  <div className="drop-overlay">
                    <div className="drop-card">
                      <span className="markdown-drop-icon">MD</span>
                      <strong>Drop your Markdown file</strong>
                      <span>Release to open it in the editor</span>
                    </div>
                  </div>
                )}
              </section>
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={50} minSize={25}>
              <section className="preview-pane markdown-preview-pane">
                <div className="pane-heading">
                  <div className="pane-heading-left">
                    <span className="pane-kicker">PREVIEW</span>
                    <span className="pane-title">Live preview</span>
                  </div>
                  <span className="markdown-live-indicator"><i /> Live</span>
                </div>
                <ScrollArea className="preview-scroll markdown-preview-scroll">
                  <article
                    className="markdown-document"
                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                  />
                </ScrollArea>
              </section>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>

        <footer className="statusbar">
          <div className="status-left">
            <span className={`status-indicator ${storageError ? "status-error" : ""}`} title={storageError ?? undefined}>
              {storageError ? <span className="status-dot" /> : <FileText className="size-3" />}
              {storageError ? "Not saved" : "Saved in this browser"}
            </span>
            <Separator orientation="vertical" className="status-separator" />
            <div className="file-status" title={fileName}>
              <FileText className="size-3.5" />
              <span className="truncate">{fileName}</span>
            </div>
            <span className="status-desktop">Local · Your work stays in this browser</span>
          </div>
          <div className="status-shortcuts">{source.length.toLocaleString()} characters</div>
        </footer>
      </main>
    </TooltipProvider>
  );
}
