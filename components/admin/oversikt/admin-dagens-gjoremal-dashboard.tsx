'use client';

import { useCallback,useEffect,useRef,useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { AdminOversiktLoadingSkeleton } from '@/components/admin/animated';
import { OverviewBento } from '@/components/admin/oversikt/overview-bento';
import type { AdminOversiktPayload } from '@/lib/admin/oversikt/types';
import { parseAdminOversiktPayload } from '@/lib/admin/oversikt/payload-schema';
import { formatSystemHealthUpdatedAt } from '@/lib/admin/system-health/format';
import { cn } from '@/lib/utils';

type LoadState={status:'loading'}|{status:'error'}|{status:'ready';data:AdminOversiktPayload;stale?:boolean};

export function AdminDagensGjoremalDashboard({fetchPath='/api/admin/oversikt'}:{fetchPath?:string}){
  const [state,setState]=useState<LoadState>({status:'loading'});
  const [refreshing,setRefreshing]=useState(false);
  const sequence=useRef(0);
  const abort=useRef<AbortController|null>(null);

  const load=useCallback(async(mode:'initial'|'refresh'='initial')=>{
    abort.current?.abort();
    const version=++sequence.current;
    const controller=new AbortController();
    abort.current=controller;
    const timeout=window.setTimeout(()=>controller.abort(),20_000);
    setRefreshing(true);
    try{
      const response=await fetch(fetchPath,{cache:'no-store',credentials:'same-origin',signal:controller.signal});
      if(!response.ok)throw new Error('Kunne ikke laste oversikten');
      const data=parseAdminOversiktPayload(await response.json());
      if(!data)throw new Error('Ugyldig oversikt');
      if(version===sequence.current)setState({status:'ready',data});
    }catch{
      if(version===sequence.current)setState(prev=>mode==='refresh'&&prev.status==='ready'?{...prev,stale:true}:{status:'error'});
    }finally{
      window.clearTimeout(timeout);
      if(version===sequence.current)setRefreshing(false);
    }
  },[fetchPath]);
  const cancel=useCallback(()=>{abort.current?.abort();++sequence.current;},[]);
  useEffect(()=>{
    void load();
    return cancel;
  },[load,cancel]);

  return <div className="min-w-0 space-y-3" data-testid="admin-dagens-gjoremal">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{state.status==='ready'?`Oversikt hentet ${formatSystemHealthUpdatedAt(state.data.updatedAt)}`:state.status==='loading'?'Laster oversikten…':'Oppdatering utilgjengelig'}</p>
      <Button variant="outline" className="min-h-11 motion-reduce:transition-none" disabled={refreshing} onClick={()=>void load(state.status==='ready'?'refresh':'initial')}><RefreshCw className={cn('size-4',refreshing&&'animate-spin motion-reduce:animate-none')} aria-hidden/>Oppdater oversikt</Button>
    </div>
    {state.status==='ready'&&state.stale&&<p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="status" data-testid="admin-oversikt-stale-warning">Oppdatering feilet. Viser forrige data og kontrolltidspunkt.</p>}
    {state.status==='loading'&&<AdminOversiktLoadingSkeleton/>}
    {state.status==='error'&&<SurfaceCard padded={false} className="p-4"><p role="alert" className="text-sm text-destructive">Kunne ikke laste oversikten.</p><Button variant="outline" className="mt-3 min-h-11" disabled={refreshing} onClick={()=>void load()}>Prøv igjen</Button></SurfaceCard>}
    {state.status==='ready'&&<OverviewBento data={state.data}/>}
  </div>;
}
