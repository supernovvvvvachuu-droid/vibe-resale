import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {catalogueQuality} from '../js/style-policy.mjs';
import {filterItems} from '../js/core.mjs';
import {createHash} from 'node:crypto';

const catalogue=JSON.parse(await readFile(new URL('../catalog.json',import.meta.url),'utf8'));
const report=catalogueQuality(catalogue);
const real=catalogue.items.filter(item=>item.demo!==true);
const review=JSON.parse(await readFile(new URL('../data/style-review.json',import.meta.url),'utf8'));
const judgments=new Map(review.items.map(item=>[item.id,item]));
const current=new Set();
for(const item of real){
  const judgment=judgments.get(item.id);
  if(!judgment||judgment.coverImage!==item.image)continue;
  const bytes=await readFile(new URL('../'+item.image.slice(2),import.meta.url));
  if(createHash('sha256').update(bytes).digest('hex')===judgment.coverSha256)current.add(item.id);
}
let checked=0,matching=0;
let assessed=0,clear=0;const perStyle=[];
for(const category of catalogue.categories)for(const item of filterItems(real,{category:category.id})){
  checked++;if(item.categoryIds.includes(category.id))matching++;
}
for(const category of catalogue.categories){
  const returned=filterItems(real,{category:category.id});if(!returned.length)continue;
  let count=0,reviewed=0;
  for(const item of returned){
    const judgment=current.has(item.id)?judgments.get(item.id)?.evaluations?.find(value=>value.categoryId===category.id):null;
    if(judgment){reviewed++;if(judgment.match===true)count++;}
  }
  assessed+=reviewed;clear+=count;
  perStyle.push({categoryId:category.id,returned:returned.length,assessed:reviewed,clearMatches:count,precisionPercent:Math.round(count/returned.length*10000)/100});
}
const fullyAssessed=checked>0&&assessed===checked;
const visualCoverage=real.filter(item=>current.has(item.id)&&judgments.get(item.id)?.evaluations?.some(value=>value.match===true&&item.categoryIds.includes(value.categoryId))).length;
const result={
  ...report,
  thresholds:{stylePrecisionMinPercent:70,stylePrecisionIdealPercent:90,styleCoverageMinPercent:90,styleCoverageIdealPercent:100,budgetMinPercent:50,budgetIdealPercent:80},
  tagFilterConsistencyPercent:checked?Math.round(matching/checked*10000)/100:null,
  visualStylePrecision:{
    status:'preliminary-editorial-photo-assessment',scope:'Текущие реальные вещи в файлах каталога; без демо и будущих заявок.',
    reviewedAt:review.reviewedAt,independentUserStudy:false,curationAssisted:true,
    assessedPairs:assessed,totalPairs:checked,clearMatches:clear,
    overallPercent:fullyAssessed?Math.round(clear/checked*10000)/100:null,
    worstPopulatedStylePercent:fullyAssessed?Math.min(...perStyle.map(value=>value.precisionPercent)):null,
    preliminaryPass:fullyAssessed&&perStyle.every(value=>value.precisionPercent>=70),
    clearVisualCoveragePercent:real.length?Math.round(visualCoverage/real.length*10000)/100:null,
    perStyle,note:'Спорные соответствия считаются ошибкой. Это предварительная редакционная оценка фото, не независимый пользовательский эксперимент. При изменении фотографий требуется новая оценка; метод в docs/STYLE-REVIEW.md.',
  },
  concept:'Тест → подбор по тегам → реальные карточки товаров → переход на Авито. Публикация через подачу и ручную проверку.',
  purchaseLinksPending:real.filter(item=>!item.externalUrl).length,
};
if(process.argv.includes('--write')){
  await mkdir(new URL('../reports/',import.meta.url),{recursive:true});
  await writeFile(new URL('../reports/catalogue-quality.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
}
console.log(JSON.stringify(result,null,2));
if(process.argv.includes('--enforce')&&(!result.visualStylePrecision.preliminaryPass||!result.styleCoveragePass||!result.budgetPass))process.exitCode=1;
