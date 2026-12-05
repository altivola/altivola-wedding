export type WeddingMedia = {
  put(key: string, bytes: Uint8Array): Promise<void>
  get(key: string): Promise<Uint8Array<ArrayBuffer> | null>
  remove(key: string): Promise<void>
  /** Removes many files in few queries; a free Worker may run only 50 D1 queries per request. */
  removeMany(keys: string[]): Promise<void>
}
