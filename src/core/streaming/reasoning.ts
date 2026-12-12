import type { ChatChunk } from '../providers/provider.ts';

export function hasImplicitThinking(model: string) {
  return /lfm[-_]?2[._-]?5[-_](?:24b?-a2b|2[._]6b|1[._]2b-thinking)(?=$|[-_/:.@])/i.test(model);
}

// LFM prefills <think> in its chat template. Raw OpenAI-compatible servers may
// omit that opener but return the closing tag in delta.content instead of
// splitting reasoning_content. Buffer that prefix until its channel is known.
export async function* splitLfmReasoning(chunks: AsyncIterable<ChatChunk>): AsyncGenerator<ChatChunk> {
  let pending = '';
  let classified = false;
  let explicit = false;
  for await (const chunk of chunks) {
    if (chunk.type !== 'content') {
      if (chunk.type === 'reasoning' || chunk.type === 'tool_call') {
        classified = true;
        if (pending) yield { type: explicit ? 'reasoning' : 'content', text: pending };
        pending = '';
      }
      yield chunk;
      continue;
    }
    if (classified) { yield chunk; continue; }
    pending += chunk.text;
    if (!explicit && pending.trimStart().startsWith('<think>')) {
      pending = pending.trimStart().slice('<think>'.length);
      explicit = true;
    }
    const end = pending.indexOf('</think>');
    if (end < 0) continue;
    if (end) yield { type: 'reasoning', text: pending.slice(0, end) };
    const answer = pending.slice(end + '</think>'.length);
    if (answer) yield { type: 'content', text: answer };
    pending = '';
    classified = true;
  }
  // Servers that already remove thinking may send only plain final content.
  if (pending) yield { type: explicit ? 'reasoning' : 'content', text: pending };
}
