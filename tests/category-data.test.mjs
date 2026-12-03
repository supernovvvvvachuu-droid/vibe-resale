import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCategoryData,categoryIssueBody,parseCategoryIssueBody} from '../js/category-data.mjs';

const category=()=>({name:'Fairy grunge',slug:'fairy-grunge',description:'Многослойные образы, мягкий трикотаж и лесные оттенки.'});
const known=[{id:'grunge',name:'Grunge'},{id:'y2k',name:'Y2K'},{id:'dark-academia',name:'Dark Academia'}];

test('category bodies round-trip the exact visible words and canonical JSON',()=>{
  const value=category(),body=categoryIssueBody(value);
  assert.deepEqual(parseCategoryIssueBody(body,known),value);
  assert.deepEqual(parseCategoryIssueBody(body.replaceAll('\n','\r\n'),known),value);
  const normalized=validateCategoryData({...value,name:'  Fairy grunge  ',slug:' FAIRY-GRUNGE ',description:'  '+value.description+'  '},known);
  assert.deepEqual(normalized,value);
  assert.deepEqual(parseCategoryIssueBody(categoryIssueBody(normalized),known),value);
});

test('category schema rejects unknown fields, missing keys and non-string values',()=>{
  for(const input of [null,[],true,'category',{},Object.assign(Object.create({name:'Inherited'}),category()),{...category(),html:'<b>hidden</b>'},{...category(),icon:'x'},{...category(),color:'red'},{...category(),externalUrl:'https://example.test'}, {...category(),slug:123},{...category(),name:null},{...category(),description:[]}, {...category(),[Symbol('extra')]:true}])assert.throws(()=>validateCategoryData(input,known));
  for(const key of ['name','slug','description']){
    const input=category();delete input[key];assert.throws(()=>validateCategoryData(input,known));
  }
  assert.throws(()=>validateCategoryData(category(),null));
  const nullPrototype=Object.assign(Object.create(null),category());
  assert.deepEqual(validateCategoryData(nullPrototype,known),category());
});

test('category slugs cannot contain paths, script syntax or ambiguous characters',()=>{
  for(const slug of ['a','x'.repeat(31),'1fairy','-fairy','fairy_grunge','fairy/grunge','../fairy','fairy?x=1','fairy#x','fairy%2fgrunge','fairy.grunge','фэйри','ｆａｉｒｙ','constructor','prototype','__proto__','https://evil.test','" onload="x'])assert.throws(()=>validateCategoryData({...category(),slug},known),slug);
  for(const slug of ['fg','fairy2','fairy-grunge'])assert.equal(validateCategoryData({...category(),slug},known).slug,slug);
});

test('existing category names and slugs cannot be shadowed by case or Unicode variants',()=>{
  for(const data of [{...category(),slug:'GRUNGE'},{...category(),name:' grunge '},{...category(),name:'Ｇｒｕｎｇｅ'},{...category(),name:'Dark   Academia'},{...category(),name:'Ｙ２Ｋ'}])assert.throws(()=>validateCategoryData(data,known),/уже существует/);
  assert.throws(()=>validateCategoryData({...category(),slug:'grunge'},['grunge']),/уже существует/);
  assert.throws(()=>validateCategoryData({...category(),slug:'fairy-grunge'},[{slug:'fairy-grunge',name:'Different name'}]),/уже существует/);
  assert.deepEqual(validateCategoryData(category(),known),category());
});

test('category lengths and controls are checked before trimming',()=>{
  for(const input of [{...category(),name:'ab'},{...category(),name:'x'.repeat(51)},{...category(),description:'too short'},{...category(),description:'x'.repeat(501)}])assert.throws(()=>validateCategoryData(input,known));
  for(const control of ['\u0000','\u0009','\u000b','\u000d','\u007f','\u0085','\u200b','\u202e','\ud800'])for(const key of ['name','slug','description']){
    for(const input of [{...category(),[key]:control+category()[key]},{...category(),[key]:category()[key]+control}])assert.throws(()=>validateCategoryData(input,known));
  }
  assert.throws(()=>validateCategoryData({...category(),name:'\n'+category().name},known));
  assert.throws(()=>validateCategoryData({...category(),slug:category().slug+'\n'},known));
  const multiline={...category(),description:'Слой за слоем.\r\nМягкие оттенки и трикотаж.'};
  assert.equal(validateCategoryData(multiline,known).description,'Слой за слоем.\nМягкие оттенки и трикотаж.');
});

test('HTML and Markdown in category text stay literal in the moderator summary',()=>{
  const value={...category(),name:'<b>Fairy</b>',description:'<script>alert(1)</script> и [ссылка](https://example.test)'};
  const body=categoryIssueBody(value),summary=body.split('### Данные вайба для сайта')[0];
  assert.ok(summary.includes('&lt;script&gt;'));assert.ok(!summary.includes('<script>'));assert.ok(summary.includes('\\[ссылка\\]'));
  assert.deepEqual(parseCategoryIssueBody(body,known),value);
});

test('a malformed or misleading category body cannot pass canonical parsing',()=>{
  const value=category(),body=categoryIssueBody(value);
  for(const changed of [null,17,'x'.repeat(8193),body+'\n',body.replace('Многослойные образы','Подменённое описание'),body.replace('"name":','"extra": true,\n  "name":'),body.replace('"name":','"name": "Misleading",\n  "name":'),body.replace('fairy-grunge','different-slug'),body.slice(0,-5),body.replace('"slug": "fairy-grunge",\n','')])assert.throws(()=>parseCategoryIssueBody(changed,known));
  assert.throws(()=>parseCategoryIssueBody(body,[{id:'fairy-grunge',name:'Existing'}]),/уже существует/);
});
