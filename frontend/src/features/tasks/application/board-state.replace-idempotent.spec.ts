import * as fc from 'fast-check';
import { replaceTask } from './board-state';
import { boardArb, incomingTaskArb } from './board-state.testing';

describe('board-state replaceTask idempotence (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 3: Reemplazar es idempotente
  // **Validates: Requirements 2.1, 5.1**
  it('Property 3: Reemplazar es idempotente (id existente)', () => {
    const existingArb = boardArb
      .filter((board) => board.tasks.length > 0)
      .chain((board) => fc.nat({ max: board.tasks.length - 1 }).map((index) => ({ board, index })))
      .chain(({ board, index }) => incomingTaskArb(board.tasks[index].id).map((task) => ({ board, task })));

    fc.assert(
      fc.property(existingArb, ({ board, task }) => {
        const once = replaceTask(board, task);
        const twice = replaceTask(once, task);
        expect(twice).toEqual(once);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: kanban-realtime-sync, Property 3: Reemplazar es idempotente
  // **Validates: Requirements 2.1, 5.1**
  it('Property 3: Reemplazar es idempotente (id ausente)', () => {
    const absentArb = boardArb.chain((board) =>
      incomingTaskArb('task-absent').map((task) => ({ board, task })),
    );

    fc.assert(
      fc.property(absentArb, ({ board, task }) => {
        const once = replaceTask(board, task);
        const twice = replaceTask(once, task);
        expect(twice).toEqual(once);
      }),
      { numRuns: 100 },
    );
  });
});
