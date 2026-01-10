declare module "@observablehq/runtime" {
  export class Runtime {
    constructor(builtins?: Record<string, unknown>);
    module(): Module;
    dispose(): void;
  }

  export interface Module {
    define(
      name: string,
      inputs: string[],
      definition: (...args: unknown[]) => unknown
    ): Variable;
    variable(observer?: Observer): Variable;
  }

  export interface Variable {
    define(
      name: string,
      inputs: string[],
      definition: (...args: unknown[]) => unknown
    ): Variable;
  }

  export interface Observer {
    pending?(): void;
    fulfilled?(value: unknown): void;
    rejected?(error: Error): void;
  }
}

declare module "@observablehq/inputs" {
  export function table(
    data: unknown[],
    options?: Record<string, unknown>
  ): HTMLElement;
  export function button(
    content?: string,
    options?: Record<string, unknown>
  ): HTMLElement;
  export function checkbox(options?: Record<string, unknown>): HTMLElement;
  export function radio(options?: Record<string, unknown>): HTMLElement;
  export function range(options?: Record<string, unknown>): HTMLElement;
  export function search(
    data: unknown[],
    options?: Record<string, unknown>
  ): HTMLElement;
  export function select(options?: Record<string, unknown>): HTMLElement;
  export function text(options?: Record<string, unknown>): HTMLElement;
  export function textarea(options?: Record<string, unknown>): HTMLElement;
}
