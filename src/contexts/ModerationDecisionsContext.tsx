'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  applyApprovedDecisions,
  applyPendingDecisions,
  clearModerationDecisions,
  writeModerationDecisions,
  type ModerationDecisionsMap,
} from '@/lib/moderation/decisions-storage';
import type { ModerationSubmissionRow } from '@/types/moderation';

type ModerationDecisionsContextValue = {
  ready: boolean;
  decisions: ModerationDecisionsMap;
  approve: (row: ModerationSubmissionRow) => void;
  disapprove: (row: ModerationSubmissionRow) => void;
  clearDecisions: () => void;
  resolvePendingRows: (
    rows: ModerationSubmissionRow[],
  ) => ModerationSubmissionRow[];
  resolveApprovedRows: (
    rows: ModerationSubmissionRow[],
  ) => ModerationSubmissionRow[];
};

const ModerationDecisionsContext =
  createContext<ModerationDecisionsContextValue | null>(null);

export function ModerationDecisionsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [decisions, setDecisions] = useState<ModerationDecisionsMap>({});

  useEffect(() => {
    // Drop mock/CDN seed decisions from earlier builds.
    clearModerationDecisions();
    setDecisions({});
    setReady(true);
  }, []);

  const clearDecisions = useCallback(() => {
    clearModerationDecisions();
    setDecisions({});
  }, []);

  const approve = useCallback((row: ModerationSubmissionRow) => {
    setDecisions((prev) => {
      const next: ModerationDecisionsMap = {
        ...prev,
        [row.id]: {
          status: 'approved',
          decidedAt: new Date().toISOString(),
          row: {
            ...row,
            queue: 'approved',
            published: true,
          },
        },
      };
      writeModerationDecisions(next);
      return next;
    });
  }, []);

  const disapprove = useCallback((row: ModerationSubmissionRow) => {
    setDecisions((prev) => {
      const next: ModerationDecisionsMap = {
        ...prev,
        [row.id]: {
          status: 'rejected',
          decidedAt: new Date().toISOString(),
          row,
        },
      };
      writeModerationDecisions(next);
      return next;
    });
  }, []);

  const value = useMemo<ModerationDecisionsContextValue>(
    () => ({
      ready,
      decisions,
      approve,
      disapprove,
      clearDecisions,
      resolvePendingRows: (rows) => applyPendingDecisions(rows, decisions),
      resolveApprovedRows: (rows) => applyApprovedDecisions(rows, decisions),
    }),
    [ready, decisions, approve, disapprove, clearDecisions],
  );

  return (
    <ModerationDecisionsContext.Provider value={value}>
      {children}
    </ModerationDecisionsContext.Provider>
  );
}

export function useModerationDecisions(): ModerationDecisionsContextValue {
  const ctx = useContext(ModerationDecisionsContext);
  if (!ctx) {
    throw new Error(
      'useModerationDecisions must be used within ModerationDecisionsProvider',
    );
  }
  return ctx;
}
