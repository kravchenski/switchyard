import type { DecisionAnswer, DecisionQuestion, DecisionRequest } from './engine.ts';

export const PPLX_DECIDER = 'perplexity-ai/pplx-decider-v1.3';
const ENDPOINT = 'https://integrate.api.nvidia.com/v1/decisions';
const TIMEOUT_MS = 8_000;

interface DeciderDeps {
  key: () => string | undefined;
  fetch?: typeof fetch;
}

function stateText(state: Record<string, unknown>) {
  const values = Object.values(state);
  return values.length === 1 && typeof values[0] === 'string' ? values[0] : JSON.stringify(state);
}

function wireQuestion(question: DecisionQuestion) {
  return {
    type: question.type === 'boolean' ? 'noul' : question.type,
    instructions: question.instructions,
    ...(question.criteria ? { criteria: question.criteria } : {}),
  };
}

function answerFor(question: DecisionQuestion, raw: any): DecisionAnswer {
  if (question.type === 'choice') {
    if (typeof raw?.choice !== 'string') throw new Error('choice missing');
    return { type: 'choice', choice: raw.choice, confidence: Number(raw.confidence ?? 0), probabilities: raw.probabilities ?? {} };
  }
  const yes = Number(raw?.noul);
  if (!Number.isFinite(yes)) throw new Error('noul missing');
  return question.type === 'boolean'
    ? { type: 'boolean', boolean: yes >= 0.5, probability: yes }
    : { type: 'noul', noul: yes, confidence: Math.max(yes, 1 - yes) };
}

export async function askPplxDecider(request: Pick<DecisionRequest, 'state' | 'questions'>, deps: DeciderDeps): Promise<Record<string, DecisionAnswer>> {
  const key = deps.key();
  if (!key) throw new Error('Perplexity Decider needs an NVIDIA API key');
  const response = await (deps.fetch ?? fetch)(ENDPOINT, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      model: PPLX_DECIDER,
      state: stateText(request.state),
      questions: Object.fromEntries(Object.entries(request.questions).map(([name, question]) => [name, wireQuestion(question)])),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await response.json().catch(() => ({})) as { answers?: Record<string, unknown>; error?: { message?: string } };
  if (!response.ok) throw new Error(`Perplexity Decider answered ${response.status}: ${body.error?.message ?? 'no details'}`);
  return Object.fromEntries(Object.entries(request.questions).map(([name, question]) => {
    try {
      return [name, answerFor(question, body.answers?.[name])];
    } catch {
      throw new Error(`Perplexity Decider gave no answer for ${name}`);
    }
  }));
}
