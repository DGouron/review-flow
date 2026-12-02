/** Lets every pending promise chain (fetch → use case → render) settle before asserting. */
export async function flushPendingWork(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}
