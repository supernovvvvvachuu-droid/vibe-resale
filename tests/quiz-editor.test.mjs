import test from 'node:test';
import assert from 'node:assert/strict';
import { creator, quizIssueLink, quizIssueTransfer } from '../js/creator.mjs';
import { header, footer } from '../js/components.mjs';

const state={accessMode:'browse-only',favorites:[],mine:[],catalog:{categories:[{id:'grunge',name:'Гранж'},{id:'coquette',name:'Кокетка'}],quizzes:[],items:[],links:[],collections:[]}};

test('guests get the working quiz builder and accurate public GitHub instructions',()=>{
  for(const type of ['quiz','item','category','link']){
    const html=creator(state,new URLSearchParams({type}));
    assert.match(html,/<form id="quiz-issue-form" data-kind="quiz">/);
    assert.match(html,/Для работы в редакторе регистрация не нужна/);
    assert.match(html,/Для отправки понадобится аккаунт GitHub/);
    assert.match(html,/Текст Issue будет публичным/);
    assert.match(html,/Черновик не сохраняется автоматически/);
    assert.doesNotMatch(html,/увидит только администратор|личном кабинете|id="submission-form"|data-action="auth"|name="externalUrl"/);
    assert.equal((html.match(/class="builder-result"/g)||[]).length,3);
    assert.equal((html.match(/class="builder-question"/g)||[]).length,2);
    assert.equal((html.match(/class="form-row builder-answer"/g)||[]).length,6);
    for(const name of ['q0-text','q1-text','q0-a0-text','q1-a2-result','r0-title','r2-category','topic'])assert.ok(html.includes(`name="${name}"`),name);
  }
});

test('guest navigation exposes creation without an authentication action',()=>{
  const nav=header(state,'/create'),bottom=footer(state);
  assert.match(nav,/<a href="#\/create\?type=quiz" class="active" aria-current="page">Создать тест<\/a>/);
  assert.match(bottom,/href="#\/create\?type=quiz">Создать тест/);
  assert.doesNotMatch(nav,/data-action="auth"|href="#\/account"/);
});

test('catalog labels are escaped inside the guest builder',()=>{
  const html=creator({...state,catalog:{...state.catalog,categories:[{id:'grunge',name:'<img src=x onerror=alert(1)>'}]}},new URLSearchParams());
  assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html,/<img src=x|onerror="/);
});

test('prepared quiz transfer keeps data in the page and sends only a title in its GitHub URL',()=>{
  const title='Плейлист: <ночь> & "утро"?',body='### Данные\n</textarea><script>alert(1)</script>\n```json\n{"x":"&"}\n```';
  const url=new URL(quizIssueLink(title,'test-owner/test-repo'));
  assert.equal(url.origin,'https://github.com');
  assert.equal(url.pathname,'/test-owner/test-repo/issues/new');
  assert.deepEqual([...url.searchParams],[['title','Тест: '+title]]);
  const html=quizIssueTransfer({title,body,repository:'test-owner/test-repo'});
  assert.match(html,/ещё не отправлен на проверку/);
  assert.match(html,/Нажми Create/);
  assert.match(html,/target="_blank" rel="noopener noreferrer"/);
  assert.match(html,/id="quiz-issue-body" readonly/);
  assert.match(html,/&lt;\/textarea&gt;&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.equal((html.match(/<textarea\b/g)||[]).length,1);
  assert.equal((html.match(/<\/textarea>/g)||[]).length,1);
  assert.doesNotMatch(html,/<script\b|Отправлено на проверку|body=/);
});

test('quiz handoff rejects a repository address that could escape the GitHub destination',()=>{
  for(const repository of [undefined,'https://evil.test/owner/repo','owner/repo/extra','owner/repo?next=evil','owner\\repo','owner/repo#fragment','owner/repo" onclick="alert(1)'])assert.throws(()=>quizIssueLink('Тест',repository),/репозиторий/);
});
