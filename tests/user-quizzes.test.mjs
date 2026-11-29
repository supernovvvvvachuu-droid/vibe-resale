import test from 'node:test';
import assert from 'node:assert/strict';
import {readUserQuiz} from '../js/user-quizzes.mjs';
import {communityContent,sellerItems} from '../js/listings.mjs';
import {quizIssueBody} from '../js/quiz-data.mjs';
import {approvalLabel} from '../js/approval.mjs';

const categories=[{id:'grunge',name:'Гранж'}];
function quizData(){return {
  title:'Какой у тебя гранж?',description:'Выбери любимые детали своего повседневного образа.',topic:'style',image:'./assets/grunge.jpg',categoryIds:['grunge'],
  results:[{id:'dark',title:'Тёмный образ',description:'Тёмные оттенки и многослойность подходят тебе.',categoryIds:['grunge']},{id:'soft',title:'Мягкий образ',description:'Спокойные оттенки и уютные ткани подходят тебе.',categoryIds:['grunge']}],
  questions:[1,2].map(number=>({id:'q'+number,text:'Какой образ подходит тебе сегодня?',answers:[{text:'Тёмный',resultId:'dark'},{text:'Светлый',resultId:'soft'}]})),
};}
const quiz=()=>({number:19,state:'open',title:'Тест: '+quizData().title,body:quizIssueBody(quizData())});
const approved=async(issue,repository)=>({...issue,labels:['approved',await approvalLabel(issue,repository)]});
const listing=()=>({number:20,state:'open',title:'Продам: Куртка',body:'### Цена\n\n1000\n\n### Фото\n\nhttps://github.com/user-attachments/assets/11111111-2222-4333-8444-555555555555\n\n### Объявление или контакт\n\nhttps://www.avito.ru/moskva/kurtka_123\n\n### Вайб\n\ngrunge'});

test('a quiz requires approved plus a receipt for its exact issue and repository',async()=>{
  const issue=quiz(),reviewed=await approved(issue);
  assert.deepEqual(await readUserQuiz(reviewed,categories),{id:'userquiz-19',kind:'quiz',...quizData()});
  for(const candidate of [issue,{...issue,labels:['approved']},{...issue,labels:[await approvalLabel(issue)]},{...reviewed,body:issue.body+'\n'},{...reviewed,title:'Тест: Подмена названия'},{...reviewed,number:21},{...reviewed,state:'closed'},{...reviewed,pull_request:{}}])assert.equal(await readUserQuiz(candidate,categories),null);
  assert.equal(await readUserQuiz(reviewed,categories,'another/repository'),null);
  assert.equal(await readUserQuiz(await approved({...issue,title:'Тест: Подмена названия'}),categories),null);
});

test('reviewed malformed quizzes cannot be published',async()=>{
  const issue=quiz();
  for(const body of [issue.body.replace('Выбери любимые','Изменили только видимый текст'),issue.body.replace('"resultId": "dark"','"resultId": "missing"'),issue.body.replace('"topic": "style"','"topic": "unknown"'),issue.body.replace('"image": "./assets/grunge.jpg"','"image": "javascript:alert(1)"')])assert.equal(await readUserQuiz(await approved({...issue,body}),categories),null);
  assert.equal(await readUserQuiz(await approved(issue),[]),null);
  for(const value of [null,[],{},42,{...issue,title:42},{...issue,body:{}},{...issue,number:'19'}])assert.equal(await readUserQuiz(value,categories),null);
});

test('one approved Issues request supplies both quizzes and listings and deduplicates each type',async()=>{
  const original=globalThis.fetch,reviewedQuiz=await approved(quiz()),reviewedListing=await approved(listing());
  try{
    let calls=0;
    globalThis.fetch=async(url,options)=>{
      calls++;const address=new URL(url);assert.equal(address.searchParams.get('labels'),'approved');assert.equal(address.searchParams.get('page'),'1');
      assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');assert.equal(options.referrerPolicy,'no-referrer');
      return {ok:true,json:async()=>[reviewedQuiz,reviewedListing,reviewedQuiz,reviewedListing,quiz(),null,{title:'Неподдерживаемая заявка'}]};
    };
    const content=await communityContent(categories);
    assert.equal(calls,1);assert.deepEqual(content.items.map(item=>item.id),['seller-20']);assert.deepEqual(content.quizzes.map(item=>item.id),['userquiz-19']);
  }finally{globalThis.fetch=original;}
});

test('pagination preserves approved quizzes on later failure and seller wrapper keeps its warning',async()=>{
  const original=globalThis.fetch,reviewed=await approved(quiz());
  try{
    let calls=0;globalThis.fetch=async()=>++calls===1?{ok:true,json:async()=>Array(100).fill(reviewed)}:{ok:false};
    const content=await communityContent(categories);assert.equal(calls,2);assert.equal(content.quizzes.length,1);assert.equal(content.items.length,0);assert.match(content.warning,/Часть/);
    calls=0;const sellers=await sellerItems(categories);assert.equal(sellers.length,0);assert.match(sellers.warning,/Часть/);
  }finally{globalThis.fetch=original;}
});
