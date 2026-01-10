export interface CookieAdapter {
  getAll(): Record<string, string>;
  get(name: string): string | undefined;
  set(name: string, value: string, options?: { maxAge?: number }): void;
  delete(name: string): void;
}
