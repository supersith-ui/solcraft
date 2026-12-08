'use client';

import { useCallback, useEffect, useRef } from 'react';
import { saveDesign } from './actions';
import { useEditor } from './store';

const AUTOSAVE_DELAY_MS = 5000;

/**
 * Explicit save plus debounced autosave: at most one write per 5 s of quiet
 * after the last change, never per keystroke. Warns before leaving with
 * unsaved changes.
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
      const result = await saveDesign(state.projectId, state.revision, snapshot);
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

  useEffect(() => {
    if (status !== 'unsaved') return;
    const timer = setTimeout(() => void save(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [doc, status, save]);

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
