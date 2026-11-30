export interface ReviewRequestCloseInput {
  projectPath: string;
  mrNumber: number;
}

export interface ReviewRequestCloseGateway {
  close(input: ReviewRequestCloseInput): Promise<void>;
}
