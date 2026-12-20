const BLOCKED_PROTOCOLS = /^(javascript|data|vbscript):/i;

function addText(parent, value) { parent.append(document.createTextNode(value)); }
function inline(parent, source) {
  const pattern = /(\`[^\`]+\`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let cursor = 0, match;
  while ((match = pattern.exec(source))) {
    addText(parent, source.slice(cursor, match.index));
    const token = match[0];
    if (token.startsWith("`")) {
      const code = document.createElement("code"); code.textContent = token.slice(1, -1); parent.append(code);
    } else if (token.startsWith("**")) {
      const strong = document.createElement("strong"); inline(strong, token.slice(2, -2)); parent.append(strong);
    } else if (token.startsWith("*")) {
      const em = document.createElement("em"); inline(em, token.slice(1, -1)); parent.append(em);
    } else {
      const split = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (split && !BLOCKED_PROTOCOLS.test(split[2])) {
        const a = document.createElement("a"); a.textContent = split[1]; a.href = split[2];
        a.target = "_blank"; a.rel = "noopener noreferrer"; parent.append(a);
      } else addText(parent, token);
    }
    cursor = pattern.lastIndex;
  }
  addText(parent, source.slice(cursor));
}

function highlight(code, language) {
  const pre = document.createElement("pre"), block = document.createElement("code");
  if (language) block.dataset.language = language.toLowerCase();
  const source = code;
  const tokenPattern = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|var|function|return|if|else|for|while|class|new|async|await|import|from|export|default|try|catch|throw|def|print|True|False|None|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|CREATE|TABLE|AND|OR)\b|\b\d+(?:\.\d+)?\b)/gi;
  let pos = 0, match;
  while ((match = tokenPattern.exec(source))) {
    addText(block, source.slice(pos, match.index));
    const span = document.createElement("span");
    const value = match[0];
    span.className = /^(\/\/|\/\*|#)/.test(value) ? "syntax-comment" :
      /^(["'])/.test(value) ? "syntax-string" :
      /^\d/.test(value) ? "syntax-number" : "syntax-keyword";
    span.textContent = value; block.append(span); pos = tokenPattern.lastIndex;
  }
  addText(block, source.slice(pos)); pre.append(block); return pre;
}

export function renderMarkdown(container, markdown) {
  container.replaceChildren();
  const lines = String(markdown ?? "").replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = line.match(/^\s*```\s*([\w+-]*)\s*$/);
    if (fence) {
      const language = fence[1]; i++;
      const codeLines = [];
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) codeLines.push(lines[i++]);
      if (i < lines.length) i++;
      const wrap = document.createElement("div"); wrap.className = "code-block";
      const header = document.createElement("div"); header.className = "code-header";
      const label = document.createElement("span"); label.textContent = language || "code";
      const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "Copy code";
      const codeText = codeLines.join("\n");
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(codeText); copy.textContent = "Copied"; }
        catch (_) { copy.textContent = "Copy unavailable"; }
      });
      header.append(label, copy); wrap.append(header, highlight(codeText, language)); container.append(wrap); continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const el = document.createElement("h" + heading[1].length); inline(el, heading[2]); container.append(el); i++; continue;
    }
    if (/^\s*>/.test(line)) {
      const quote = document.createElement("blockquote");
      while (i < lines.length && /^\s*>/.test(lines[i])) { const p = document.createElement("p"); inline(p, lines[i++].replace(/^\s*>\s?/, "")); quote.append(p); }
      container.append(quote); continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const list = document.createElement("ul");
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) { const li = document.createElement("li"); inline(li, lines[i++].replace(/^\s*[-*+]\s+/, "")); list.append(li); }
      container.append(list); continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const list = document.createElement("ol");
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { const li = document.createElement("li"); inline(li, lines[i++].replace(/^\s*\d+\.\s+/, "")); list.append(li); }
      container.append(list); continue;
    }
    const paragraph = document.createElement("p");
    while (i < lines.length && lines[i].trim() && !/^\s*```/.test(lines[i]) && !/^#{1,6}\s/.test(lines[i]) && !/^\s*>/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i])) {
      if (paragraph.childNodes.length) paragraph.append(document.createElement("br"));
      inline(paragraph, lines[i++]);
    }
    container.append(paragraph);
  }
}
