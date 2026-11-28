import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  Binary,
  Check,
  ChevronDown,
  Code2,
  Copy,
  FileJson,
  Hash,
  Link2,
  LockKeyhole,
  RotateCcw,
  ShieldAlert,
  Type,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { transformText, type EncodingId, type EncodingOperation } from "@/lib/encoding";
import { ThemeToggle } from "@/components/ThemeProvider";

const formats: Array<{
  id: EncodingId;
  name: string;
  subtitle: string;
  icon: typeof Binary;
  encode: boolean;
}> = [
  { id: "hex", name: "Hex (Base16)", subtitle: "Hexadecimal text encoding", icon: Hash, encode: true },
  { id: "base32", name: "Base32", subtitle: "RFC 4648 Base32", icon: Binary, encode: true },
  { id: "base58", name: "Base58", subtitle: "Bitcoin alphabet", icon: Binary, encode: true },
  { id: "base64", name: "Base64", subtitle: "RFC 4648 Base64", icon: Binary, encode: true },
  { id: "cbor", name: "CBOR", subtitle: "CBOR text strings as hexadecimal", icon: FileJson, encode: true },
  { id: "html", name: "HTML", subtitle: "HTML entity escaping", icon: Code2, encode: true },
  { id: "url", name: "URL", subtitle: "URI component encoding", icon: Link2, encode: true },
  { id: "jwt", name: "JWT", subtitle: "Inspect token header and payload", icon: LockKeyhole, encode: false },
];

export function EncodingTool({ onBack }: { onBack: () => void }) {
  const [formatId, setFormatId] = useState<EncodingId>("hex");
  const [operation, setOperation] = useState<EncodingOperation>("encode");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const format = formats.find(({ id }) => id === formatId) ?? formats[0];

  const selectFormat = (id: EncodingId) => {
    setFormatId(id);
    if (id === "jwt") setOperation("decode");
    setError(null);
    setOutput("");
  };

  const transform = useCallback(() => {
    if (!input) {
      setOutput("");
      setError(null);
      return;
    }
    try {
      setOutput(transformText(formatId, operation, input));
      setError(null);
    } catch (caught) {
      setOutput("");
      setError(caught instanceof Error ? caught.message : "Unable to transform this text.");
    }
  }, [formatId, input, operation]);

  useEffect(() => {
    transform();
  }, [transform]);

  const copyOutput = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setError("Clipboard access was denied by the browser. Select and copy the result manually.");
    }
  };

  const clear = () => {
    setInput("");
    setOutput("");
    setError(null);
  };

  return (
    <TooltipProvider delayDuration={350}>
      <main className="app-shell encoding-shell">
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
            <div className="encoding-brand-mark"><Binary aria-hidden="true" /></div>
            <div className="hidden min-w-0 sm:block">
              <div className="brand-title">Text Encoder</div>
              <div className="brand-subtitle">Encode and decode locally in your browser</div>
            </div>
          </div>
          <div className="encoding-toolbar-actions">
            <div className="encoding-toolbar-note"><ShieldAlert aria-hidden="true" /> Nothing is sent to a server</div>
            <ThemeToggle />
          </div>
        </header>

        <div className="encoding-workspace">
          <aside className="encoding-sidebar" aria-label="Encoding formats">
            <div className="encoding-sidebar-heading">Encoding</div>
            <nav className="encoding-format-list">
              {formats.map((item) => {
                const Icon = item.icon;
                const active = item.id === formatId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`encoding-format-option ${active ? "encoding-format-active" : ""}`}
                    onClick={() => selectFormat(item.id)}
                    title={item.name}
                    aria-label={item.name}
                    aria-pressed={active}
                  >
                    <span className="encoding-format-icon"><Icon aria-hidden="true" /></span>
                    <span className="encoding-format-copy">
                      <strong>{item.name}</strong>
                      <small>{item.subtitle}</small>
                    </span>
                    {active && <ChevronDown className="encoding-format-chevron" aria-hidden="true" />}
                  </button>
                );
              })}
            </nav>
          </aside>

          <section className="encoding-main">
            <div className="encoding-heading">
              <div>
                <span className="pane-kicker">TEXT ENCODING</span>
                <h1>{format.name}</h1>
                <p>{format.subtitle}. Your text stays in this tab and is not saved.</p>
              </div>
              <div className="encoding-heading-actions">
                <span className="encoding-live-label"><i /> Live</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="pane-action-button encoding-convert-backup"
                  onClick={transform}
                  disabled={!input}
                  title="Run the conversion again"
                >
                  <ArrowRightLeft aria-hidden="true" /> Convert
                </Button>
                <Button variant="outline" size="sm" className="pane-action-button encoding-clear" onClick={clear}>
                  <RotateCcw aria-hidden="true" /> Clear
                </Button>
              </div>
            </div>

            {formatId === "jwt" && (
              <div className="encoding-security-note" role="note">
                <ShieldAlert aria-hidden="true" />
                <span>JWTs are decoded locally, not verified. Never trust claims until the signature is validated by a trusted server.</span>
              </div>
            )}

            <div className="encoding-operation-tabs" role="group" aria-label="Operation">
              {(["encode", "decode"] as const).map((action) => (
                <button
                  key={action}
                  type="button"
                  className={`encoding-operation-tab ${operation === action ? "encoding-operation-selected" : ""}`}
                  onClick={() => setOperation(action)}
                  disabled={action === "encode" && !format.encode}
                  aria-pressed={operation === action}
                >
                  {action === "encode" ? <ArrowRightLeft aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
                  {action === "encode" ? "Encode" : formatId === "jwt" ? "Decode JWT" : "Decode"}
                </button>
              ))}
            </div>

            <div className="encoding-panels">
              <label className="encoding-panel">
                <span className="encoding-panel-heading">
                  <span>{operation === "encode" ? "Plain text" : formatId === "jwt" ? "JWT token" : `${format.name} input`}</span>
                  <span>{input.length.toLocaleString()} chars</span>
                </span>
                <textarea
                  value={input}
                  onChange={(event) => {
                    setInput(event.currentTarget.value);
                    setError(null);
                  }}
                  placeholder={operation === "encode" ? "Type or paste text here…" : `Paste ${format.name} text here…`}
                  spellCheck={false}
                  aria-label={operation === "encode" ? "Plain text input" : `${format.name} input`}
                />
              </label>

              <div className="encoding-panel">
                <div className="encoding-panel-heading">
                  <span>{operation === "encode" ? `${format.name} output` : "Decoded text"}</span>
                  <span className="encoding-output-actions">
                    {output.length.toLocaleString()} chars
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="encoding-copy-button"
                          onClick={copyOutput}
                          disabled={!output}
                          aria-label="Copy result"
                        >
                          {copied ? <Check /> : <Copy />}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>{copied ? "Copied" : "Copy result"}</TooltipContent>
                    </Tooltip>
                  </span>
                </div>
                <textarea
                  value={output}
                  readOnly
                  placeholder="Your result will appear here…"
                  spellCheck={false}
                  aria-label={operation === "encode" ? `${format.name} output` : "Decoded text output"}
                />
              </div>
            </div>

            {error && <div className="encoding-error" role="alert">{error}</div>}
            <div className="encoding-privacy-note"><Type aria-hidden="true" /> Text-only tools · processed locally · no history stored</div>
          </section>
        </div>
      </main>
    </TooltipProvider>
  );
}
