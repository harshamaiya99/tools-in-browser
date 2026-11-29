import {
  ChevronDown,
  ArrowLeft,
  FileCode2,
  Play,
  Sparkles,
  Check,
  X,
} from "lucide-react";
import { templates } from "@/data/templates";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/ThemeProvider";

interface ToolbarProps {
  runFeedback: "success" | "error" | null;
  onRun: () => void;
  onBack: () => void;
  onSelectTemplate: (content: string) => void;
}

export function Toolbar({
  runFeedback,
  onRun,
  onBack,
  onSelectTemplate,
}: ToolbarProps) {
  return (
    <TooltipProvider delayDuration={350}>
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
          <div className="brand-mark"><span>TeX</span></div>
          <div className="hidden min-w-0 sm:block">
            <div className="brand-title">LaTeX Studio</div>
            <div className="brand-subtitle">A quiet place to write beautifully</div>
          </div>
        </div>

        <div className="toolbar-actions">
          <ThemeToggle />
          <div className="toolbar-group">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="toolbar-button">
                  <Sparkles /> <span className="hidden md:inline">Templates</span><ChevronDown className="ml-0.5 !size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>Start with a template</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {templates.map((template) => (
                  <DropdownMenuItem
                    key={template.id}
                    onSelect={() => onSelectTemplate(template.content)}
                    className="flex-col items-start gap-0.5 py-2"
                  >
                    <span className="font-medium">{template.name}</span>
                    <span className="text-xs text-muted-foreground">{template.description}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="toolbar-divider" />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="sm"
                onClick={onRun}
                className={`compile-button ${runFeedback ? `run-feedback-${runFeedback}` : ""}`}
                aria-live="polite"
              >
                {runFeedback === "success" ? <Check /> : runFeedback === "error" ? <X /> : <Play className="fill-current" />}
                <span className="hidden sm:inline">
                  {runFeedback === "success" ? "Done" : runFeedback === "error" ? "Error" : "Run"}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Run document (Ctrl / ⌘ + Enter)</TooltipContent>
          </Tooltip>

        </div>
      </header>
    </TooltipProvider>
  );
}

export function EditorStatus({ fileName }: { fileName: string }) {
  return (
    <div className="file-status" title={fileName}>
      <FileCode2 className="size-3.5" />
      <span className="truncate">{fileName}</span>
    </div>
  );
}
