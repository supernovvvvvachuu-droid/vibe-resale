import test from 'node:test';
import assert from 'node:assert/strict';
import {validateQuizData,quizIssueBody,parseQuizIssueBody} from '../js/quiz-data.mjs';
import {scoreQuiz} from '../js/core.mjs';

const categories=[{id:'grunge'},{id:'coquette'}];
function quiz(){return {
  title:'Какой у тебя вайб?',description:'Выбери образ, который подходит твоему настроению.',topic:'style',image:'./assets/grunge.jpg',categoryIds:['grunge'],
  results:[{id:'dark',title:'Тёмный гранж',description:'Клетка и несколько слоёв одежды для твоего образа.',categoryIds:['grunge']},{id:'soft',title:'Нежный образ',description:'Светлые оттенки и мягкие линии в твоём образе.',categoryIds:['coquette']}],
  questions:[1,2].map(number=>({id:'q'+number,text:'Какой образ нравится тебе сегодня?',answers:[{text:'Клетка и ботинки',resultId:'dark'},{text:'Ленты и кружево',resultId:'soft'}]})),
};}
const mutated=change=>{const value=quiz();change(value);return value;};

test('quiz bodies round-trip the exact readable summary and JSON',()=>{
  const value=quiz(),body=quizIssueBody(value);
  assert.deepEqual(parseQuizIssueBody(body,categories),value);
  assert.deepEqual(parseQuizIssueBody(body.replaceAll('\n','\r\n'),categories),value);
  for(const changed of [body.replace('Выбери образ','Скрытая подмена'),body+'\n',body.replace('"title":','"extra": true,\n  "title":'),body.replace('  "topic": "style",\n','')])assert.throws(()=>parseQuizIssueBody(changed,categories));
});

test('HTML and Markdown remain visible escaped text in moderator summaries',()=>{
  const value=mutated(data=>{data.description='<script>alert(1)</script> и [ссылка](https://example.test)';});
  const body=quizIssueBody(value),summary=body.split('### Данные теста для сайта')[0];
  assert.ok(summary.includes('&lt;script&gt;'));assert.ok(!summary.includes('<script>'));assert.ok(summary.includes('\\[ссылка\\]'));
  assert.deepEqual(parseQuizIssueBody(body,categories),value);
});

test('strict quiz schema rejects unknown fields, invalid references and duplicate IDs',()=>{
  for(const change of [
    data=>{data.unknown='x';},data=>{data.results[0].unknown='x';},data=>{data.questions[0].unknown='x';},data=>{data.questions[0].answers[0].unknown='x';},
    data=>{data.questions[0].answers[0].resultId='missing';},data=>{data.results[1].id='dark';},data=>{data.questions[1].id='q1';},
    data=>{data.categoryIds=[];},data=>{data.categoryIds=['unknown'];},data=>{data.results[0].categoryIds=['unknown'];},data=>{data.categoryIds=['grunge','grunge'];},
    data=>{data.questions[0].answers=[];},data=>{data.questions=[];},data=>{data.results=[];},data=>{data.topic='unknown';},
  ])assert.throws(()=>validateQuizData(mutated(change),categories));
});

test('unsafe images and controls cannot enter a published quiz',()=>{
  for(const image of ['javascript:alert(1)','data:image/svg+xml,<svg onload=alert(1)>','https://evil.test/picture.jpg','./assets/grunge.jpg?redirect=x','./assets/../assets/grunge.jpg','./assets/goth.svg','./assets/missing.jpg','" onerror="alert(1)'])assert.throws(()=>validateQuizData({...quiz(),image},categories),image);
  for(const control of ['\u0000','\u0009','\u000b','\u000d','\u007f','\u200b','\u202e']){
    for(const title of [control+quiz().title,quiz().title+control])assert.throws(()=>validateQuizData({...quiz(),title},categories));
    assert.throws(()=>validateQuizData({...quiz(),description:quiz().description+control},categories));
  }
  assert.throws(()=>validateQuizData({...quiz(),title:'\n'+quiz().title},categories));
});

test('sparse arrays cannot bypass required categories, results, questions or answers',()=>{
  for(const change of [data=>{data.categoryIds=Array(1);},data=>{delete data.results[1];},data=>{delete data.questions[1];},data=>{delete data.questions[0].answers[1];}])assert.throws(()=>validateQuizData(mutated(change),categories));
});

test('result reachability accounts for every question and first-result tie precedence',()=>{
  const valid=validateQuizData(quiz(),categories);
  assert.equal(scoreQuiz(valid,[0,1]).id,'dark');assert.equal(scoreQuiz(valid,[1,1]).id,'soft');
  // Merely giving each result one answer does not make the later result winnable.
  const tied=mutated(data=>{data.questions[1].answers=[{text:'Первый вариант',resultId:'dark'},{text:'Другой вариант',resultId:'dark'}];});
  assert.throws(()=>validateQuizData(tied,categories),/невозможно получить/);
  const three=mutated(data=>{
    data.results.push({id:'third',title:'Третий образ',description:'Ещё один вариант образа с мягкими линиями.',categoryIds:['coquette']});
    const choices=[['dark','soft'],['dark','third'],['soft','third'],['dark','soft','third']];
    data.questions=choices.map((ids,index)=>({id:'q'+index,text:'Какой образ выбрать сегодня?',answers:ids.map(id=>({text:'Выбираю '+id,resultId:id}))}));
  });
  assert.doesNotThrow(()=>validateQuizData(three,categories));
});
