// render a dc component with real renderVals: node render3.js <dc.html> <outdir>
const fs=require('fs');const [,,file,out]=process.argv;const src=fs.readFileSync(file,'utf8');
const props=JSON.parse(src.match(/data-props='([^']*)'/)[1]);const states=props.state.options;
const style=src.match(/<style>([\s\S]*?)<\/style>/)[1];
let body=src.slice(src.indexOf('<x-dc>')+6,src.indexOf('</x-dc>')).replace(/<helmet>[\s\S]*?<\/helmet>/,'');
const js=src.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
class DCLogic{};const Component=eval('('+js.replace('class Component extends DCLogic','class extends DCLogic')+')');
const get=(ctx,k)=>k.split('.').reduce((o,p)=>o==null?undefined:o[p],ctx);
function render(t,ctx){
  // sc-for (no nesting of for)
  t=t.replace(/<sc-for list="\{\{([\w.]+)\}\}" as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g,(m,l,as,inner)=>(get(ctx,l)||[]).map(it=>render(inner,Object.assign({},ctx,{[as]:it}))).join(''));
  const pat=/<sc-if value="\{\{([\w.]+)\}\}"[^>]*>((?:(?!<sc-if)[\s\S])*?)<\/sc-if>/;
  let m;while((m=t.match(pat))){t=t.slice(0,m.index)+(get(ctx,m[1])?m[2]:'')+t.slice(m.index+m[0].length);}
  return t.replace(/\{\{\s*([\w.]+)\s*\}\}/g,(m,k)=>{const v=get(ctx,k);return v==null?'':v;});
}
for(const st of states)for(const th of ['light','dark']){const c=new Component();c.props={state:st,theme:th};const v=c.renderVals();
fs.writeFileSync(`${out}/${st}-${th}.html`,'<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0}'+style+'</style></head><body>'+render(body,v)+'</body></html>');}
console.log(states.join(','));
