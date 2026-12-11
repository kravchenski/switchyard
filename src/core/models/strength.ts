const STRONG = /gpt-oss[-:]?120b|nemotron-3-(?:super|ultra)|gemma-?4|llama-3\.3-70b|qwen3|deepseek|glm|kimi|minimax|mistral-(?:medium|large)|devstral|coder/i;
const WEAK = /nano|\bmini\b|small|lite|tiny|vision|calibration|guard|safety|\b(?:[1-9]|1[0-4])b\b|-(?:[1-9]|1[0-4])b\b/i;

export function modelStrength(model: string) {
  return isFlagshipModel(model) ? 0 : WEAK.test(model) ? 2 : STRONG.test(model) ? 0 : 1;
}

const FLAGSHIP = /kimi-k(?:[3-9]|\d{2})|glm-(?:[5-9]|\d{2})|minimax-m(?:[3-9]|\d{2})|deepseek-v(?:[4-9]|\d{2})|qwen(?:[4-9]|\d{2})-|qwen3\.\d+-(?:max|plus)|qwen3-coder-plus|nemotron-(?:[3-9]|\d{2})-ultra|mistral-large-(?:[4-9]|\d{2})|gemini-(?:[3-9]|\d{2})|gpt-(?:[5-9]|\d{2})|mimo-v(?:[2-9]|\d{2})[\d.]*-pro/i;
const SMALL_VARIANT = /-(?:mini|nano|lite)\b/i;

export function isFlagshipModel(model: string) {
  return FLAGSHIP.test(model) && !SMALL_VARIANT.test(model);
}
