const MAX_BODY=8192;
const SLUG=/^[a-z][a-z0-9-]{1,29}$/;
const RESERVED=new Set(['constructor','prototype']);
const MARKER='\n### Данные вайба для сайта\n<!-- vibe-resale-category:v1 -->\n```json\n';
const END='\n```\n';
const bad=message=>{throw new Error(message);};

function plain(value,label,min,max,{multiline=false}={}) {
  if(typeof value!=='string')bad(`${label}: укажи текст.`);
  const normalized=value.replaceAll('\r\n','\n');
  // Inspect the complete value before trimming: invisible controls at either
  // edge must not disappear during normalization and bypass validation.
  if(/[\p{Cf}\p{Cs}\u0000-\u0009\u000b-\u001f\u007f-\u009f]/u.test(normalized)||(!multiline&&/\n/.test(normalized)))bad(`${label}: убери скрытые управляющие знаки.`);
  const text=normalized.trim();
  if(text.length<min||text.length>max)bad(`${label}: от ${min} до ${max} символов.`);
  return text;
}

const nameKey=value=>typeof value==='string'?value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru'):null;

export function validateCategoryData(input,categories=[]) {
  const keys=['name','slug','description'];
  if(!input||typeof input!=='object'||Array.isArray(input)||![Object.prototype,null].includes(Object.getPrototypeOf(input)))bad('Вайб: нужны корректные поля.');
  if(Reflect.ownKeys(input).length!==keys.length||keys.some(key=>!Object.hasOwn(input,key)))bad('Вайб: неизвестные или пропущенные поля.');
  const name=plain(input.name,'Название вайба',3,50);
  const slug=plain(input.slug,'Короткое имя',2,30).toLowerCase();
  const description=plain(input.description,'Описание вайба',10,500,{multiline:true});
  if(!SLUG.test(slug)||RESERVED.has(slug))bad('Короткое имя: от 2 до 30 латинских букв, цифр и дефисов, начинается с буквы.');
  if(!Array.isArray(categories))bad('Не удалось проверить существующие вайбы. Обнови страницу.');
  if(categories.some(category=>{
    const id=typeof category==='string'?category:category?.id??category?.slug;
    return typeof id==='string'&&id.trim().toLowerCase()===slug||typeof category==='object'&&category!==null&&nameKey(category.name)===nameKey(name);
  }))bad('Такой вайб уже существует. Выбери другое название и короткое имя.');
  return {name,slug,description};
}

// Every word shown to the moderator also appears in the structured payload.
// Markdown and HTML remain literal text, including link-like input.
const markdown=value=>String(value).replace(/[\\`*_{}\[\]()#+\-.!|~:]/g,'\\$&').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function serialize(data) {
  return `# Вайб: ${markdown(data.name)}\n\n${markdown(data.description)}\n\nКороткое имя: \`${data.slug}\`.`+MARKER+JSON.stringify(data,null,2)+END;
}

export function categoryIssueBody(input) {
  const body=serialize(validateCategoryData(input));
  if(body.length>MAX_BODY)bad('Описание вайба слишком большое для заявки. Сократи текст.');
  return body;
}

export function parseCategoryIssueBody(body,categories=[]) {
  if(typeof body!=='string'||body.length>MAX_BODY)bad('Данные вайба отсутствуют или слишком велики.');
  const canonical=body.replaceAll('\r\n','\n'),start=canonical.lastIndexOf(MARKER);
  if(start<0||!canonical.endsWith(END))bad('Сохрани блок данных вайба без изменений.');
  let input;
  try{input=JSON.parse(canonical.slice(start+MARKER.length,-END.length));}
  catch{bad('Данные вайба повреждены. Подготовь заявку заново.');}
  const data=validateCategoryData(input,categories);
  if(canonical!==serialize(data))bad('Описание и данные вайба не совпадают. Подготовь заявку заново.');
  return data;
}
