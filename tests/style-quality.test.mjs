import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {catalogueQuality,hasValidStyle,listingStyleFromBody} from '../js/style-policy.mjs';
import {resultItems,filterItems} from '../js/core.mjs';
const catalogue=JSON.parse(await readFile(new URL('../catalog.json',import.meta.url),'utf8'));

test('every real product has a valid style and an owner-confirmed price below the budget limit',()=>{
  const report=catalogueQuality(catalogue);
  assert.equal(report.inventory,16);assert.equal(report.demoItems,8);
  assert.equal(report.styleCoveragePercent,100);assert.equal(report.affordablePercent,100);
  assert.equal(report.unconfirmedPrices,0);assert.equal(report.styleCoveragePass,true);assert.equal(report.budgetPass,true);
});
test('demo records and unconfirmed prices cannot inflate the budget or coverage figures',()=>{
  const data={categories:[{id:'grunge'}],items:[{categoryIds:['grunge'],price:null},{categoryIds:[],price:200},{categoryIds:['grunge'],price:100,demo:true}]};
  const report=catalogueQuality(data);
  assert.equal(report.inventory,2);assert.equal(report.styleCoveragePercent,50);assert.equal(report.affordablePercent,50);assert.equal(report.unconfirmedPrices,1);
  assert.equal(hasValidStyle({categoryIds:['unknown']},data.categories),false);
});
test('every quiz recommendation matches a result style and excludes demonstration objects',()=>{
  for(const quiz of catalogue.quizzes)for(const result of quiz.results){
    for(const item of resultItems(catalogue,quiz.id,result.id)){
      assert.notEqual(item.demo,true);assert.ok(item.categoryIds.some(id=>result.categoryIds.includes(id)));
    }
  }
});
test('style filtering never substitutes an unrelated category when there is no matching inventory',()=>{
  const items=catalogue.items.filter(item=>!item.demo);
  for(const category of catalogue.categories)for(const item of filterItems(items,{category:category.id}))assert.ok(item.categoryIds.includes(category.id));
  assert.deepEqual(filterItems(items,{category:'no-such-style'}),[]);
});
test('a listing must state exactly one known style field before it can be approved',()=>{
  const cats=[{id:'grunge',name:'Grunge'}];
  assert.equal(listingStyleFromBody('### Вайб\n\ngrunge',cats),'grunge');
  assert.equal(listingStyleFromBody('### Вайб\n\nGrunge',cats),'grunge');
  for(const body of ['','### Вайб\n\n','### Вайб\n\ninvented','### Вайб\n\ngrunge\n\n### Вайб\n\ngrunge'])assert.equal(listingStyleFromBody(body,cats),null);
});
