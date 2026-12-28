import * as fc from 'fast-check';
import { applyRemote, replaceTask } from './board-state';
import { boardArb, incomingTaskArb, taskIdArb, taskIdSetArb } from './board-state.testing';

describe('board-state applyRemote (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 5: Un aviso remoto no pisa un movimiento pendiente
  // **Validates: Requirements 3.4**
  it('Property 5: Un aviso remoto no pisa un movimiento pendiente', () => {
    const inputArb = fc
      .record({
        board: boardArb,
        id: taskIdArb,
        pending: taskIdSetArb,
        forcePending: fc.option(fc.boolean(), { nil: undefined }),
      })
      .chain(({ board, id, pending, forcePending }) => {
        // Fuerza ambos casos (pendiente / no pendiente) además del azar del conjunto.
        const pendingIds = new Set(pending);
        if (forcePending === true) pendingIds.add(id);
        if (forcePending === false) pendingIds.delete(id);
        return incomingTaskArb(id).map((incoming) => ({ board, incoming, pendingIds }));
      });

    fc.assert(
      fc.property(inputArb, ({ board, incoming, pendingIds }) => {
        const original = structuredClone(board);
        const result = applyRemote(board, incoming, pendingIds);
        if (pendingIds.has(incoming.id)) {
          // pendiente: el tablero queda sin cambios
          expect(result).toBe(board);
          expect(result).toEqual(original);
        } else {
          // no pendiente: igual a replaceTask
          expect(result).toEqual(replaceTask(board, incoming));
        }
        // la entrada no se muta
        expect(board).toEqual(original);
      }),
      { numRuns: 100 },
    );
  });
});
