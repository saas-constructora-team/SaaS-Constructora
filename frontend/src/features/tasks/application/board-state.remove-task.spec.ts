import * as fc from 'fast-check';
import { removeTask } from './board-state';
import { boardArb, taskIdArb } from './board-state.testing';

describe('board-state removeTask (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 6: Retirar una tarea quita solo esa tarea
  // **Validates: Requirements 3.5**
  it('Property 6: Retirar una tarea quita solo esa tarea (id existente)', () => {
    const existingArb = boardArb
      .filter((board) => board.tasks.length > 0)
      .chain((board) =>
        fc.record({
          board: fc.constant(board),
          index: fc.nat({ max: board.tasks.length - 1 }),
        }),
      );

    fc.assert(
      fc.property(existingArb, ({ board, index }) => {
        const original = structuredClone(board);
        const id = board.tasks[index].id;
        const result = removeTask(board, id);

        // ninguna tarea con ese id
        expect(result.tasks.some((t) => t.id === id)).toBe(false);
        // las demás idénticas y en el mismo orden
        const expected = board.tasks.filter((t) => t.id !== id);
        expect(result.tasks.length).toBe(expected.length);
        result.tasks.forEach((task, i) => expect(task).toBe(expected[i]));
        expect(result.stages).toEqual(board.stages);
        expect(result.truncated).toBe(board.truncated);
        expect(board).toEqual(original);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: kanban-realtime-sync, Property 6: Retirar una tarea quita solo esa tarea
  // **Validates: Requirements 3.5**
  it('Property 6: Retirar una tarea quita solo esa tarea (id arbitrario o ausente deja el contenido igual)', () => {
    fc.assert(
      fc.property(boardArb, fc.oneof(taskIdArb, fc.constant('task-absent')), (board, id) => {
        const original = structuredClone(board);
        const result = removeTask(board, id);
        const expected = board.tasks.filter((t) => t.id !== id);

        expect(result.tasks.some((t) => t.id === id)).toBe(false);
        expect(result.tasks.length).toBe(expected.length);
        result.tasks.forEach((task, i) => expect(task).toBe(expected[i]));
        if (!board.tasks.some((t) => t.id === id)) {
          expect(result.tasks).toEqual(board.tasks);
        }
        expect(result.stages).toEqual(board.stages);
        expect(board).toEqual(original);
      }),
      { numRuns: 100 },
    );
  });
});
