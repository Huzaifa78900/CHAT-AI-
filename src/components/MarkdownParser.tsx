import React from 'react';

interface MarkdownParserProps {
  content: string;
}

export default function MarkdownParser({ content }: MarkdownParserProps) {
  // Simple yet powerful regex formatter for common assistant outputs:
  // - Handles code blocks: ```javascript [code] ```
  // - Handles inline code: `code`
  // - Handles bold strings: **text**
  // - Handles headers: ## Header
  // - Handles linebreaks and lists: - or * or 1.
  
  const parseContent = (text: string) => {
    const lines = text.split('\n');
    let inCodeBlock = false;
    let codeContent: string[] = [];
    let codeLanguage = '';

    return lines.map((line, index) => {
      // Check for code block boundary
      if (line.trim().startsWith('```')) {
        if (inCodeBlock) {
          inCodeBlock = false;
          const blockContent = codeContent.join('\n');
          codeContent = [];
          
          return (
            <div key={index} className="my-3 font-mono text-xs bg-black/40 border border-white/10 rounded-xl p-4 overflow-x-auto text-cyan-300 select-all">
              {codeLanguage && (
                <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 font-mono font-bold border-b border-white/5 pb-1">
                  {codeLanguage}
                </div>
              )}
              <pre>{blockContent}</pre>
            </div>
          );
        } else {
          inCodeBlock = true;
          codeLanguage = line.trim().replace('```', '') || 'code';
          return null;
        }
      }

      if (inCodeBlock) {
        codeContent.push(line);
        return null;
      }

      // Check for headers
      if (line.startsWith('### ')) {
        return (
          <h4 key={index} className="text-sm font-bold text-slate-200 mt-3 mb-1 tracking-tight">
            {formatInlineElements(line.substring(4))}
          </h4>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <h3 key={index} className="text-base font-extrabold text-white mt-4 mb-2 tracking-tight border-b border-white/5 pb-1">
            {formatInlineElements(line.substring(3))}
          </h3>
        );
      }

      // Check for bullet lists
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const rawText = line.trim().substring(2);
        return (
          <div key={index} className="flex items-start gap-2.5 my-1.5 pl-2 text-slate-300">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 flex-shrink-0" />
            <span className="text-sm leading-relaxed">{formatInlineElements(rawText)}</span>
          </div>
        );
      }

      // Check for numbered lists
      if (/^\s*\d+\.\s*/.test(line)) {
        const match = line.match(/^\s*(\d+)\.\s*(.*)/);
        if (match) {
          const num = match[1];
          const rawText = match[2];
          return (
            <div key={index} className="flex items-start gap-2.5 my-1.5 pl-2 text-slate-300">
              <span className="font-mono text-xs font-bold text-indigo-400 mt-0.5 flex-shrink-0 w-4">
                {num}.
              </span>
              <span className="text-sm leading-relaxed">{formatInlineElements(rawText)}</span>
            </div>
          );
        }
      }

      // Empty paragraphs
      if (!line.trim()) {
        return <div key={index} className="h-2" />;
      }

      // Standard paragraphs
      return (
        <p key={index} className="text-sm leading-relaxed text-slate-200 my-1">
          {formatInlineElements(line)}
        </p>
      );
    }).filter(el => el !== null);
  };

  // Process bold (**word**) and inline code (`code`) dynamically
  const formatInlineElements = (text: string): React.ReactNode[] => {
    // We parse parts of the line
    const parts: React.ReactNode[] = [];
    let currentText = text;
    let keyIdx = 0;

    // Scan for bold and inline code formats iteratively
    while (currentText.length > 0) {
      const boldIdx = currentText.indexOf('**');
      const codeIdx = currentText.indexOf('`');

      // If neither is present, push the rest of the text and exit
      if (boldIdx === -1 && codeIdx === -1) {
        parts.push(<span key={`text-${keyIdx++}`}>{currentText}</span>);
        break;
      }

      // If bold appears before code (or only bold remains)
      if (boldIdx !== -1 && (codeIdx === -1 || boldIdx < codeIdx)) {
        if (boldIdx > 0) {
          parts.push(<span key={`text-${keyIdx++}`}>{currentText.substring(0, boldIdx)}</span>);
        }
        const nextBoldIdx = currentText.indexOf('**', boldIdx + 2);
        if (nextBoldIdx !== -1) {
          const boldText = currentText.substring(boldIdx + 2, nextBoldIdx);
          parts.push(
            <strong key={`bold-${keyIdx++}`} className="font-bold text-white text-indigo-200">
              {boldText}
            </strong>
          );
          currentText = currentText.substring(nextBoldIdx + 2);
        } else {
          parts.push(<span key={`bold-incomplete-${keyIdx++}`}>**</span>);
          currentText = currentText.substring(boldIdx + 2);
        }
      } 
      // If code appears before bold (or only code remains)
      else if (codeIdx !== -1 && (boldIdx === -1 || codeIdx < boldIdx)) {
        if (codeIdx > 0) {
          parts.push(<span key={`text-${keyIdx++}`}>{currentText.substring(0, codeIdx)}</span>);
        }
        const nextCodeIdx = currentText.indexOf('`', codeIdx + 1);
        if (nextCodeIdx !== -1) {
          const codeText = currentText.substring(codeIdx + 1, nextCodeIdx);
          parts.push(
            <code key={`code-${keyIdx++}`} className="px-1.5 py-0.5 rounded bg-black/40 text-rose-400 font-mono text-xs border border-white/5 mx-0.5">
              {codeText}
            </code>
          );
          currentText = currentText.substring(nextCodeIdx + 1);
        } else {
          parts.push(<span key={`code-incomplete-${keyIdx++}`}>`</span>);
          currentText = currentText.substring(codeIdx + 1);
        }
      }
    }

    return parts;
  };

  return <div className="space-y-1">{parseContent(content)}</div>;
}
