import { ArrowRight, ArrowUpRight, Binary, FileCode2, FileText, Grid2X2, ImageDown, Paintbrush, QrCode, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeProvider";
import { tools } from "@/data/tools";

interface ToolsHomeProps {
  onOpenTool: (toolId: string) => void;
}

export function ToolsHome({ onOpenTool }: ToolsHomeProps) {
  return (
    <main className="tools-home">
      <header className="home-header">
        <a className="home-brand" href="#" aria-label="Tools in Browser home">
          <span className="home-brand-mark"><Grid2X2 aria-hidden="true" /></span>
          <span className="home-brand-copy">
            <span className="home-brand-name">Tools in Browser</span>
            <span className="home-brand-caption">A growing collection of useful tools</span>
          </span>
        </a>
        <div className="home-header-note">
          <span className="home-online-dot" />
          <span>Free to use</span>
          <ThemeToggle />
        </div>
      </header>

      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="home-eyebrow"><Sparkles aria-hidden="true" /> SIMPLE TOOLS. NO INSTALLS.</div>
          <h1>Useful tools,<br />right in your <span>browser.</span></h1>
          <p>Small, focused tools for everyday work. Open one and get straight to it—no setup, no account.</p>
          <a className="home-browse-link" href="#tools">
            Browse the tools <ArrowRight aria-hidden="true" />
          </a>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <div className="home-art-glow" />
          <div className="home-art-window">
            <div className="home-art-toolbar"><i /><i /><i /><span>your-work.tex</span></div>
            <div className="home-art-content">
              <div className="home-art-code">
                <span><b>01</b><em>\documentclass</em>{"{article}"}</span>
                <span><b>02</b><em>\begin</em>{"{document}"}</span>
                <span><b>03</b>{"  Hello, world!"}</span>
                <span><b>04</b><em>\end</em>{"{document}"}</span>
              </div>
              <div className="home-art-page">
                <strong>Hello, world!</strong>
                <span />
                <span />
                <span className="home-art-short-line" />
              </div>
            </div>
          </div>
          <div className="home-art-badge"><ShieldCheck aria-hidden="true" /> Your files stay yours</div>
        </div>
      </section>

      <section className="home-tools-section" id="tools">
        <div className="home-section-heading">
          <div>
            <div className="home-section-eyebrow">THE TOOLBOX</div>
            <h2>All tools</h2>
            <p>Choose a tool to start working.</p>
          </div>
          <span className="home-tool-count">{String(tools.length).padStart(2, "0")} AVAILABLE</span>
        </div>

        <div className="home-tool-grid">
          {tools.map((tool) => (
            <article key={tool.id} className="home-tool-card">
              <div className="home-tool-card-top">
                <span className="home-tool-icon">
                  {tool.id === "markdown-editor"
                    ? <FileText aria-hidden="true" />
                    : tool.id === "encoding"
                      ? <Binary aria-hidden="true" />
                      : tool.id === "qr-code-generator"
                        ? <QrCode aria-hidden="true" />
                        : tool.id === "paint"
                          ? <Paintbrush aria-hidden="true" />
                          : tool.id === "image-compressor"
                            ? <ImageDown aria-hidden="true" />
                      : <FileCode2 aria-hidden="true" />}
                </span>
                <span className="home-tool-category">{tool.category}</span>
                <ArrowUpRight className="home-tool-external" aria-hidden="true" />
              </div>
              <h3>{tool.name}</h3>
              <p>{tool.description}</p>
              <div className="home-tool-details">
                {tool.details.map((detail) => <span key={detail}>{detail}</span>)}
              </div>
              <Button className="home-tool-open" onClick={() => onOpenTool(tool.id)}>
                Open tool <ArrowRight aria-hidden="true" />
              </Button>
            </article>
          ))}

          <div className="home-coming-card">
            <span className="home-coming-sparkle"><Sparkles aria-hidden="true" /></span>
            <div>
              <h3>More tools are on the way</h3>
              <p>This collection will keep growing. Check back for what’s next.</p>
            </div>
            <span className="home-coming-label">COMING SOON</span>
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <span>Tools in Browser</span>
        <span><ShieldCheck aria-hidden="true" /> Built to work right in your browser</span>
      </footer>
    </main>
  );
}
