'use client';

import { validateGraph, type Finding } from '@solarlab/electrical-domain';
import type { DesignDocument } from '@solarlab/design-schema';
import { ReactFlowProvider } from '@xyflow/react';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import type { SaveTarget } from '../save-result';
import { useEditor } from '../store';
import { useSave } from '../use-save';
import { Canvas } from './canvas';
import { FindingsPanel } from './findings-panel';
import { LibraryPanel } from './library-panel';
import { PropertiesPanel } from './properties-panel';
import { Toolbar } from './toolbar';

interface Props {
  /** Defaults to 'cloud'. 'local' keeps the design in this browser, for use without an account. */
  saveTarget?: SaveTarget;
  /** Only used for local designs, to word the "save to account" action. */
  signedIn?: boolean;
  /** False when Supabase is not configured, so there is no account to save to. */
  accountsAvailable?: boolean;
  projectId: string;
  projectName: string;
  revision: number;
  document: DesignDocument;
  loadFindings: Finding[];
}

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/** Mount with key={projectId}: the store is initialized once per mounted project. */
export function Designer(props: Props) {
  useState(() => {
    // Runs before any child subscribes to the store, so no component sees the previous project.
    useEditor.getState().initialize({
      saveTarget: props.saveTarget,
      projectId: props.projectId,
      projectName: props.projectName,
      revision: props.revision,
      doc: props.document,
      loadFindings: props.loadFindings,
    });
    return true;
  });

  return (
    <ReactFlowProvider>
      <DesignerLayout signedIn={props.signedIn ?? false} accountsAvailable={props.accountsAvailable ?? true} />
    </ReactFlowProvider>
  );
}

function DesignerLayout({ signedIn, accountsAvailable }: { signedIn: boolean; accountsAvailable: boolean }) {
  const graph = useEditor((s) => s.doc.graph);
  const loadFindings = useEditor((s) => s.loadFindings);
  const notice = useEditor((s) => s.notice);
  const findings = useMemo(() => [...loadFindings, ...validateGraph(graph)], [graph, loadFindings]);
  const save = useSave();
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => useEditor.getState().clearNotice(), 3000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void save();
        return;
      }
      if (isTyping(e.target)) return;
      const store = useEditor.getState();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        store.undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        store.redo();
      } else if (key === 'd') {
        e.preventDefault();
        store.duplicateSelection();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save]);

  const overlay = 'absolute inset-y-0 z-20 w-72 bg-card shadow-lg lg:static lg:z-auto lg:shadow-none';

  return (
    <div className="flex h-dvh flex-col bg-background">
      <Toolbar
        signedIn={signedIn}
        accountsAvailable={accountsAvailable}
        onSave={save}
        onToggleLibrary={() => setLibraryOpen((o) => !o)}
        onToggleProperties={() => setPropertiesOpen((o) => !o)}
      />
      <div className="relative flex min-h-0 flex-1">
        <aside className={cn(overlay, 'left-0 border-r lg:block lg:w-60', libraryOpen ? 'block' : 'hidden')}>
          <CloseButton className="lg:hidden" onClick={() => setLibraryOpen(false)} />
          <LibraryPanel onAdded={() => setLibraryOpen(false)} />
        </aside>
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <Canvas findings={findings} />
            {notice && (
              <div
                role="status"
                className="absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow"
              >
                {notice}
              </div>
            )}
          </div>
          <div className="max-h-[35%] min-h-10 border-t bg-card">
            <FindingsPanel findings={findings} />
          </div>
        </main>
        <aside className={cn(overlay, 'right-0 border-l lg:block lg:w-72', propertiesOpen ? 'block' : 'hidden')}>
          <CloseButton className="lg:hidden" onClick={() => setPropertiesOpen(false)} />
          <PropertiesPanel findings={findings} />
        </aside>
      </div>
    </div>
  );
}

function CloseButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('absolute top-2 right-2 z-10 rounded p-1 hover:bg-secondary', className)}
      aria-label="Close panel"
    >
      <X className="size-4" />
    </button>
  );
}
