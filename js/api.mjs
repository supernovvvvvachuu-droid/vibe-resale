import {communityContent} from './listings.mjs?v=20261204-1';
export function setCSRF(){}
export async function api(path){
  if(path==='/session')return {accessMode:'browse-only'};
  if(path==='/catalog'){
    const res=await fetch('./catalog.json',{cache:'no-store'});
    if(!res.ok)throw Error('Не удалось загрузить каталог.');
    const catalog=await res.json();
    try{const content=await communityContent(catalog.categories);catalog.categories.push(...content.categories);catalog.items.unshift(...content.items);catalog.quizzes.unshift(...content.quizzes);if(content.warning)catalog.sellerError=content.warning;}
    catch(error){catalog.sellerError=error.message;}
    return catalog;
  }
  throw Error('Эта функция недоступна.');
}
