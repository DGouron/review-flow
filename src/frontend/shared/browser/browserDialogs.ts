/** Blocking browser dialogs the legacy dashboard used (`alert`, `confirm`). */
export interface BrowserDialogs {
  alert(message: string): void;
  confirm(message: string): boolean;
}

export type DialogWindow = {
  alert(message: string): void;
  confirm(message: string): boolean;
};

export class WindowDialogs implements BrowserDialogs {
  constructor(private readonly page: DialogWindow) {}

  alert(message: string): void {
    this.page.alert(message);
  }

  confirm(message: string): boolean {
    return this.page.confirm(message);
  }
}
