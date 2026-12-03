import {hasCurrentApproval} from './approval.mjs?v=20261204-1';
import {parseQuizIssueBody} from './quiz-data.mjs?v=20261204-1';

export async function readUserQuiz(issue,categories,repository='supernovvvvvachuu-droid/vibe-resale') {
  try{
    if(!issue||typeof issue!=='object'||Array.isArray(issue)||issue.pull_request||issue.state!=='open'||typeof issue.title!=='string'||!issue.title.startsWith('Тест: ')||typeof issue.body!=='string'||!Number.isSafeInteger(issue.number)||issue.number<1)return null;
    if(!await hasCurrentApproval(issue,repository))return null;
    const data=parseQuizIssueBody(issue.body,categories);
    if(issue.title!=='Тест: '+data.title)return null;
    return {id:'userquiz-'+issue.number,kind:'quiz',...data};
  }catch{return null;}
}
