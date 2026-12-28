import * as fc from 'fast-check';
import { ProjectChangeEvent } from '@contracts/project';
import { planRefresh } from './board-state';
import {
  eventIdSetArb,
  projectIdSetArb,
  taskIdSetArb,
  uniqueProjectChangeEventsArb,
} from './board-state.testing';

/** Reinserta copias idénticas de avisos existentes en posiciones aleatorias posteriores a su original. */
const withDuplicatesArb = (unique: ProjectChangeEvent[]): fc.Arbitrary<ProjectChangeEvent[]> =>
  unique.length === 0
    ? fc.constant([])
    : fc
        .array(fc.tuple(fc.nat({ max: unique.length - 1 }), fc.nat({ max: 1000 })), { maxLength: 30 })
        .map((copies) => {
          const batch = [...unique];
          for (const [sourceIndex, position] of copies) {
            const original = unique[sourceIndex];
            // La copia va siempre después de la primera aparición, así se conserva el orden de primeras apariciones.
            const firstIndex = batch.indexOf(original);
            const insertAt = firstIndex + 1 + (position % (batch.length - firstIndex));
            batch.splice(insertAt, 0, { ...original });
          }
          return batch;
        });

describe('board-state planRefresh duplicates (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 9: Procesar avisos duplicados es idempotente
  // **Validates: Requirements 6.5**
  it('Property 9: Procesar avisos duplicados es idempotente', () => {
    fc.assert(
      fc.property(
        uniqueProjectChangeEventsArb.chain((unique) =>
          withDuplicatesArb(unique).map((duplicated) => ({ unique, duplicated })),
        ),
        projectIdSetArb,
        eventIdSetArb,
        taskIdSetArb,
        ({ unique, duplicated }, visibleProjectIds, seenEventIds, ownTaskIds) => {
          const planUnique = planRefresh({ events: unique, visibleProjectIds, seenEventIds, ownTaskIds });
          const planDuplicated = planRefresh({
            events: duplicated,
            visibleProjectIds,
            seenEventIds,
            ownTaskIds,
          });
          expect(planDuplicated).toEqual(planUnique);
          expect(new Set(planDuplicated.processedEventIds).size).toBe(planDuplicated.processedEventIds.length);
        },
      ),
      { numRuns: 100 },
    );
  });
});
