import test from 'node:test';
import assert from 'node:assert/strict';
import {approvalLabel} from '../js/approval.mjs';
import {categoryIssueBody} from '../js/category-data.mjs';
import {readUserCategory,resolveUserCategories} from '../js/user-categories.mjs';

const repository='supernovvvvvachuu-droid/vibe-resale';
const base=[{id:'grunge',name:'Grunge',description:'Исходный стиль сайта.'}];
const data=()=>({name:'Fairy grunge',slug:'fairy-grunge',description:'Многослойные природные оттенки, фактурные ткани и винтажные украшения.'});
async function approved(number=23,input=data()){
  const issue={number,title:'Вайб: '+input.name,body:categoryIssueBody(input),state:'open',labels:['approved']};
  issue.labels.push(await approvalLabel(issue,repository));
  return issue;
}

test('only an exact manually approved category version becomes a catalogue category',async()=>{
  const issue=await approved(),expected={id:'fairy-grunge',name:data().name,description:data().description,kind:'category',sourceIssue:23};
  assert.deepEqual(await readUserCategory(issue,base,repository),expected);
  for(const changed of [
    {...issue,labels:[]},{...issue,labels:['approved']},{...issue,state:'closed'},
    {...issue,title:issue.title+'!'}, {...issue,body:issue.body+' '}, {...issue,number:24},
    {...issue,pull_request:{}},{...issue,number:-1},null,[],
  ])assert.equal(await readUserCategory(changed,base,repository),null);
  assert.equal(await readUserCategory(issue,base,'someone/other'),null);
});

test('review proof never permits invalid category schemas or a misleading Issue title',async()=>{
  const issue=await approved();
  for(const changed of [
    {...issue,title:'Вайб: Другое название'},
    {...issue,body:issue.body.replace('fairy-grunge','javascript:alert(1)')},
    {...issue,body:'Произвольный HTML вместо проверяемой заявки.'},
  ]){
    changed.labels=['approved',await approvalLabel(changed,repository)];
    assert.equal(await readUserCategory(changed,base,repository),null);
  }
});

test('category resolution is deterministic across pages and cannot replace built-in categories',async()=>{
  const older=await approved(2),newer=await approved(80,{...data(),description:'Другое описание для повторяющегося идентификатора вайба.'});
  const duplicateName=await approved(4,{...data(),name:' FAIRY GRUNGE ',slug:'other-fairy'});
  // The canonical generator normalizes surrounding whitespace; title follows it.
  duplicateName.title='Вайб: FAIRY GRUNGE';duplicateName.labels=['approved',await approvalLabel(duplicateName,repository)];
  const builtIn=await approved(1,{name:'Другой грандж',slug:'grunge',description:'Описание попытки заменить встроенный стиль сайта.'});
  const unapproved={...await approved(3,{...data(),slug:'unreviewed'}),labels:['approved']};
  const first=await resolveUserCategories([newer,unapproved,duplicateName,builtIn,older,older],base,repository);
  const second=await resolveUserCategories([older,builtIn,duplicateName,unapproved,newer],base,repository);
  assert.deepEqual(first,second);assert.equal(first.length,1);assert.equal(first[0].sourceIssue,2);
  assert.deepEqual(await resolveUserCategories([older],base,repository,{excludeIssue:2}),[]);
});

test('an edited or revoked category is excluded before validating dependent content',async()=>{
  const issue=await approved();
  assert.equal((await resolveUserCategories([issue],base,repository)).length,1);
  assert.deepEqual(await resolveUserCategories([{...issue,body:issue.body+'\n'}],base,repository),[]);
  assert.deepEqual(await resolveUserCategories([{...issue,labels:[]}],base,repository),[]);
  await assert.rejects(resolveUserCategories({},base,repository),TypeError);
});
