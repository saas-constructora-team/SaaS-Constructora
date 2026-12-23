/** Exact metadata returned by TaskAttachmentResponse. */
export interface TaskAttachment {
  id: string;
  taskId: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  uploadedBy: string;
  createdAt: string;
}
export const MAX_TASK_FILE_BYTES = 50 * 1024 * 1024;
export function taskFileError(files: readonly File[]): string | null {
  if (files.some(file => file.size === 0)) return 'Los archivos no pueden estar vacíos.';
  if (files.some(file => file.size > MAX_TASK_FILE_BYTES)) return 'Cada archivo debe tener como máximo 50 MiB.';
  return null;
}
