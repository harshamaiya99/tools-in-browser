export interface LatexTemplate {
  id: string;
  name: string;
  description: string;
  content: string;
}

export const templates: LatexTemplate[] = [
  {
    id: "article",
    name: "Basic Article",
    description: "A clean article with sections and lists",
    content: String.raw`\documentclass{article}
\title{A Short Article}
\author{Alex Morgan}
\date{\today}

\begin{document}
\maketitle

\begin{abstract}
This sample shows the essential structure of a LaTeX article.
\end{abstract}

\section{Introduction}
LaTeX makes it easy to create beautifully typeset documents. Write your source
on the left and see the result update in the preview.

\section{A short list}
\begin{itemize}
  \item Use sections to organize ideas.
  \item Add emphasis with \textit{italics} or \textbf{bold text}.
  \item Compile your work whenever you are ready.
\end{itemize}

\end{document}`,
  },
  {
    id: "math",
    name: "Math & Equations",
    description: "Equations, fractions, and mathematical notation",
    content: String.raw`\documentclass{article}
\title{Notes on Mathematics}
\author{A. Researcher}
\date{\today}

\begin{document}
\maketitle

\section{A quadratic equation}
For a quadratic equation with coefficients $a$, $b$, and $c$, the roots are
given by the familiar formula
\[
  x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}.
\]

\section{An infinite series}
The geometric series converges when $|r| < 1$:
\[
  \sum_{n=0}^{\infty} ar^n = \frac{a}{1-r}.
\]

Inline math works too: the area of a circle is $A = \pi r^2$.
\end{document}`,
  },
  {
    id: "resume",
    name: "Academic Resume",
    description: "A concise academic CV starter",
    content: String.raw`\documentclass{article}
\title{Jordan Lee}
\author{Curriculum Vitae}
\date{}

\begin{document}
\maketitle
\begin{center}
Department of Mathematics \quad | \quad jordan.lee@example.edu
\end{center}

\section{Education}
\textbf{Ph.D. in Applied Mathematics} (2022--2026)\\
Northstar University

\textbf{B.S. in Mathematics} (2018--2022)\\
Lakeside College

\section{Research Interests}
Numerical analysis, scientific computing, and mathematical modeling.

\section{Selected Publications}
\begin{enumerate}
  \item Lee, J. "Stable methods for evolving systems." \textit{Journal of
  Applied Mathematics}, 2025.
  \item Lee, J. and Chen, R. "A study of numerical convergence." In
  \textit{Proceedings of the Computing Symposium}, 2024.
\end{enumerate}

\section{Experience}
\textbf{Research Assistant}, Northstar University (2023--2026)
\begin{itemize}
  \item Developed reproducible numerical experiments for a research team.
  \item Mentored undergraduate students in scientific programming.
\end{itemize}
\end{document}`,
  },
];
