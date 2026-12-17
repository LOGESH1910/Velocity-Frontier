import { EventBus } from '../../game/core/EventBus';
import { LoadingProgress } from '../../game/core/types';

type LoadingEvents = {
  progress: LoadingProgress;
  complete: void;
};

export interface LoadingStep {
  label: string;
  weight: number;
  task: () => Promise<void> | void;
}

export class LoadingManager {
  private runToken = 0;
  private state: LoadingProgress = {
    progress: 0,
    stageLabel: 'Initializing rendering pipeline',
    ready: false,
  };
  public readonly events = new EventBus<LoadingEvents>();

  getProgress(): LoadingProgress {
    return { ...this.state };
  }

  async runSequence(steps: LoadingStep[], instant = false): Promise<void> {
    const token = ++this.runToken;
    const totalWeight = steps.reduce((acc, s) => acc + s.weight, 0) || 1;
    let accumulated = 0;

    for (const step of steps) {
      if (token !== this.runToken) return;
      this.state = {
        progress: Math.round((accumulated / totalWeight) * 100),
        stageLabel: step.label,
        ready: false,
      };
      this.events.emit('progress', this.getProgress());

      await step.task();
      if (token !== this.runToken) return;

      if (!instant) {
        await new Promise((resolve) => window.setTimeout(resolve, 110));
      }
      if (token !== this.runToken) return;

      accumulated += step.weight;
      this.state = {
        progress: Math.min(100, Math.round((accumulated / totalWeight) * 100)),
        stageLabel: step.label,
        ready: false,
      };
      this.events.emit('progress', this.getProgress());
    }

    if (token !== this.runToken) return;
    this.state = {
      progress: 100,
      stageLabel: 'Velocity Frontier Ready',
      ready: true,
    };
    this.events.emit('progress', this.getProgress());
    this.events.emit('complete', undefined);
  }
}
