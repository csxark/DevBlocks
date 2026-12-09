/** Base error for every DevBlocks package. `code` is stable and safe to show or branch on. */
export class DevBlocksError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DevBlocksError";
  }
}
