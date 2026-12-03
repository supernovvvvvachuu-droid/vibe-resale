import {hasCurrentApproval} from './approval.mjs?v=20261204-1';
import {parseCategoryIssueBody} from './category-data.mjs?v=20261204-1';

const DEFAULT_REPOSITORY='supernovvvvvachuu-droid/vibe-resale';

export async function readUserCategory(issue,categories=[],repository=DEFAULT_REPOSITORY){
  try{
    if(!issue||typeof issue!=='object'||Array.isArray(issue)||issue.pull_request||issue.state!=='open'||typeof issue.title!=='string'||!issue.title.startsWith('Вайб: ')||typeof issue.body!=='string'||!Number.isSafeInteger(issue.number)||issue.number<1)return null;
    if(!await hasCurrentApproval(issue,repository))return null;
    const data=parseCategoryIssueBody(issue.body,categories);
    if(issue.title!=='Вайб: '+data.name)return null;
    return {id:data.slug,name:data.name,description:data.description,kind:'category',sourceIssue:issue.number};
  }catch{return null;}
}

// Every consumer resolves categories before other publications. Sorting by the
// stable Issue number keeps duplicate resolution independent of API page order.
export async function resolveUserCategories(issues,baseCategories=[],repository=DEFAULT_REPOSITORY,{excludeIssue}={}){
  if(!Array.isArray(issues)||!Array.isArray(baseCategories))throw new TypeError('Invalid category source.');
  const candidates=issues.filter(issue=>Number.isSafeInteger(issue?.number)&&issue.number>0&&issue.number!==excludeIssue)
    .sort((a,b)=>a.number-b.number);
  const categories=[],seen=new Set();
  for(const issue of candidates){
    if(seen.has(issue.number))continue;
    const category=await readUserCategory(issue,[...baseCategories,...categories],repository);
    if(category){seen.add(issue.number);categories.push(category);}
  }
  return categories;
}
