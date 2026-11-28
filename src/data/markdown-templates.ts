export interface MarkdownTemplate {
  id: string;
  name: string;
  description: string;
  content: string;
}

export const markdownTemplates: MarkdownTemplate[] = [
  {
    id: "starter",
    name: "Getting started",
    description: "A quick guide to common Markdown formatting",
    content: `# Getting started with Markdown

Write in **Markdown** and see the formatted result as you type.

## What you can do

- Create lists and **emphasize** important text
- Add [links](https://example.com) and inline \`code\`
- Write fenced code blocks:

\`\`\`js
const greeting = "Hello, Markdown!";
console.log(greeting);
\`\`\`

> Keep your writing simple, clear, and portable.

---

Happy writing!
`,
  },
  {
    id: "notes",
    name: "Meeting notes",
    description: "Capture decisions and follow-up actions",
    content: `# Meeting notes

**Date:** YYYY-MM-DD  
**Attendees:** Name, Name

## Agenda

1. Topic one
2. Topic two

## Discussion

- Add notes here

## Decisions

- Decision and the reason behind it

## Action items

- [ ] Follow-up task — Owner — Due date
`,
  },
  {
    id: "readme",
    name: "Project README",
    description: "Document a project for its users",
    content: `# Project name

A short description of what this project does and who it is for.

## Getting started

\`\`\`bash
# Add installation or usage commands here
\`\`\`

## Features

- Feature one
- Feature two

## Usage

Explain the most common workflow with a short example.

## License

Add the project license here.
`,
  },
];
