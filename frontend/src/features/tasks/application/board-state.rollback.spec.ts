import * as fc from 'fast-check';
import { applyStatus, replaceTask } from './board-state';
import { boardWithMoveArb } from './board-state.testing';

describe('board-state rollback (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 4: Mover y revertir restaura el tablero original
  // **Validates: Requirements 3.1, 3.3**
  it('Property 4: Mover y revertir restaura el tablero original', () => {
    fc.assert(
      fc.property(boardWithMoveArb, ({ board, taskIndex, target }) => {
        const snapshot = structuredClone(board);
        const originalTask = board.tasks[taskIndex];
        const moved = applyStatus(board, originalTask.id, target);
        const reverted = replaceTask(moved, originalTask);
        expect(reverted).toEqual(snapshot);
        // las funciones no mutan el tablero de entrada
        expect(board).toEqual(snapshot);
      }),
      { numRuns: 100 },
    );
  });
});
