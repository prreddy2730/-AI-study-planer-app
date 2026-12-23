// Normalise the two common TeX delimiter styles before Markdown consumes the backslashes.
// Keep examples in inline and fenced code verbatim, including unfinished streamed fences.
export function tutorMath(text: string) {
  return text.split(/(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]+`)/g)
    .map((part, i) => i % 2 ? part : part
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, formula: string) => '\n\n$$\n' + formula.trim() + '\n$$\n\n')
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, formula: string) => '$' + formula.trim().replace(/\s*\n\s*/g, ' ') + '$'))
    .join('');
}
