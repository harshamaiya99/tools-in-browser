import { useCallback } from "react";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface LatexPreviewPaneProps {
  pdfUrl: string;
  compiledAt: Date | null;
  compilerMessage: string;
  fileName: string;
}

export function LatexPreviewPane({ pdfUrl, compiledAt, compilerMessage, fileName }: LatexPreviewPaneProps) {
  const download = useCallback(() => {
    const anchor = document.createElement("a");
    anchor.href = pdfUrl;
    anchor.download = fileName.replace(/\.tex$/i, ".pdf");
    anchor.click();
  }, [fileName, pdfUrl]);

  return (
    <TooltipProvider delayDuration={350}>
    <section className="preview-pane">
      <div className="pane-heading">
        <div className="pane-heading-left">
          <span className="pane-kicker">OUTPUT</span>
          <span className="pane-title">Live preview</span>
        </div>
        <div className="preview-meta">
          {compiledAt && (
            <span className="compiled-time">
              Updated {compiledAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="pane-action-button"
                aria-label="Save PDF"
                onClick={download}
                disabled={!pdfUrl}
              >
                <Download /> <span>Save PDF</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Save PDF</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <ScrollArea className="preview-scroll">
        {pdfUrl ? (
          <iframe
            key={pdfUrl}
            title="Compiled LaTeX PDF"
            className="preview-frame"
            src={`${pdfUrl}#toolbar=0&navpanes=0`}
          />
        ) : (
          <div className="preview-empty">
            <div className="empty-paper">
              <div className="empty-paper-icon"><FileText /></div>
              <div className="paper-line paper-line-short" />
              <div className="paper-line" />
              <div className="paper-line" />
              <div className="paper-line paper-line-medium" />
              <div className="paper-gap" />
              <div className="paper-line" />
              <div className="paper-line paper-line-short" />
            </div>
            <p>Your document will appear here</p>
            <span>{compilerMessage}</span>
          </div>
        )}
      </ScrollArea>
    </section>
    </TooltipProvider>
  );
}
