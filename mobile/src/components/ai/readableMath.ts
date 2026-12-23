// Native Text cannot render a browser's KaTeX tree. Preserve unknown notation verbatim.
const symbols: Record<string, string> = {
  int: '∫', iint: '∬', sum: '∑', prod: '∏', pi: 'π', theta: 'θ', alpha: 'α', beta: 'β',
  sigma: 'σ', mu: 'μ', lambda: 'λ', Delta: 'Δ', infty: '∞', partial: '∂', times: '×',
  cdot: '·', div: '÷', le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', approx: '≈',
  pm: '±', to: '→', Rightarrow: '⇒', left: '', right: '', quad: ' ',
};

export function readableMath(text: string): string {
  return text.split(/(`[^`\n]*`)/g).map((segment, i) => i % 2 ? segment : segment.replace(
    /\\\[([\s\S]+?)\\\]|\\\((.+?)\\\)|\$\$([\s\S]+?)\$\$|\$([^\s$][^$\n]*?)\$/g,
    (_, display, inline, block, short) => {
      const formula: string = display ?? inline ?? block ?? short;
      const result = formula.trim()
        .replace(/\\(?:d?frac|tfrac)\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
        .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
        .replace(/\\([A-Za-z]+)/g, (raw, name) => Object.prototype.hasOwnProperty.call(symbols, name) ? symbols[name] : raw)
        .replace(/\\[,;: ]/g, ' ')
        .replace(/\^(?:\{2\}|2(?!\d))/g, '²')
        .replace(/\^(?:\{3\}|3(?!\d))/g, '³');
      return display || block ? '\n' + result + '\n' : result;
    },
  )).join('');
}
