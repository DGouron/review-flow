/** Turns domain data into a view model; owns every presentation decision, translations included. */
export interface Presenter<Input, ViewModel> {
  present(input: Input): ViewModel;
}
