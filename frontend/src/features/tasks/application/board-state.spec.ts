import * as fc from 'fast-check';
import { applyStatus } from './board-state';
import { boardWithMoveArb } from './board-state.testing';

/* ---------- Propiedades ---------- */

describe('board-state (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 1: Mover una tarea cambia solo esa tarea
  // **Validates: Requirements 1.1, 1.2, 1.6**
  it('Property 1: Mover una tarea cambia solo esa tarea', () => {
    fc.assert(
      fc.property(boardWithMoveArb, ({ board, taskIndex, target }) => {
        const original = structuredClone(board);
        const moved = board.tasks[taskIndex];

        const result = applyStatus(board, moved.id, target);

        // misma cantidad y mismo orden
        expect(result.tasks.map((t) => t.id)).toEqual(board.tasks.map((t) => t.id));
        // la tarea indicada tiene el estado destino
        expect(result.tasks[taskIndex].status).toEqual(target);
        // las demás son idénticas
        result.tasks.forEach((task, i) => {
          if (i !== taskIndex) expect(task).toBe(board.tasks[i]);
        });
        // la tarea movida solo cambia en el estado
        expect(result.tasks[taskIndex]).toEqual({ ...moved, status: target });
        // el resto del tablero se conserva y la entrada no se muta
        expect(result.stages).toEqual(board.stages);
        expect(board).toEqual(original);
      }),
      { numRuns: 100 },
    );
  });
});
