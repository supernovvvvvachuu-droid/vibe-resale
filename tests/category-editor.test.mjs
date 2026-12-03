import test from 'node:test';
import assert from 'node:assert/strict';
import {creator,categoryIssueLink,categoryIssueTransfer} from '../js/creator.mjs';

const state={accessMode:'browse-only',favorites:[],mine:[],catalog:{categories:[{id:'grunge',name:'Grunge'}],quizzes:[],items:[],links:[],collections:[]}};

test('guests can propose a new vibe without registration or a fake submission endpoint',()=>{
  const html=creator(state,new URLSearchParams({type:'category'}));
  assert.match(html,/<form id="category-issue-form" data-kind="category">/);
  assert.match(html,/id="category-issue-transfer"/);
  for(const name of ['name','slug','description'])assert.ok(html.includes(`name="${name}"`));
  assert.match(html,/Предложить свой вайб/);
  assert.match(html,/Подготовить вайб к отправке/);
  assert.match(html,/Текст Issue будет публичным/);
  assert.match(html,/после ручной проверки/);
  assert.match(html,/Для отправки понадобится аккаунт GitHub/);
  assert.match(html,/Черновик не сохраняется автоматически/);
  assert.match(html,/href="#\/create\?type=category" aria-current="page">Новый вайб/);
  assert.match(html,/href="#\/create\?type=quiz"/);
  assert.doesNotMatch(html,/id="submission-form"|id="quiz-issue-form"|увидит только администратор|data-action="auth"|name="password"/);
});

test('category proposals retain the backend submission path outside GitHub Pages mode',()=>{
  const html=creator({...state,accessMode:'public'},new URLSearchParams({type:'category'}));
  assert.match(html,/<form id="submission-form" data-kind="category">/);
  assert.doesNotMatch(html,/id="category-issue-form"|id="category-issue-transfer"|Готовый тест отправляется через GitHub/);
});

test('a prepared vibe handoff escapes its text and sends only a title to GitHub',()=>{
  const name='Мой <вайб> & "настроение"?',body='Название\n</textarea><script>alert(1)</script><img src=x onerror=alert(1)>\nОписание';
  const url=new URL(categoryIssueLink(name,'test-owner/test-repo'));
  assert.equal(url.origin,'https://github.com');
  assert.equal(url.pathname,'/test-owner/test-repo/issues/new');
  assert.deepEqual([...url.searchParams],[['title','Вайб: '+name]]);
  const html=categoryIssueTransfer({name,body,repository:'test-owner/test-repo'});
  assert.match(html,/ещё не отправлен на проверку/);
  assert.match(html,/Нажми Create/);
  assert.match(html,/После ручного одобрения новый вайб/);
  assert.match(html,/data-action="copy-category-issue"/);
  assert.match(html,/id="category-issue-body" readonly/);
  assert.match(html,/target="_blank" rel="noopener noreferrer"/);
  assert.match(html,/&lt;\/textarea&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.equal((html.match(/<textarea\b/g)||[]).length,1);
  assert.equal((html.match(/<\/textarea>/g)||[]).length,1);
  assert.doesNotMatch(html,/<script\b|<img src=x|Отправлено на проверку|body=/);
});

test('vibe handoffs cannot change destination through a malformed repository',()=>{
  for(const repository of [undefined,'https://evil.test/owner/repo','owner/repo/extra','owner/repo?next=evil','owner\\repo','owner/repo#fragment','owner/repo" onclick="alert(1)','owner/.','owner/..']){
    assert.throws(()=>categoryIssueLink('Своя эстетика',repository),/репозиторий/);
    assert.throws(()=>categoryIssueTransfer({name:'Своя эстетика',body:'Описание',repository}),/репозиторий/);
  }
});
