export interface SetupCompletionGateway {
  /** Lets the other open tabs know the setup is complete. */
  announceCompletion(completedAt: number): void;
  onCompletedInAnotherTab(listener: () => void): () => void;
}
