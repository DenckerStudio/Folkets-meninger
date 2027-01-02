import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publicCountyChartRows } from './county-result-chart';
import type { PollFylkeTotals } from './types';

const row: PollFylkeTotals={code:'03',name:'Oslo',ja:3,nei:1,blank:1,total:5,sufficientData:true};
test('county chart transports only authorized valid aggregates, never hidden or undersized data',()=>{
  const hidden:PollFylkeTotals={...row,code:'32',name:'Akershus',ja:0,nei:2,blank:0,total:2,sufficientData:false};
  const rows=[row,hidden,{...row,code:'50',hiddenUntilVote:true},{...row,code:'34',ja:null},{...row,code:'55',total:4,sufficientData:true},{...row,code:'56',ja:6},{...row,code:'9999',name:'Ukjent kommune'},{...row,code:'11',name:'Avvikende fylkesnavn'}];
  assert.deepEqual(publicCountyChartRows(rows,true),[]);
  assert.deepEqual(publicCountyChartRows(rows,false),[{code:'03',name:'Oslo',totals:{ja:3,nei:1,blank:1,total:5}}]);
  assert.deepEqual(publicCountyChartRows([row,row],false),[]);
  assert.doesNotMatch(JSON.stringify(publicCountyChartRows(rows,false)),/Akershus/);
});
