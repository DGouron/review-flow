import type {
  GlowStrokeCanvas,
  GlowStrokeContext,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberAvatar.controller.js';
import type {
  ConversationThread,
  EmberSection,
  QuestionField,
  ThreadBubble,
} from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberChat.controller.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import type {
  TextChunkReader,
  TextStreamClient,
  TextStreamResponse,
} from '@/frontend/shared/stream/textStream.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';

class ScriptedChunks implements TextChunkReader {
  constructor(private readonly chunks: string[]) {}

  async read(): Promise<string | null> {
    return this.chunks.shift() ?? null;
  }
}

export type StreamedPost = { readonly path: string; readonly body: unknown };

/** Answers each post with the scripted chunks (`null`: no body); `fail()` makes it unreachable. */
export class FakeTextStreamClient implements TextStreamClient {
  readonly posts: StreamedPost[] = [];
  private chunks: string[] | null = [];
  private unreachable = false;

  answer(chunks: string[] | null): this {
    this.chunks = chunks;
    return this;
  }

  answerEvents(events: readonly unknown[]): this {
    return this.answer(events.map((event) => `data: ${JSON.stringify(event)}\n\n`));
  }

  fail(): this {
    this.unreachable = true;
    return this;
  }

  async post(path: string, body: unknown): Promise<TextStreamResponse> {
    this.posts.push({ path, body });
    if (this.unreachable) throw new TypeError('Failed to fetch');
    return {
      status: 200,
      chunks: this.chunks === null ? null : new ScriptedChunks([...this.chunks]),
    };
  }
}

export class FakeThreadBubble implements ThreadBubble {
  readonly body = { innerHTML: '' };
  readonly classes = new Set<string>();
  readonly classList = {
    add: (token: string): void => void this.classes.add(token),
    remove: (token: string): void => void this.classes.delete(token),
  };

  constructor(readonly markup: string) {}
}

/** `#ember-thread`: records every appended bubble. */
export class FakeConversationThread implements ConversationThread {
  readonly bubbles: FakeThreadBubble[] = [];

  append(bubble: SafeHtml): ThreadBubble {
    const appended = new FakeThreadBubble(bubble.toString());
    this.bubbles.push(appended);
    return appended;
  }

  last(): FakeThreadBubble | null {
    return this.bubbles.at(-1) ?? null;
  }
}

export class FakeQuestionField implements QuestionField {
  value = '';
  disabled = false;
  placeholder = '';
  focusCount = 0;

  focus(): void {
    this.focusCount += 1;
  }
}

export class FakeEmberSection extends FakeShellElement implements EmberSection {
  scrollTop = 0;
  scrollHeight = 640;
}

export type GlowStroke = {
  readonly lineWidth: number;
  readonly lineCap: CanvasLineCap;
  readonly strokeStyle: string | CanvasGradient | CanvasPattern;
  readonly shadowColor: string;
  readonly shadowBlur: number;
  readonly segments: number;
};

export class RecordingGlowContext implements GlowStrokeContext {
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  strokeStyle: string | CanvasGradient | CanvasPattern = '#000000';
  shadowColor = '';
  shadowBlur = 0;
  readonly strokes: GlowStroke[] = [];
  clearCount = 0;
  private segments = 0;

  clearRect(): void {
    this.clearCount += 1;
  }

  beginPath(): void {
    this.segments = 0;
  }

  moveTo(): void {
    this.segments += 1;
  }

  lineTo(): void {}

  stroke(): void {
    this.strokes.push({
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      strokeStyle: this.strokeStyle,
      shadowColor: this.shadowColor,
      shadowBlur: this.shadowBlur,
      segments: this.segments,
    });
  }
}

export class FakeGlowCanvas implements GlowStrokeCanvas {
  readonly width = 120;
  readonly height = 120;

  constructor(readonly context: RecordingGlowContext | null = new RecordingGlowContext()) {}

  getContext(): GlowStrokeContext | null {
    return this.context;
  }
}
