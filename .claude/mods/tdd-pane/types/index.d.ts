export type TddPhase = 'RED' | 'SUPER GREEN' | 'REFINING' | 'DISCOVERY' | 'IDLE';

export type TestListState = 'done' | 'armed' | 'candidate' | 'struck';

export type TestListEntry = { name: string; state: TestListState };

export type RunVerdict = 'red' | 'green' | 'unknown';

export type TestRun = {
  verdict: RunVerdict;
  passed: number;
  failed: number;
  failedFiles: number;
  command: string;
  at: number;
};

export type MismatchKind = 'red-passes' | 'green-fails';

export type Mismatch = { kind: MismatchKind; phase: TddPhase };

export type TddCycle = {
  phase: TddPhase | null;
  cycle: number | null;
  test: string | null;
  tpp: string | null;
  contradiction: string | null;
  testList: TestListEntry[];
  phaseStartedAt: number | null;
  lastRun: TestRun | null;
  mismatch: Mismatch | null;
};

export type RobertMood =
  | 'focused'
  | 'relieved'
  | 'thoughtful'
  | 'proud'
  | 'frowning'
  | 'dozing'
  | 'reading';

export type RobertEvent =
  | 'phase-red'
  | 'phase-super-green'
  | 'phase-refining'
  | 'cycle-completed'
  | 'idle'
  | 'run-red'
  | 'run-green'
  | 'mismatch-red-passes'
  | 'mismatch-green-fails'
  | 'long-phase';

export type RobertSpeech = {
  event: RobertEvent | null;
  line: string | null;
  eventCount: number;
  longPhaseSaidAt: number | null;
};

export type PaneTick = { frame: number };

declare module 'claude-code' {
  interface PluginState {
    'tdd-pane': {
      cycle: TddCycle;
      robert: RobertSpeech;
      tick: PaneTick;
      runsInFlight: number;
      isDismissed: boolean;
    };
  }
}
