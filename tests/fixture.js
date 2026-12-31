// Artificial test data only. No real Bible text or user vault content.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function fixture(dir){
 const ctx=vm.createContext({});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/books.js'),'utf8')+'\nthis.books=BOOKS;',ctx);
 for(const b of ctx.books)for(let n=1;n<=b.chapters;n++){
  const folder=path.join(dir,'KoreanRevisedVersion',b.testament,String(b.id).padStart(2,'0')+b.name);
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,b.abbr+n+'.md'),Array.from({length:30},(_,i)=>'###### '+(i+1)+'\nSynthetic test line '+(i+1)).join('\n\n')+'\n');
 }
}
module.exports=fixture;
