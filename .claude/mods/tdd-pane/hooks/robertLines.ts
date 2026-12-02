import type { RobertEvent } from '../types';

export const ROBERT_LINES: Record<RobertEvent, readonly string[]> = {
  'phase-red': [
    'Red first. Show me what the code cannot do yet.',
    'One test, one contradiction. Nothing more on the bench.',
    'I want to see it fail, and for the right reason.',
    'Write the test you wish you had. Then watch it fail.',
  ],
  'phase-green': [
    'The simplest thing that passes. Not one line more.',
    'Hardcode it if the test allows. The next test will object.',
    'Make it work. Making it right comes next.',
    'Small step. If it takes a page of code, the step is too big.',
  ],
  'phase-refactor': [
    'Green before, green after. Otherwise it is not refactoring.',
    'Names first. A good name removes a comment.',
    'Leave the code cleaner than you found it.',
    'Duplication is the enemy. Twice is a hint, three times a rule.',
  ],
  idle: [
    'Nothing running. A fine time to write the test list.',
    'Quiet bench. I am rereading old commits.',
    'One eye open. Call me when a test goes red.',
  ],
  'run-red': [
    'Red. Read the message before you touch the code.',
    'It fails. The right reason, or a broken import? Look closely.',
    'The test is talking. Listen to the end.',
  ],
  'run-green': [
    'Green. Breathe, then see what you can take away.',
    'It passes. Read the diff before you celebrate.',
    'Clean green. Fifty years in, it still feels good.',
  ],
  'mismatch-red-passes': [
    'RED announced, run green. This test proves nothing yet.',
    'It already passes? Then it contradicts nothing. Find the real red.',
    'A red test that passes is a test that lies.',
  ],
  'mismatch-green-fails': [
    'You say green, the runner says red. I trust the runner.',
    'Not green yet. The smallest step that passes, nothing else.',
    'Red under an announced green. Step back once.',
  ],
  'long-phase': [
    'This is taking a while. The step may be too big.',
    'Going in circles? Look for the intermediate test.',
    'A long cycle. Stop and ask rather than detour.',
  ],
};
