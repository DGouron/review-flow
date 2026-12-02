export type RobertExplanation = {
  id: number;
  title: string;
  body: string;
  source: string;
};

declare module 'claude-code' {
  interface PluginState {
    'robert-pane': {
      explanations: RobertExplanation[];
      shownId: number | null;
      isDismissed: boolean;
    };
  }
}
