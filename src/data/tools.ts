export interface BrowserTool {
  id: string;
  name: string;
  category: string;
  description: string;
  details: string[];
}

export const tools: BrowserTool[] = [
  {
    id: "latex-editor",
    name: "LaTeX Editor",
    category: "Writing",
    description: "Write LaTeX, compile it in your browser, and preview the finished PDF beside your code.",
    details: ["Live PDF preview", "Private by design"],
  },
];
