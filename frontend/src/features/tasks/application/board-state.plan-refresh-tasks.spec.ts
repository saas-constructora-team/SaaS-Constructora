import * as fc from 'fast-check';
import { planRefresh } from './board-state';
import {
  eventIdSetArb,
  projectChangeEventsArb,
  projectIdSetArb,
  taskIdSetArb,
} from './board-state.testing';

describe('board-state planRefresh taskIds (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 7: El plan de refresco contiene exactamente las tareas que se deben pedir
  // **Validates: Requirements 5.3, 5.4, 6.5**
  it('Property 7: El plan de refresco contiene exactamente las tareas que se deben pedir', () => {
    fc.assert(
      fc.property(
        projectChangeEventsArb,
        projectIdSetArb,
        eventIdSetArb,
        taskIdSetArb,
        (events, visibleProjectIds, seenEventIds, ownTaskIds) => {
          const expected = new Set<string>();
          // Un eventId repetido en el lote solo cuenta la primera vez (duplicados descartados).
          const firstSeen = new Set<string>();
          for (const event of events) {
            if (firstSeen.has(event.eventId)) continue;
            firstSeen.add(event.eventId);
            const visible = visibleProjectIds.size === 0 || visibleProjectIds.has(event.projectId);
            if (
              event.section === 'TASK' &&
              event.entityId !== null &&
              visible &&
              !seenEventIds.has(event.eventId) &&
              !ownTaskIds.has(event.entityId)
            ) {
              expected.add(event.entityId);
            }
          }

          const plan = planRefresh({ events, visibleProjectIds, seenEventIds, ownTaskIds });

          expect(new Set(plan.taskIds)).toEqual(expected);
          expect(plan.taskIds.length).toBe(expected.size);
        },
      ),
      { numRuns: 100 },
    );
  });
});
