/** One intention of the page. Asynchronous use cases declare `Promise<...>` as their output. */
export interface UseCase<Input, Output> {
  execute(input: Input): Output;
}
