declare module "node:sqlite" {
  export type SupportedValue = null | number | bigint | string | Uint8Array;

  export class StatementSync {
    run(...params: SupportedValue[]): { changes: number | bigint; lastInsertRowid: number | bigint };
    get(...params: SupportedValue[]): Record<string, unknown> | undefined;
    all(...params: SupportedValue[]): Array<Record<string, unknown>>;
  }

  export class DatabaseSync {
    constructor(location: string, options?: { open?: boolean; readOnly?: boolean });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
