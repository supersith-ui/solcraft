'use client';

import { emptyDocument } from '@solarlab/design-schema';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useIsClient } from '@/hooks/use-is-client';
import { DEFAULT_GUEST_NAME, readLocalDesign, setAsideUnreadableDesign, type LocalLoadResult } from '../local-design';
import { Designer } from './designer';

type State = { phase: 'ready'; design: Extract<LocalLoadResult, { ok: true }> } | { phase: 'error'; error: string };

function load(): State {
  let result: LocalLoadResult | null;
  try {
    result = readLocalDesign(window.localStorage);
  } catch {
    return { phase: 'error', error: 'This browser blocks local storage, so designs cannot be kept here.' };
  }
  if (result === null) {
    return {
      phase: 'ready',
      design: { ok: true, name: DEFAULT_GUEST_NAME, revision: 0, document: emptyDocument, findings: [] },
    };
  }
  return result.ok ? { phase: 'ready', design: result } : { phase: 'error', error: result.error };
}

/** Loads the browser-stored design on the client (localStorage does not exist during server rendering). */
export function GuestDesigner(props: Props) {
  if (!useIsClient()) {
    return <div className="grid h-dvh place-items-center text-sm text-muted-foreground">Opening the designer…</div>;
  }
  return <LoadedGuestDesigner {...props} />;
}

interface Props {
  signedIn: boolean;
  accountsAvailable: boolean;
}

function LoadedGuestDesigner({ signedIn, accountsAvailable }: Props) {
  const [state, setState] = useState<State>(load);

  if (state.phase === 'error') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-4 p-6">
        <h1 className="text-xl font-semibold">Your saved design could not be opened</h1>
        <p className="text-sm text-muted-foreground">{state.error}</p>
        <p className="text-sm text-muted-foreground">
          Starting a new design keeps a backup copy of the old data in this browser; it is not deleted.
        </p>
        <Button
          className="self-start"
          onClick={() => {
            setAsideUnreadableDesign(window.localStorage);
            setState(load());
          }}
        >
          Start a new design
        </Button>
      </main>
    );
  }

  return (
    <Designer
      key="local"
      saveTarget="local"
      signedIn={signedIn}
      accountsAvailable={accountsAvailable}
      projectId=""
      projectName={state.design.name}
      revision={state.design.revision}
      document={state.design.document}
      loadFindings={state.design.findings}
    />
  );
}
