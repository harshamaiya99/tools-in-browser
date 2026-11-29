import { useMemo, useState } from "react";
import { ArrowRight, Binary, FileCode2, FileStack, FileText, Grid2X2, ImageDown, Paintbrush, QrCode, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeProvider";
import { tools } from "@/data/tools";

interface ToolsHomeProps {
  onOpenTool: (toolId: string) => void;
}

export function ToolsHome({ onOpenTool }: ToolsHomeProps) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const categories = useMemo(() => ["All", ...new Set(tools.map((tool) => tool.category))], []);
  const filteredTools = useMemo(() => {
    const query = search.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchesCategory = activeCategory === "All" || tool.category === activeCategory;
      const matchesSearch = !query || [tool.name, tool.category, tool.description, ...tool.details]
        .some((value) => value.toLowerCase().includes(query));
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, search]);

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
          <span className="home-privacy-badge" aria-label="Browser processed, no uploads" title="Browser processed · no uploads">
            <ShieldCheck aria-hidden="true" /><span>Browser-processed · no uploads</span>
          </span>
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
        </div>
      </section>

      <section className="home-tools-section" id="tools">
        <div className="home-section-heading">
          <div>
            <div className="home-section-eyebrow">THE TOOLBOX</div>
            <h2>All tools</h2>
            <p>Choose a tool to start working.</p>
          </div>
        </div>

        <div className="home-tool-filters">
          <div className="home-category-filters" role="group" aria-label="Filter tools by category">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={`home-category-filter ${activeCategory === category ? "home-category-filter-active" : ""}`}
                onClick={() => setActiveCategory(category)}
                aria-pressed={activeCategory === category}
              >
                {category}
              </button>
            ))}
            <span className="home-tool-count">{String(filteredTools.length).padStart(2, "0")} AVAILABLE</span>
          </div>
          <label className="home-tool-search">
            <Search aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Search tools"
              aria-label="Search tools"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear search">
                <X aria-hidden="true" />
              </button>
            )}
          </label>
        </div>

        <div className="home-tool-grid">
          {filteredTools.map((tool) => (
            <article
              key={tool.id}
              className="home-tool-card"
              role="button"
              tabIndex={0}
              aria-label={`Open ${tool.name}`}
              onClick={() => onOpenTool(tool.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpenTool(tool.id);
                }
              }}
            >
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
                            : tool.id === "pdf-toolkit"
                              ? <FileStack aria-hidden="true" />
                              : <FileCode2 aria-hidden="true" />}
                </span>
                <h3>{tool.name}</h3>
                <span className="home-tool-category">{tool.category}</span>
              </div>
              <p>{tool.description}</p>
              <div className="home-tool-details">
                {tool.details.map((detail) => <span key={detail}>{detail}</span>)}
              </div>
            </article>
          ))}
          {filteredTools.length === 0 && (
            <div className="home-tools-empty">
              <strong>No tools found</strong>
              <span>Try a different search or category.</span>
              <button type="button" onClick={() => { setSearch(""); setActiveCategory("All"); }}>Show all tools</button>
            </div>
          )}
        </div>
      </section>

      <footer className="home-footer">
        <span>Tools in Browser</span>
        <span><ShieldCheck aria-hidden="true" /> Built to work right in your browser</span>
      </footer>
    </main>
  );
}
