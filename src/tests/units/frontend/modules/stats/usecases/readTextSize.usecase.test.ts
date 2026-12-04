import { ReadTextSizeUseCase } from '@/frontend/modules/stats/usecases/readTextSize.usecase.js';
import { StubReaderPreferencesGateway } from '@/tests/stubs/frontend/stats.stub.js';

describe('ReadTextSizeUseCase', () => {
  it('reads the text size the reader chose on the dashboard', () => {
    const preferences = new StubReaderPreferencesGateway();
    preferences.textSize = 'large';

    expect(new ReadTextSizeUseCase(preferences).execute()).toBe('large');
  });
});
