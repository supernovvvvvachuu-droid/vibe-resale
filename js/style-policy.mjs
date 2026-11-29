// Style metadata is required for publication; it is not a substitute for
// a moderator checking the photograph against the chosen aesthetic.
export function hasValidStyle(item,categories) {
  const known=new Set((categories||[]).map(category=>typeof category==='string'?category:category?.id));
  const ids=item?.categoryIds;
  return Array.isArray(ids)&&ids.length>=1&&ids.length<=6&&new Set(ids).size===ids.length&&ids.every(id=>typeof id==='string'&&known.has(id));
}

export function listingStyleFromBody(body,categories) {
  if(typeof body!=='string'||body.length>65536)return null;
  const fields=Object.create(null);
  for(const match of body.replaceAll('\r','').matchAll(/^### (.+)\n+([\s\S]*?)(?=^### |(?![\s\S]))/gm)){
    const key=match[1].trim();if(Object.hasOwn(fields,key))return null;
    fields[key]=match[2].trim();
  }
  const value=fields['Вайб'];
  if(!value||value.length>100)return null;
  const category=(categories||[]).find(category=>category&&typeof category.id==='string'&&(category.id===value||category.name===value));
  return category?.id??null;
}

export function catalogueQuality(catalogue,{maxPrice=3000}={}) {
  const inventory=(catalogue.items||[]).filter(item=>item.demo!==true);
  const styled=inventory.filter(item=>hasValidStyle(item,catalogue.categories));
  const priced=inventory.filter(item=>Number.isSafeInteger(item.price)&&item.price>0);
  const affordable=priced.filter(item=>item.price<=maxPrice);
  const percent=count=>inventory.length?Math.round(count/inventory.length*10000)/100:null;
  return {
    inventory:inventory.length,demoItems:(catalogue.items||[]).length-inventory.length,
    styled:styled.length,styleCoveragePercent:percent(styled.length),
    confirmedPrices:priced.length,unconfirmedPrices:inventory.length-priced.length,
    affordable:affordable.length,budgetLimitRUB:maxPrice,affordablePercent:percent(affordable.length),
    styleCoveragePass:inventory.length>0&&styled.length/inventory.length>=.9,
    budgetPass:inventory.length>0&&affordable.length/inventory.length>=.5,
  };
}
