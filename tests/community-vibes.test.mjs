import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {communityContent} from '../js/listings.mjs';
import {api} from '../js/api.mjs';
import {categoryIssueBody} from '../js/category-data.mjs';
import {quizIssueBody} from '../js/quiz-data.mjs';
import {approvalLabel} from '../js/approval.mjs';
import {catalog,vibes} from '../js/views.mjs';

const base=[{id:'grunge',name:'Grunge',description:'Клетка и многослойность.'}];
const data={name:'Fairy grunge',slug:'fairy-grunge',description:'Природные оттенки, фактурные ткани и многослойные образы.'};
const category=()=>({number:11,state:'open',title:'Вайб: '+data.name,body:categoryIssueBody(data)});
const approve=async issue=>({...issue,labels:['approved',await approvalLabel(issue)]});
const listing=()=>({number:12,state:'open',title:'Продам: Юбка с кружевом',body:'### Цена\n\n1000\n\n### Фото\n\nhttps://github.com/user-attachments/assets/11111111-2222-4333-8444-555555555555\n\n### Объявление или контакт\n\nhttps://www.avito.ru/moskva/yubka_123\n\n### Вайб\n\nfairy-grunge'});
const quiz=()=>({number:13,state:'open',title:'Тест: Какое настроение ближе?',body:quizIssueBody({title:'Какое настроение ближе?',description:'Выбери фактуры и цвета своего будущего образа.',topic:'style',image:'./assets/grunge.jpg',categoryIds:[data.slug],results:['soft','dark'].map(id=>({id,title:'Образ '+id,description:'Природные оттенки и мягкая многослойность в образе.',categoryIds:[data.slug]})),questions:[1,2].map(n=>({id:'q'+n,text:'Какую фактуру ты выберешь?',answers:[{text:'Кружево',resultId:'soft'},{text:'Деним',resultId:'dark'}]}))})});

test('a later-page approved vibe is available to its listings and quizzes in one bounded load',async()=>{
  const original=globalThis.fetch,style=await approve(category()),item=await approve(listing()),userQuiz=await approve(quiz());
  try{
    let calls=0;
    globalThis.fetch=async()=>({ok:true,json:async()=>++calls===1?[item,userQuiz,...Array(98).fill(null)]:[style]});
    const result=await communityContent(base);
    assert.equal(calls,2);assert.equal(result.categories.length,1);assert.equal(result.categories[0].id,data.slug);
    assert.deepEqual(result.items.map(item=>item.id),['seller-12']);assert.deepEqual(result.quizzes.map(item=>item.id),['userquiz-13']);
  }finally{globalThis.fetch=original;}
});

test('unapproved, edited or closed vibes cannot authorize dependent publications',async()=>{
  const original=globalThis.fetch,style=await approve(category()),item=await approve(listing()),userQuiz=await approve(quiz());
  try{
    for(const invalid of [category(),{...style,body:style.body+'\n'},{...style,state:'closed'},{...style,labels:['approved']}]){
      globalThis.fetch=async()=>({ok:true,json:async()=>[item,userQuiz,invalid]});
      const result=await communityContent(base);
      assert.deepEqual(result.categories,[]);assert.deepEqual(result.items,[]);assert.deepEqual(result.quizzes,[]);
    }
  }finally{globalThis.fetch=original;}
});

test('catalog API merges approved user vibes into the same style choices as original categories',async()=>{
  const original=globalThis.fetch,source=JSON.parse(await readFile(new URL('../catalog.json',import.meta.url))),style=await approve(category());
  try{
    globalThis.fetch=async url=>({ok:true,json:async()=>url==='./catalog.json'?structuredClone(source):[style]});
    const result=await api('/catalog');
    assert.equal(result.categories.length,source.categories.length+1);
    assert.equal(result.categories.at(-1).id,data.slug);
    assert.equal(result.items.length,source.items.length);
  }finally{globalThis.fetch=original;}
});

test('vibe navigation describes the selected style and counts only real items',()=>{
  const state={accessMode:'browse-only',favorites:[],catalog:{categories:base,items:[{id:'demo',categoryIds:['grunge'],demo:true}],quizzes:[],links:[],collections:[]}};
  const page=catalog(state,new URLSearchParams({category:'grunge'}));
  assert.match(page,/<h1>Вещи в стиле Grunge<\/h1>/);
  assert.match(page,/Пока нет вещей в стиле Grunge/);
  const index=vibes(state);
  assert.match(index,/0 вещей · Смотреть/);
  assert.match(index,/href="#\/create\?type=category">Предложить вайб/);
});
