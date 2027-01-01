'use client';

import { useEffect, useState, useTransition } from 'react';
import { ChangelogList } from '@/components/appens-fremtid/changelog-list';
import { SectionTabs } from '@/components/appens-fremtid/section-tabs';
import { LandingRoadmap } from '@/components/landing-roadmap';
import { SuggestionForm } from '@/components/appens-fremtid/suggestion-form';
import { VotingList } from '@/components/appens-fremtid/voting-list';
import { DashboardPage } from '@/components/dashboard/dashboard-page';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { PageHeader } from '@/components/page-header';
import { APPENS_FREMTID_TITLE, type SuggestionVote } from '@/lib/appens-fremtid/constants';
import {
  fetchAppFutureRead, initialAppFutureRead, retryAppFutureRead,
  type AppFutureReadState, type AppFutureSectionRead,
} from '@/lib/appens-fremtid/read-state';

type Tab = 'forslag' | 'changelog' | 'roadmap';

const TABS = [
  { id: 'forslag', label: 'Forslag' },
  { id: 'changelog', label: 'Endringslogg' },
  { id: 'roadmap', label: 'Veikart' },
] as const;

function SectionRead<T>({state,label,onRetry,retryDisabled,render}:{
  state:AppFutureSectionRead<T>;label:string;onRetry:()=>void;retryDisabled:boolean;render:(items:T[])=>React.ReactNode;
}) {
  if (state.status==='loading') {
    return (
      <SurfaceCard padded={false} className="p-4">
        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">Henter {label} …</p>
      </SurfaceCard>
    );
  }
  if (state.status==='error') {
    return <EmptyState compact tone="error" title={`Kunne ikke hente ${label}`} description={state.message}
      action={<button type="button" onClick={onRetry} disabled={retryDisabled} className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">Prøv igjen</button>} />;
  }
  return render(state.items);
}

export function AppensFremtidContent({tab,read,pending,onRetry,onVote,voteError=''}:{
  tab:Tab;read:AppFutureReadState;pending:boolean;onRetry:()=>void;onVote:(id:string,vote:SuggestionVote)=>void;voteError?:string;
}) {
  const readPending=Object.values(read).some(section=>section.status==='loading');
  if (tab==='forslag') {
    return (
      <div className="space-y-6">
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Til stemming</h2>
            <p className="mt-1 text-sm text-muted-foreground">Bare forslag vi har lagt ut vises her. Du kan stemme én gang og endre stemmen din.</p>
          </div>
          {voteError ? <p role="alert" className="text-sm text-destructive">{voteError}</p> : null}
          <SectionRead state={read.suggestions} label="forslag" onRetry={onRetry} retryDisabled={pending || readPending}
            render={suggestions=><VotingList suggestions={suggestions} pending={pending || readPending} onVote={onVote} />} />
        </section>
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Nytt forslag</h2>
            <p className="mt-1 text-sm text-muted-foreground">Kort og konkret. Vi leser alt, men legger ikke ut alt til stemming.</p>
          </div>
          <SuggestionForm />
        </section>
      </div>
    );
  }
  if (tab==='changelog') {
    return (
      <section className="space-y-3">
        <p className="text-sm text-muted-foreground">Hva som er endret i Folkets Meninger.</p>
        <SectionRead state={read.changelog} label="endringsloggen" onRetry={onRetry} retryDisabled={pending || readPending}
          render={entries=><ChangelogList entries={entries} />} />
      </section>
    );
  }
  return (
    <section className="space-y-3">
      <p className="text-sm text-muted-foreground">Det vi planlegger, jobber med eller har gjort.</p>
      <SectionRead state={read.roadmap} label="veikartet" onRetry={onRetry} retryDisabled={pending || readPending}
        render={items=><LandingRoadmap items={items} />} />
    </section>
  );
}

export function AppensFremtidPage() {
  const [tab, setTab] = useState<Tab>('forslag');
  const [read,setRead]=useState(initialAppFutureRead);
  const [readGeneration,setReadGeneration]=useState(0);
  const [voteError,setVoteError]=useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const controller=new AbortController();
    void fetchAppFutureRead(controller.signal).then(next=>{
      if (!controller.signal.aborted) setRead(next);
    });
    return ()=>controller.abort();
  }, [readGeneration]);

  function retry() {
    if (pending || Object.values(read).some(section=>section.status==='loading')) return;
    setRead(retryAppFutureRead);
    setReadGeneration(n=>n+1);
  }

  const vote = (id: string, nextVote: SuggestionVote) => {
    startTransition(async () => {
      setVoteError('');
      const res = await fetch('/api/suggestions/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, vote: nextVote }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        upCount?: number;
        downCount?: number;
        myVote?: SuggestionVote;
        error?: string;
      };
      if (!res.ok) {
        setVoteError(typeof data.error === 'string' ? data.error : 'Kunne ikke registrere stemmen.');
        return;
      }
      setRead(current=>current.suggestions.status==='ready' ? {
        ...current,
        suggestions:{status:'ready',items:current.suggestions.items.map(item=>
          item.id===id ? {
            ...item,
            upCount:typeof data.upCount === 'number' ? data.upCount : item.upCount,
            downCount:typeof data.downCount === 'number' ? data.downCount : item.downCount,
            myVote:data.myVote ?? nextVote,
          } : item,
        )},
      } : current);
    });
  };

  return (
    <DashboardPage className="space-y-5 sm:space-y-6">
      <PageHeader title={APPENS_FREMTID_TITLE} description="Forslag, veikart og det som er på vei." />
      <SectionTabs items={TABS} value={tab} onChange={setTab} label="Appens fremtid" />
      <AppensFremtidContent tab={tab} read={read} pending={pending} onRetry={retry} onVote={vote} voteError={voteError} />
    </DashboardPage>
  );
}
