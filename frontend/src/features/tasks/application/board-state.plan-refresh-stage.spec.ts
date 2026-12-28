import * as fc from 'fast-check';
import { planRefresh } from './board-state';
import {
  eventIdSetArb,
  projectIdSetArb,
  taskIdSetArb,
  uniqueProjectChangeEventsArb,
} from './board-state.testing';

describe('board-state planRefresh reloadBoard (property tests)', () => {
  // Feature: kanban-realtime-sync, Property 8: Solo un aviso STAGE visible provoca recarga completa
  // **Validates: Requirements 5.6**
  it('Property 8: Solo un aviso STAGE visible provoca recarga completa', () => {
    fc.assert(
      fc.property(
        uniqueProjectChangeEventsArb,
        projectIdSetArb,
        eventIdSetArb,
        taskIdSetArb,
        (events, visibleProjectIds, seenEventIds, ownTaskIds) => {
          const expected = events.some(
            (event) =>
              event.section === 'STAGE' &&
              (visibleProjectIds.size === 0 || visibleProjectIds.has(event.projectId)) &&
              !seenEventIds.has(event.eventId),
          );
          const plan = planRefresh({ events, visibleProjectIds, seenEventIds, ownTaskIds });
          expect(plan.reloadBoard).toBe(expected);
        },
      ),
      { numRuns: 100 },
    );
  });
});
