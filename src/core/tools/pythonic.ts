// LFM's Pythonic call syntax is data, never executable Python/JavaScript.
// Also accepts the bracketed keyword syntax emitted by some chat adapters.
type PythonicCall = { name: string; arguments: Record<string, unknown> };

export function recoverPythonicToolCalls(text: string): PythonicCall[] | null {
  const tagged = [...text.matchAll(/<\|tool_call_start\|>([\s\S]*?)<\|tool_call_end\|>/g)];
  if (tagged.length) {
    if (/```|\b(?:example|documentation)\b/i.test(text.slice(0, tagged[0]!.index))) return null;
    const batches = tagged.map(match => recoverPythonicToolCalls(match[1]!));
    return batches.every(Boolean) ? batches.flatMap(batch => batch!) : null;
  }
  const source = text.trim();
  // Do not turn quoted documentation or fenced examples into actions.
  if (!source.startsWith('[')) return null;
  let index = 1;
  const calls: Array<{ name: string; arguments: Record<string, unknown> }> = [];
  const skip = () => { while (/\s/.test(source[index] ?? '') && index < source.length) index++; };
  const take = (pattern: RegExp) => {
    const match = pattern.exec(source.slice(index));
    if (match) index += match[0].length;
    return match?.[0];
  };
  const value = (depth = 0): { value: unknown } | null => {
    if (depth > 16) return null;
    const quote = source[index];
    if (quote === '"' || quote === "'") {
      index++;
      let result = '';
      while (index < source.length) {
        const char = source[index++]!;
        if (char === quote) return { value: result };
        if (char !== '\\') { result += char; continue; }
        const escaped = source[index++];
        if (escaped === undefined) return null;
        if (escaped === 'u' || escaped === 'x') {
          const digits = source.slice(index, index + (escaped === 'u' ? 4 : 2));
          if (!/^[0-9a-f]+$/i.test(digits) || digits.length !== (escaped === 'u' ? 4 : 2)) return null;
          result += String.fromCharCode(parseInt(digits, 16));
          index += digits.length;
          continue;
        }
        const escapes: Record<string, string> = { n: '\n', r: '\r', t: '\t', '\\': '\\', "'": "'", '"': '"' };
        result += escapes[escaped] ?? `\\${escaped}`;
      }
      return null;
    }
    if (quote === '[' || quote === '{') {
      index++;
      const array = quote === '[';
      const result: any = array ? [] : {};
      const close = array ? ']' : '}';
      while (true) {
        skip();
        if (source[index] === close) { index++; return { value: result }; }
        const first = value(depth + 1);
        if (!first) return null;
        if (array) result.push(first.value);
        else {
          if (typeof first.value !== 'string' || Object.hasOwn(result, first.value)) return null;
          skip();
          if (source[index++] !== ':') return null;
          skip();
          const item = value(depth + 1);
          if (!item) return null;
          Object.defineProperty(result, first.value, { value: item.value, enumerable: true });
        }
        skip();
        if (source[index] === close) { index++; return { value: result }; }
        if (source[index++] !== ',') return null;
      }
    }
    const literal = take(/^(?:True|False|None|true|false|null|-?\d+(?:\.\d+)?)(?=\s*[,\])}])/);
    return literal ? { value: JSON.parse(({ True: 'true', False: 'false', None: 'null' } as Record<string, string>)[literal] ?? literal) } : null;
  };
  while (index < source.length) {
    skip();
    const name = take(/^[A-Za-z_][\w.-]*/);
    if (!name) return null;
    skip();
    const parenthesized = source[index] === '(';
    if (parenthesized) index++;
    const args: Record<string, unknown> = {};
    while (true) {
      skip();
      if (source[index] === (parenthesized ? ')' : ']')) break;
      const key = take(/^[A-Za-z_]\w*/);
      if (!key || Object.hasOwn(args, key)) return null;
      skip();
      if (source[index++] !== '=') return null;
      skip();
      const parsed = value();
      if (!parsed) return null;
      Object.defineProperty(args, key, { value: parsed.value, enumerable: true });
      skip();
      if (source[index] !== ',') break;
      index++;
    }
    if (parenthesized && source[index++] !== ')') return null;
    calls.push({ name, arguments: args });
    skip();
    if (source[index] === ',') { index++; continue; }
    if (source[index++] !== ']') return null;
    // Tolerate duplicated closing brackets and adjacent separately wrapped calls.
    while (source[index] === ']') index++;
    skip();
    if (index === source.length) return calls;
    if (source[index++] !== '[') return null;
  }
  return null;
}
