import {safeImagePath} from './core.mjs?v=20261129-1';

const MAX_BODY=65536;
const MARKER='\n### Данные теста для сайта\n<!-- vibe-resale-quiz:v1 -->\n```json\n';
const END='\n```\n';
const SLUG=/^[a-z][a-z0-9-]{0,29}$/;
const ID=/^[a-z][a-z0-9_-]{0,39}$/;
const bad=message=>{throw new Error(message);};
function object(value,keys,label,optional=[]) {
  if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))bad(`${label}: нужны корректные поля.`);
  if(Object.keys(value).some(key=>!keys.includes(key))||keys.some(key=>!optional.includes(key)&&!Object.hasOwn(value,key)))bad(`${label}: неизвестные или пропущенные поля.`);
}
function plain(value,label,min,max,{multiline=false}={}) {
  if(typeof value!=='string')bad(`${label}: укажи текст.`);
  const normalized=value.replaceAll('\r\n','\n'),text=normalized.trim();
  if(text.length<min||text.length>max||/[\p{Cf}\u0000-\u0009\u000b-\u001f\u007f]/u.test(normalized)||(!multiline&&/\n/.test(normalized)))bad(`${label}: от ${min} до ${max} символов без скрытых управляющих знаков.`);
  return text;
}
const dense=value=>Array.isArray(value)&&Array.from({length:value.length},(_,index)=>Object.hasOwn(value,index)).every(Boolean);
function identifiers(value,label,{min=1,max=6,pattern=SLUG,known}={}) {
  if(!Array.isArray(value)||value.length<min||value.length>max||!dense(value))bad(`${label}: выбери от ${min} до ${max}.`);
  if(value.some(id=>typeof id!=='string'||!pattern.test(id))||new Set(value).size!==value.length)bad(`${label}: некорректные или повторяющиеся значения.`);
  if(known&&value.some(id=>!known.has(id)))bad(`${label}: выбери существующий вайб.`);
  return [...value];
}
function reachable(results,questions,target) {
  const possible=questions.map(question=>new Set(question.answers.map(answer=>answer.resultId)));
  const targetId=results[target].id,score=possible.filter(answers=>answers.has(targetId)).length;
  const rest=possible.filter(answers=>!answers.has(targetId));
  const slots=[];
  results.forEach((result,index)=>{
    if(index===target)return;
    const capacity=Math.max(0,score-(index<target?1:0));
    for(let n=0;n<capacity;n++)slots.push(result.id);
  });
  const assigned=new Array(slots.length).fill(-1);
  const place=(question,seen)=>{
    for(let slot=0;slot<slots.length;slot++){
      if(seen.has(slot)||!rest[question].has(slots[slot]))continue;
      seen.add(slot);
      if(assigned[slot]===-1||place(assigned[slot],seen)){assigned[slot]=question;return true;}
    }
    return false;
  };
  return rest.every((_,question)=>place(question,new Set()));
}

export function validateQuizData(input,categories) {
  object(input,['title','description','topic','image','categoryIds','results','questions'],'Тест',['topic']);
  const known=categories===undefined?undefined:new Set((Array.isArray(categories)?categories:[]).map(category=>typeof category==='string'?category:category?.id).filter(id=>typeof id==='string'));
  const title=plain(input.title,'Название теста',3,100),description=plain(input.description,'Описание',10,2000,{multiline:true});
  const topic=input.topic??'style';
  if(!['style','music','kpop'].includes(topic))bad('Выбери тему: стиль, музыка или K-pop.');
  if(typeof input.image!=='string')bad('Выбери безопасную обложку теста.');
  const image=safeImagePath(input.image);
  if(image!==input.image&&image!==input.image.replace(/^\/assets\//,'./assets/'))bad('Выбери безопасную обложку теста.');
  const categoryIds=identifiers(input.categoryIds,'Вайбы теста',{known});
  if(!Array.isArray(input.results)||input.results.length<2||input.results.length>8||!dense(input.results))bad('Нужно от 2 до 8 результатов.');
  const resultIds=new Set();
  const results=input.results.map((result,index)=>{
    object(result,['id','title','description','categoryIds'],`Результат ${index+1}`);
    if(typeof result.id!=='string'||!ID.test(result.id)||resultIds.has(result.id))bad('У результатов должны быть разные корректные идентификаторы.');
    resultIds.add(result.id);
    return {id:result.id,title:plain(result.title,'Название результата',3,100),description:plain(result.description,'Описание результата',10,2000,{multiline:true}),categoryIds:identifiers(result.categoryIds,'Вайбы результата',{known})};
  });
  if(!Array.isArray(input.questions)||input.questions.length<2||input.questions.length>20||!dense(input.questions))bad('Нужно от 2 до 20 вопросов.');
  const questionIds=new Set();
  const questions=input.questions.map((question,index)=>{
    object(question,['id','text','answers'],`Вопрос ${index+1}`);
    if(typeof question.id!=='string'||!ID.test(question.id)||questionIds.has(question.id))bad('У вопросов должны быть разные корректные идентификаторы.');
    questionIds.add(question.id);
    if(!Array.isArray(question.answers)||question.answers.length<2||question.answers.length>8||!dense(question.answers))bad('В каждом вопросе нужно от 2 до 8 ответов.');
    const answers=question.answers.map(answer=>{
      object(answer,['text','resultId'],'Ответ');
      if(typeof answer.resultId!=='string'||!resultIds.has(answer.resultId))bad('Ответ ссылается на несуществующий результат.');
      return {text:plain(answer.text,'Вариант ответа',1,300),resultId:answer.resultId};
    });
    return {id:question.id,text:plain(question.text,'Текст вопроса',3,500),answers};
  });
  for(let index=0;index<results.length;index++)if(!reachable(results,questions,index))bad(`Результат «${results[index].title}» невозможно получить. Добавь подходящие ответы: при равенстве баллов выигрывает результат, который стоит выше.`);
  return {title,description,topic,image,categoryIds,results,questions};
}

// The moderator sees the same plain words that the website will display.
// Escape Markdown and HTML rather than accepting hidden elements or links.
const markdown=value=>String(value).replace(/[\\`*_{}\[\]()#+\-.!|~:]/g,'\\$&').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function serialize(data) {
  const topic={style:'Стиль и эстетика',music:'Музыка',kpop:'K-pop'}[data.topic];
  const resultNames=new Map(data.results.map(result=>[result.id,result.title]));
  const summary=[
    `# Тест: ${markdown(data.title)}`,
    markdown(data.description),
    `Тема: ${topic}. Вайбы: ${data.categoryIds.join(', ')}.`,
    '## Результаты',
    ...data.results.map((result,index)=>`### ${index+1}. ${markdown(result.title)}\n${markdown(result.description)}\n\nВайбы: ${result.categoryIds.join(', ')}.`),
    '## Вопросы',
    ...data.questions.map((question,index)=>`### ${index+1}. ${markdown(question.text)}\n${question.answers.map(answer=>`- ${markdown(answer.text)} → ${markdown(resultNames.get(answer.resultId))}`).join('\n')}`),
  ].join('\n\n');
  return summary+MARKER+JSON.stringify(data,null,2)+END;
}

export function quizIssueBody(data) {
  const body=serialize(validateQuizData(data));
  if(body.length>MAX_BODY)bad('Тест слишком большой для GitHub. Сократи описания или число вопросов.');
  return body;
}

export function parseQuizIssueBody(body,categories) {
  if(typeof body!=='string'||body.length>MAX_BODY)bad('Данные теста отсутствуют или слишком велики.');
  const canonical=body.replaceAll('\r\n','\n'),start=canonical.lastIndexOf(MARKER);
  if(start<0||!canonical.endsWith(END))bad('Сохрани блок данных теста без изменений.');
  let input;
  try{input=JSON.parse(canonical.slice(start+MARKER.length,-END.length));}catch{bad('Данные теста повреждены. Подготовь публикацию в редакторе заново.');}
  const data=validateQuizData(input,categories);
  if(canonical!==serialize(data))bad('Описание и данные теста не совпадают. Подготовь публикацию в редакторе заново.');
  return data;
}
