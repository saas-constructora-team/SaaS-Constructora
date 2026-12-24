import { MAX_TASK_FILE_BYTES, taskFileError } from './task-attachment.model';

describe('Task attachment file validation', () => {
  it('allows multiple nonempty files up to the exact limit', () => {
    expect(taskFileError([{ size: 1 }, { size: MAX_TASK_FILE_BYTES }] as File[])).toBeNull();
  });
  it('rejects empty and oversized files before creating a task', () => {
    expect(taskFileError([new File([], 'empty')])).toContain('vacíos');
    expect(taskFileError([{ size: MAX_TASK_FILE_BYTES + 1 }] as File[])).toContain('50 MiB');
  });
});
