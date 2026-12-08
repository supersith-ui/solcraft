'use client';

import { useCallback, useEffect, useRef } from 'react';
import { saveDesign } from './actions';
import { writeLocalDesign } from './local-design';
import type { SaveResult } from './save-result';
import { useEditor, type EditorState } from './store';

/** Database writes are debounced harder than browser storage writes, which are cheap. */
const AUTOSAVE_DELAY_MS = { cloud: 5000, local: 1000 } as const;

function persist(state: EditorState): Promise<SaveResult> {
  if (state.saveTarget === 'local') {
    return Promise.resolve(writeLocalDesign(window.localStorage, state.revision, state.projectName, state.doc));
  }
  return saveDesign(state.projectId, state.revision, state.doc);
}

/**
 * Explicit save plus debounced autosave: at most one write per few seconds of
 * quiet after the last change, never per keystroke. Saves go to the user's
 * database draft, or to this browser for a design made without an account.
 * Warns before leaving with unsaved changes.
 */
export function useSave() {
  const inFlight = useRef(false);

  const save = useCallback(async () => {
    const state = useEditor.getState();
    if (inFlight.current || state.saveStatus === 'conflict') return;
    if (state.saveStatus === 'saved') return;
    inFlight.current = true;
    const snapshot = state.doc;
    state.markSaving();
    try {
      const result = await persist(state);
      if (result.ok) useEditor.getState().markSaved(result.revision, snapshot);
      else useEditor.getState().markSaveFailed(result.message, result.code === 'conflict');
    } catch {
      useEditor.getState().markSaveFailed('Network error while saving. Your changes are still here; try again.', false);
    } finally {
      inFlight.current = false;
    }
  }, []);

  const doc = useEditor((s) => s.doc);
  const status = useEditor((s) => s.saveStatus);
  const target = useEditor((s) => s.saveTarget);

  useEffect(() => {
    if (status !== 'unsaved') return;
    const timer = setTimeout(() => void save(), AUTOSAVE_DELAY_MS[target]);
    return () => clearTimeout(timer);
  }, [doc, status, target, save]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      const s = useEditor.getState().saveStatus;
      if (s === 'unsaved' || s === 'saving' || s === 'error') e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  return save;
}
