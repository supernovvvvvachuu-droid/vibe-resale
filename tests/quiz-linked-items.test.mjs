import test from 'node:test';
import assert from 'node:assert/strict';
import { resultItems } from '../js/core.mjs';

const make=()=>({items:[{id:'grunge-shirt',categoryIds:['grunge']},{id:'ribbon',categoryIds:['coquette']}],links:[],quizzes:[{id:'userquiz-19',results:[{id:'r1',categoryIds:['grunge']},{id:'r2',categoryIds:['coquette']}]}]});
test('a user-created quiz result finds clothing in its chosen style',()=>{
  const catalogue=make();
  assert.deepEqual(resultItems(catalogue,'userquiz-19','r1').map(x=>x.id),['grunge-shirt']);
  assert.deepEqual(resultItems(catalogue,'userquiz-19','r2').map(x=>x.id),['ribbon']);
});
test('an explicit attachment cannot bypass matching the result style',()=>{
  const catalogue=make();catalogue.links=[{quizId:'userquiz-19',resultId:'r1',itemId:'ribbon'}];
  assert.deepEqual(resultItems(catalogue,'userquiz-19','r1').map(x=>x.id),['grunge-shirt']);
});
test('existing quizzes and missing results are not given unrelated recommendations',()=>{
  const catalogue=make();
  for(const [quizId,resultId] of [['find-your-vibe','r1'],['userquiz-19','missing'],[undefined,'r1']])assert.deepEqual(resultItems(catalogue,quizId,resultId),[]);
});
