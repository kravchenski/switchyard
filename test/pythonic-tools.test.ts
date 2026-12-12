import { describe, expect, test } from 'bun:test';
import { isBrokenToolCall, parseToolCallJson } from '../src/core/tools/tool-calls.ts';

const tools = ['bash', 'read', 'edit'].map(name => ({ type: 'function', function: { name } }));
const parse = (text: string) => parseToolCallJson(text, tools)?.map(call => ({ name: call.function.name, args: JSON.parse(call.function.arguments) }));

describe('LFM Pythonic and bracketed calls', () => {
  test('recovers the exact adjacent bash/read format reported by the user', () => {
    const text = "[bash(command='cd /home/kravchenski/test/handlers && head -c 2000 echo.py | od -c | tail -20')]  [read path='/home/kravchenski/test/handlers/start.py']]";
    expect(parse(text)).toEqual([
      { name: 'bash', args: { command: 'cd /home/kravchenski/test/handlers && head -c 2000 echo.py | od -c | tail -20' } },
      { name: 'read', args: { path: '/home/kravchenski/test/handlers/start.py' } },
    ]);
  });

  test('reads special-token wrapped LFM batches, escapes and nested data', () => {
    const text = `<|tool_call_start|>[bash(command='python -c "print(1)\\nprint(2)"'), edit(path="a.py", edits=[{'oldText': 'x', 'newText': 'y'}])]<|tool_call_end|>Checking the files.`;
    expect(parse(text)).toEqual([
      { name: 'bash', args: { command: 'python -c "print(1)\nprint(2)"' } },
      { name: 'edit', args: { path: 'a.py', edits: [{ oldText: 'x', newText: 'y' }] } },
    ]);
  });

  test.each([
    '[bash(command=__import__("os").system("anything"))]',
    '[bash(command="ls"), unknown(path="a")]',
    '[read(path="a"), read(path=)]',
    '[read(path="a", path="b")]',
    'Example: [bash(command="ls")]',
    '```python\n[bash(command="ls")]\n```',
    '```text\n<|tool_call_start|>[read(path="a")]<|tool_call_end|>\n```',
    '[bash(command="echo hello")]',
  ])('rejects incomplete, unknown or documented calls: %s', text => {
    expect(parseToolCallJson(text, tools)).toBeNull();
  });

  test('marks unparsed bracketed and tagged calls for repair', () => {
    expect(isBrokenToolCall('[read(path=)]', tools)).toBeTrue();
    expect(isBrokenToolCall('<|tool_call_start|>[read(path="a")', tools)).toBeTrue();
  });

  test('preserves the namespace when converting Pythonic tools', () => {
    const definitions = [{ type: 'namespace', name: 'functions', tools: [{ name: 'read' }] }];
    expect(parseToolCallJson('[functions.read(path="main.py")]', definitions)?.[0].function).toEqual({ name: 'read', namespace: 'functions', arguments: '{"path":"main.py"}' });
  });

  test('accepts repeated tagged lists and Python literal containers', () => {
    const text = '<|tool_call_start|>[edit(path="a", edits=[{"newText":"b", "flags": [True, None, 1]}])]<|tool_call_end|><|tool_call_start|>[read(path="a")]<|tool_call_end|>';
    expect(parse(text)).toEqual([
      { name: 'edit', args: { path: 'a', edits: [{ newText: 'b', flags: [true, null, 1] }] } },
      { name: 'read', args: { path: 'a' } },
    ]);
  });
});
