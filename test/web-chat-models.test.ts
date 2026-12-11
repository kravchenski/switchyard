import { describe, expect, test } from 'bun:test';

import { loadWebChatModels, openDatabase, saveWebChatModels } from '../src/core/store/database.ts';

describe('web chat models', () => {
  test('keeps discovered models in the database', () => {
    const db = openDatabase(':memory:');
    saveWebChatModels(db, 'glm-chat', [{ id: 'glm-5.3', name: 'GLM-5.3' }]);
    saveWebChatModels(db, 'glm-chat', [{ id: 'glm-5.4', name: 'GLM-5.4' }]);
    expect(loadWebChatModels(db).get('glm-chat')).toEqual([{ id: 'glm-5.4', name: 'GLM-5.4' }]);
  });
});
