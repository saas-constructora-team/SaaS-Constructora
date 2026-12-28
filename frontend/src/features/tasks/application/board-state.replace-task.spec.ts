import * as fc from 'fast-check';
import { replaceTask } from './board-state';
import { boardArb, incomingTaskArb } from './board-state.testing';

describe('board-state replaceTask (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 2: Reemplazar una tarea cambia solo esa tarea
  // **Validates: Requirements 2.1, 2.2, 5.1**
  it('Property 2: Reemplazar una tarea cambia solo esa tarea (id existente)', () => {
    const existingArb = boardArb
      .filter((board) => board.tasks.length > 0)
      .chain((board) =>
        fc.record({
          board: fc.constant(board),
          index: fc.nat({ max: board.tasks.length - 1 }),
        }),
      )
      .chain(({ board, index }) =>
        incomingTaskArb(board.tasks[index].id).map((incoming) => ({ board, index, incoming })),
      );

    fc.assert(
      fc.property(existingArb, ({ board, index, incoming }) => {
        const original = structuredClone(board);
        const result = replaceTask(board, incoming);
        // misma cantidad y mismo orden de ids
        expect(result.tasks.map((t) => t.id)).toEqual(board.tasks.map((t) => t.id));
        // la tarea con ese id es la recibida
        expect(result.tasks[index]).toBe(incoming);
        // las demás tareas son idénticas
        result.tasks.forEach((task, i) => {
          if (i !== index) expect(task).toBe(board.tasks[i]);
        });
        // etapas sin cambios y entrada sin mutar
        expect(result.stages).toEqual(board.stages);
        expect(result.truncated).toBe(board.truncated);
        expect(board).toEqual(original);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: kanban-realtime-sync, Property 2: Reemplazar una tarea cambia solo esa tarea
  // **Validates: Requirements 2.1, 2.2, 5.1**
  it('Property 2: Reemplazar una tarea cambia solo esa tarea (id ausente: se agrega)', () => {
    const absentArb = boardArb.chain((board) =>
      incomingTaskArb('task-absent').map((incoming) => ({ board, incoming })),
    );

    fc.assert(
      fc.property(absentArb, ({ board, incoming }) => {
        const original = structuredClone(board);
        const result = replaceTask(board, incoming);
        // se agrega al final y las existentes conservan identidad y orden
        expect(result.tasks.length).toBe(board.tasks.length + 1);
        expect(result.tasks[result.tasks.length - 1]).toBe(incoming);
        board.tasks.forEach((task, i) => expect(result.tasks[i]).toBe(task));
        expect(result.stages).toEqual(board.stages);
        expect(result.truncated).toBe(board.truncated);
        expect(board).toEqual(original);
      }),
      { numRuns: 100 },
    );
  });
});
