import type { ChatSite } from '../../src/browser/browser-chat.ts';

export const ZAI_CHAT_SITE: ChatSite = {
  id: 'glm-chat',
  url: 'https://chat.z.ai/',
  inputSelector: 'textarea',
  responseUrl: /\/api\/v2\/chat\/completions/,
  verificationText: /security verification/i,
  signIn: { storageKey: 'token', claim: 'email', guestPattern: /guest/i },
  tokenCheck: '/api/v1/auths/',
  captcha: { checkbox: true },
  modelFields: model => ({ model }),
  images: true,
  defaultModels: [{ id: 'glm-5.3', name: 'GLM-5.3' }, { id: 'glm-5.2', name: 'GLM-5.2' }],
};

export const KIMI_CHAT_SITE: ChatSite = {
  id: 'kimi-chat',
  url: 'https://www.kimi.ai/',
  inputSelector: '[contenteditable="true"], textarea',
  responseUrl: /kimi\.gateway\.chat\.v1\.ChatService\/Chat(?:\?|$)/,
  verificationText: /security verification|verify you are human|captcha/i,
  signIn: { storageKey: 'refresh_token', expiring: true },
  tokenCheck: '/api/auth/token/refresh',
  captcha: { checkbox: true, slider: true },
  images: true,
  defaultModels: [{ id: 'k2d6-chat', name: 'Instant' }, { id: 'k3-agent', name: 'K3' }],
};
