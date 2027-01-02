import assert from 'node:assert/strict';
import { test } from 'node:test';
import { includeStudioDraftTarget, pickStudioDraftId, readStudioDraftTarget, studioDraftEntryKey } from './draft-entry';

type Draft = { id: string; workflowStatus: 'draft' | 'godkjent' | 'til_godkjenning' | 'avvist' | 'arkivert' };
const first: Draft = { id: '11111111-1111-4111-8111-111111111111', workflowStatus: 'draft' as const };
const next: Draft = { id: '22222222-2222-4222-8222-222222222222', workflowStatus: 'godkjent' as const };
const older: Draft = { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', workflowStatus: 'til_godkjenning' as const };

test('no target keeps ordinary first row; explicit links select only a verified exact draft', () => {
  assert.equal(readStudioDraftTarget(undefined), null);
  assert.equal(readStudioDraftTarget(['']), '');
  assert.equal(readStudioDraftTarget([first.id,next.id]), '');
  assert.equal(readStudioDraftTarget('not-an-id'), '');
  assert.equal(readStudioDraftTarget('  '+older.id.toUpperCase()+'  '),older.id);
  assert.equal(pickStudioDraftId([first,next],null),first.id);
  assert.equal(pickStudioDraftId([first,next],next.id),next.id);
  assert.equal(pickStudioDraftId([first,next],older.id),null);
  assert.equal(pickStudioDraftId([first,next],''),null);
  assert.equal(pickStudioDraftId([first,{...next,workflowStatus:'arkivert'}],next.id),null);
  assert.equal(pickStudioDraftId([first,{...next,workflowStatus:'avvist'}],next.id),null);
  assert.notEqual(studioDraftEntryKey('some',next.id,true),studioDraftEntryKey('some',first.id,true));
  assert.notEqual(studioDraftEntryKey('some',next.id,true),studioDraftEntryKey('nyhetsbrev',next.id,true));
  assert.equal(studioDraftEntryKey('some',null,false),'studio');
  assert.notEqual(studioDraftEntryKey('some',next.id,true), studioDraftEntryKey('some',next.id,false));
});

test('exact target outside the bounded list is added by one read; missing, invalid and archived do not fall back', async () => {
  const list = [first,next];
  let calls=0;
  const lookup = async (id:string) => { calls++; assert.equal(id,older.id); return {draft:older}; };
  assert.equal(await includeStudioDraftTarget(list,null,lookup),list);
  assert.equal(await includeStudioDraftTarget(list,'',lookup),list);
  assert.equal(await includeStudioDraftTarget(list,next.id,lookup),list);
  assert.equal(calls,0);
  const resolved=await includeStudioDraftTarget(list,older.id,lookup);
  assert.equal(calls,1);
  assert.deepEqual(resolved,[first,next,older]);
  assert.equal(pickStudioDraftId(resolved,older.id),older.id);
  for (const invalid of [null,{...older,workflowStatus:'arkivert' as const},{...older,workflowStatus:'avvist' as const},first]) {
    const result=await includeStudioDraftTarget(list,older.id,async()=>({draft:invalid}));
    assert.deepEqual(result,list);
    assert.equal(pickStudioDraftId(result,older.id),null);
  }
  assert.deepEqual(await includeStudioDraftTarget(list,older.id,async()=>{throw Error('unavailable')}),list);
});
