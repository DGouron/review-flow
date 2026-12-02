import type { CanvasCommand, CanvasScene } from '@/frontend/shared/charts/canvasScene.js';

type CommandOf<Kind extends CanvasCommand['kind']> = Extract<CanvasCommand, { kind: Kind }>;

export function commandsOf<Kind extends CanvasCommand['kind']>(
  scene: CanvasScene,
  kind: Kind,
): CommandOf<Kind>[] {
  return scene.commands.filter((command): command is CommandOf<Kind> => command.kind === kind);
}

export function textsOf(scene: CanvasScene): string[] {
  return commandsOf(scene, 'fillText').map((command) => command.text);
}

export function pointsOf(scene: CanvasScene): Array<{ x: number; y: number }> {
  return commandsOf(scene, 'arc').map((command) => ({ x: command.x, y: command.y }));
}
