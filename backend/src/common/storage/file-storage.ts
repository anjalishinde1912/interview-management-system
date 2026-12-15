import type { Readable } from 'node:stream';

/** Injection token for the active storage adapter. */
export const FILE_STORAGE = Symbol('FILE_STORAGE');

/** How the API hands a stored file to an authorised user. */
export type FileDownload =
  /** Local adapter: the API streams the bytes itself. */
  | { kind: 'stream'; stream: Readable; contentType: string; size: number }
  /** Cloud adapters: a short-lived pre-signed URL the API redirects to. */
  | { kind: 'redirect'; url: string };

/**
 * Private file storage for resumes and photos (02, 05).
 * Files are never public: the API checks access first, then calls `download`.
 * The dev adapter writes to a local folder; an S3 or Azure Blob adapter can replace it
 * without touching the features that use it.
 */
export interface FileStorage {
  /** Saves the bytes under `key` (overwriting) and returns the key. */
  put(key: string, data: Buffer, contentType: string): Promise<string>;
  download(key: string): Promise<FileDownload>;
  delete(key: string): Promise<void>;
}
