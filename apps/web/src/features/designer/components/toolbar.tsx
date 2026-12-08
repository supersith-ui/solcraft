'use client';

import { useReactFlow } from '@xyflow/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CloudUpload,
  Copy,
  History,
  Loader2,
  Maximize,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Logo } from '@/components/layout/logo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { createSnapshot } from '../actions';
import { useEditor, type SaveStatus } from '../store';

const statusText: Record<SaveStatus, string> = {
  saved: 'All changes saved',
  unsaved: 'Unsaved changes',
  saving: 'Saving…',
  error: 'Save failed',
  conflict: 'Changed elsewhere',
};

export function SaveIndicator() {
  const status = useEditor((s) => s.saveStatus);
  const message = useEditor((s) => s.saveMessage);
  const local = useEditor((s) => s.saveTarget === 'local');
  const Icon = status === 'saving' ? Loader2 : status === 'saved' ? Check : status === 'unsaved' ? Save : AlertTriangle;
  return (
    <span
      data-testid="save-status"
      data-status={status}
      title={
        message ?? (local ? 'Kept in this browser only. Save to an account to keep it across devices.' : undefined)
      }
      className={cn(
        'inline-flex items-center gap-1.5 text-xs whitespace-nowrap',
        status === 'saved' && 'text-emerald-700',
        status === 'unsaved' && 'text-muted-foreground',
        status === 'saving' && 'text-muted-foreground',
        (status === 'error' || status === 'conflict') && 'text-destructive',
      )}
    >
      <Icon className={cn('size-3.5', status === 'saving' && 'animate-spin')} />
      <span className="hidden sm:inline">
        {local && status === 'saved' ? 'Saved in this browser' : statusText[status]}
      </span>
    </span>
  );
}

interface Props {
  signedIn: boolean;
  accountsAvailable: boolean;
  onSave: () => Promise<void>;
  onToggleLibrary: () => void;
  onToggleProperties: () => void;
}

export function Toolbar({ signedIn, accountsAvailable, onSave, onToggleLibrary, onToggleProperties }: Props) {
  const name = useEditor((s) => s.projectName);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const hasSelection = useEditor((s) => s.selection.componentIds.length + s.selection.connectionIds.length > 0);
  const hasComponents = useEditor((s) => s.selection.componentIds.length > 0);
  const status = useEditor((s) => s.saveStatus);
  const projectId = useEditor((s) => s.projectId);
  const local = useEditor((s) => s.saveTarget === 'local');
  const { fitView } = useReactFlow();
  const [pending, startTransition] = useTransition();
  const [versionMessage, setVersionMessage] = useState<string>();

  const icon = (
    label: string,
    onClick: () => void,
    children: React.ReactNode,
    disabled = false,
    className?: string,
  ) => (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={className}
    >
      {children}
    </Button>
  );

  return (
    <div className="flex h-12 items-center gap-1 border-b bg-card px-2">
      {local && !signedIn ? (
        <Logo className="mx-1 text-sm [&_svg]:size-5" />
      ) : (
        <Button variant="ghost" size="icon-sm" asChild title="Back to projects">
          <Link href="/projects" aria-label="Back to projects">
            <ArrowLeft />
          </Link>
        </Button>
      )}
      {icon('Component library', onToggleLibrary, <PanelLeft />, false, 'lg:hidden')}
      <h1 className="mx-1 max-w-[30vw] truncate text-sm font-semibold">{name}</h1>
      <div className="mx-1 h-5 w-px bg-border" />
      {icon('Undo (Ctrl+Z)', () => useEditor.getState().undo(), <Undo2 />, !canUndo)}
      {icon('Redo (Ctrl+Shift+Z)', () => useEditor.getState().redo(), <Redo2 />, !canRedo)}
      {icon('Duplicate (Ctrl+D)', () => useEditor.getState().duplicateSelection(), <Copy />, !hasComponents)}
      {icon('Delete (Del)', () => useEditor.getState().deleteSelection(), <Trash2 />, !hasSelection)}
      {icon('Fit to screen', () => void fitView({ padding: 0.2, duration: 200 }), <Maximize />)}
      <div className="ml-auto flex items-center gap-2">
        {versionMessage && <span className="hidden text-xs text-muted-foreground md:inline">{versionMessage}</span>}
        <SaveIndicator />
        {local ? (
          accountsAvailable && <SaveToAccountButton signedIn={signedIn} onSave={onSave} />
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="hidden md:inline-flex"
            disabled={status !== 'saved' || pending}
            title="Freeze the saved design as a numbered version"
            onClick={() =>
              startTransition(async () => {
                const r = await createSnapshot(projectId, '');
                setVersionMessage(r.message);
              })
            }
          >
            <History /> Save version
          </Button>
        )}
        <Button
          size="sm"
          variant="solar"
          onClick={() => void onSave()}
          disabled={status === 'saved' || status === 'saving' || status === 'conflict'}
          data-testid="save-button"
        >
          <Save /> Save
        </Button>
        {icon('Properties', onToggleProperties, <PanelRight />, false, 'lg:hidden')}
      </div>
    </div>
  );
}

/**
 * Moves a browser-only design into the user's account. Signed-out users pass
 * through sign-in first (the import page requires it); the design stays in
 * this browser until the import succeeds.
 */
function SaveToAccountButton({ signedIn, onSave }: { signedIn: boolean; onSave: () => Promise<void> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const label = signedIn ? 'Save to my projects' : 'Sign in to save';
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      title="Keep this design in your account and open it on any device"
      data-testid="save-to-account"
      onClick={async () => {
        setBusy(true);
        await onSave();
        const s = useEditor.getState().saveStatus;
        if (s === 'saved') router.push('/design/import');
        else setBusy(false);
      }}
    >
      <CloudUpload /> <span className="hidden md:inline">{label}</span>
    </Button>
  );
}
