export interface ScheduledTask {
  readonly id: string;
  readonly name: string;
  readonly priority: number;
  readonly run: (deltaTime: number) => void | Promise<void>;
  readonly delayMs?: number;
  readonly repeat?: boolean;
  readonly intervalMs?: number;
  readonly enabled?: boolean;
  readonly createdAt?: number;
}

export class SimulationScheduler {
  private readonly tasks = new Map<string, ScheduledTask>();
  private readonly pending = new Map<string, number>();

  public schedule(task: ScheduledTask): () => void {
    this.tasks.set(task.id, task);
    this.pending.set(task.id, task.delayMs ?? 0);
    return () => this.cancel(task.id);
  }

  public cancel(id: string): void {
    this.tasks.delete(id);
    this.pending.delete(id);
  }

  public run(deltaTime: number): void {
    const due = Array.from(this.tasks.values())
      .filter((task) => task.enabled !== false)
      .sort((left, right) => right.priority - left.priority);

    for (const task of due) {
      const remaining = (this.pending.get(task.id) ?? 0) - deltaTime;
      if (remaining > 0) {
        this.pending.set(task.id, remaining);
        continue;
      }

      void task.run(deltaTime);
      if (task.repeat && task.intervalMs) {
        this.pending.set(task.id, task.intervalMs);
      } else {
        this.tasks.delete(task.id);
        this.pending.delete(task.id);
      }
    }
  }
}
