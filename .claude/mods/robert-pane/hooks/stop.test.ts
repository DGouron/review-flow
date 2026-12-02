import { describe, expect, test } from 'claude-code/testing';

import { stopOf, waitingOn } from './stop';

describe('stopOf', () => {
  test('reads the decision a STOP line is about', () => {
    expect(stopOf('Cycle 3 green.\n\n🛑 **STOP — the gateway port name**\n\n- A\n- B')).toBe(
      'the gateway port name',
    );
  });

  test('reads a bare STOP as a stop with no title', () => {
    expect(stopOf('🛑 STOP\n\nKeep the value object?')).toBe('');
  });

  test('reads no stop in an answer that only mentions one', () => {
    expect(stopOf('The STOP of cycle 2 is settled, moving on.')).toBeNull();
  });
});

describe('waitingOn', () => {
  test('names the decision Robert waits on', () => {
    expect(waitingOn('the gateway port name')).toBe(
      'Robert is waiting on your call: the gateway port name',
    );
  });
});
