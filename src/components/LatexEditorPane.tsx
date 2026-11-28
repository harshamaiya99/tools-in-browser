import { useCallback, useMemo, useRef, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { StreamLanguage } from "@codemirror/language";
import { stex } from "@codemirror/legacy-modes/mode/stex";
import { AlertCircle, ArrowDownToLine, FolderOpen, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export interface EditorError {
  message: string;
  line?: number;
}

interface LatexEditorPaneProps {
  value: string;
  onChange: (value: string) => void;
  error: EditorError | null;
  onDismissError: () => void;
  onDownload: () => void;
  onOpenFile: () => void;
  onFileOpen: (content: string, fileName: string) => void;
  onFileError: (message: string) => void;
}

export function LatexEditorPane({
  value,
  onChange,
  error,
  onDismissError,
  onDownload,
  onOpenFile,
  onFileOpen,
  onFileError,
}: LatexEditorPaneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const extensions = useMemo(() => [StreamLanguage.define(stex)], []);

  const loadFile = useCallback(
    (file?: File) => {
      if (!file) return;
      if (!file.name.toLowerCase().endsWith(".tex")) {
        onFileError(`"${file.name}" is not a .tex file.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") onFileOpen(reader.result, file.name);
      };
      reader.onerror = () => {
        onFileError(`Unable to read "${file.name}".`);
      };
      reader.readAsText(file);
    },
    [onFileError, onFileOpen],
  );

  return (
    <TooltipProvider delayDuration={350}>
      <section
        className={`editor-pane ${isDragging ? "editor-pane-dragging" : ""}`}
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
          loadFile(event.dataTransfer.files[0]);
        }}
      >
      <input
        ref={inputRef}
        type="file"
        accept=".tex,text/plain"
        className="sr-only"
        onChange={(event) => {
          loadFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
        aria-label="Open a LaTeX file"
      />
      <div className="pane-heading">
        <div className="pane-heading-left">
          <span className="pane-kicker">SOURCE</span>
          <span className="pane-title">Editor</span>
        </div>
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" onClick={onOpenFile} className="pane-action-button" aria-label="Open .tex file">
                <FolderOpen /> <span>Open .tex</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Open .tex file</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="icon" onClick={onDownload} className="pane-action-button pane-action-icon" aria-label="Download .tex file">
                <ArrowDownToLine />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Download .tex</TooltipContent>
          </Tooltip>
          <span className="language-chip">LaTeX</span>
        </div>
      </div>

      <ScrollArea className="editor-scroll">
        <CodeMirror
          value={value}
          height="100%"
          minHeight="100%"
          extensions={extensions}
          onChange={onChange}
          basicSetup={{
            lineNumbers: true,
            foldGutter: true,
            highlightActiveLine: true,
            bracketMatching: true,
            autocompletion: true,
            indentOnInput: true,
          }}
          className="latex-codemirror"
          aria-label="LaTeX source editor"
        />
      </ScrollArea>

      {error && (
        <div className="editor-error-wrap">
          <Alert variant="destructive" className="editor-error">
            <AlertCircle className="size-4" />
            <div className="min-w-0 flex-1">
              <AlertTitle>Compilation error{error.line ? ` · line ${error.line}` : ""}</AlertTitle>
              <AlertDescription className="break-words">{error.message}</AlertDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="error-dismiss"
              onClick={onDismissError}
              aria-label="Dismiss compilation error"
            >
              <X />
            </Button>
          </Alert>
        </div>
      )}

      {isDragging && (
        <div className="drop-overlay">
          <div className="drop-card">
            <span className="drop-icon"><span>TeX</span></span>
            <strong>Drop your .tex file</strong>
            <span>Release to open it in the editor</span>
          </div>
        </div>
      )}
      </section>
    </TooltipProvider>
  );
}
