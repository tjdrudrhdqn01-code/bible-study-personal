// Runtime: no Node, network or filesystem dependency. Canonical Protestant 66-book catalogue.
const BOOKS = require('./books');
const byId = new Map(BOOKS.map(b=>[b.id,b]));
const aliases = new Map();
for (const b of BOOKS) {
  aliases.set(b.name,b); aliases.set(b.abbr,b);
  if (/^[가-힣]+[123]서$/.test(b.name)) aliases.set(b.name.replace(/1서$/,'일서').replace(/2서$/,'이서').replace(/3서$/,'삼서'),b);
}
for(const [a,id] of [['에스라',15],['스',15],['에',17],['딛',56],['시편',19],['요한일서',62],['요한이서',63],['요한삼서',64],['아가서',22]])aliases.set(a,byId.get(id));
const escapeRe=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const aliasRe=[...aliases.keys()].sort((a,b)=>b.length-a.length).map(escapeRe).join('|');
const dash='[-–—~〜∼]';
function normalizeText(s){return String(s??'').normalize('NFKC').replace(/：/g,':').replace(/\s+/g,' ').trim();}
function refKey(r){return [r.bookId,r.startChapter,r.startVerse,r.endChapter,r.endVerse].join(':');}
function label(r,short=false){
 const b=byId.get(r.bookId);if(!b)return '';
 const name=short?b.abbr:b.name+' ';
 if(!r.startVerse&&!r.endVerse){if(r.startChapter===1&&r.endChapter===b.chapters)return name.trim();return name+r.startChapter+(r.endChapter!==r.startChapter?'-'+r.endChapter:'')+'장';}
 const start=r.startChapter+(r.startVerse?':'+r.startVerse:'장');
 const end=(r.endChapter!==r.startChapter?r.endChapter+(r.endVerse?':':'장'):'')+(r.endVerse||'');
 return name+start+((r.startChapter!==r.endChapter||r.startVerse!==r.endVerse)?'-'+end:'');
}
function makeRef(bookId,startChapter,startVerse=0,endChapter=startChapter,endVerse=startVerse){
 const r={bookId:Number(bookId),startChapter:Number(startChapter),startVerse:Number(startVerse),endChapter:Number(endChapter),endVerse:Number(endVerse)};
 const b=byId.get(r.bookId);if(!b||!Object.values(r).every(Number.isInteger)||r.startChapter<1||r.endChapter<r.startChapter||r.endChapter>b.chapters||r.startVerse<0||r.endVerse<0||r.startVerse>999||r.endVerse>999||(r.startChapter===r.endChapter&&r.startVerse&&r.endVerse&&r.endVerse<r.startVerse))return null;
 // A chapter range cannot silently mix a chapter-wide and verse-specific endpoint.
 if(Boolean(r.startVerse)!==Boolean(r.endVerse))return null;
 return r;
}
function validateRef(r,countLookup){
 const v=makeRef(r?.bookId,r?.startChapter,r?.startVerse,r?.endChapter,r?.endVerse);if(!v)return {status:'invalid',reason:'권·장·절 범위가 잘못되었습니다.'};
 if(!v.startVerse)return {status:'valid'};
 if(typeof countLookup!=='function')return {status:'unverified',reason:'실제 본문의 절 수 확인 필요'};
 for(const [c,n] of [[v.startChapter,v.startVerse],[v.endChapter,v.endVerse]]){
   const count=countLookup(v.bookId,c); if(!Number.isInteger(count)||count<1)return {status:'unverified',reason:'절 수를 확인할 수 없습니다.'};
   if(n>count)return {status:'invalid',reason:'존재하지 않는 절입니다.'};
 }
 return {status:'valid'};
}
function parsePiece(str,context){
 let s=normalizeText(str);
 const match=s.match(new RegExp('^('+aliasRe+')(?:\\s*)'));
 const book=match?aliases.get(match[1]):context?.book;
 if(!book)return null;
 if(match)s=s.slice(match[0].length).trim();
 if(!s&&match)return makeRef(book.id,1,0,book.chapters,0);
 // Verse form, including explicitly cross-chapter ranges.
 let m=s.match(new RegExp('^(\\d{1,3})\\s*(?::|장\\s*)(\\d{1,3})\\s*절?(?:\\s*'+dash+'\\s*(?:(\\d{1,3})\\s*(?::|장\\s*))?(\\d{1,3})\\s*절?)?$'));
 if(!m)m=s.match(new RegExp('^(\\d{1,3})\\s*:\\s*(\\d{1,3})(?:\\s*'+dash+'\\s*(?:(\\d{1,3})\\s*:\\s*)?(\\d{1,3}))?$'));
 if(m){if(Number(m[2])===0||(m[4]!==undefined&&Number(m[4])===0))return null;return makeRef(book.id,m[1],m[2],m[3]||m[1],m[4]||m[2]);}
 // A bare number following an explicit verse in a comma-separated list is a same-chapter verse.
 if(!match&&context?.verse&&context.chapter){
  m=s.match(new RegExp('^(\\d{1,3})\\s*절?(?:\\s*'+dash+'\\s*(\\d{1,3})\\s*절?)?$'));
  if(m&&+m[1]&&(!m[2]||+m[2]))return makeRef(book.id,context.chapter,m[1],context.chapter,m[2]||m[1]);
 }
 // Whole chapter(s); explicit 권 allowed by the preceding exact-name case.
 if(!match && !context?.book)return null;
 m=s.match(new RegExp('^(\\d{1,3})\\s*장?(?:\\s*'+dash+'\\s*(\\d{1,3})\\s*장?)?$'));
 return m?makeRef(book.id,m[1],0,m[2]||m[1],0):null;
}
function parseList(input,{countLookup,allowBare=true}={}){
 const raw=String(input??'');const s=normalizeText(raw);
 let context=null;const entries=[],errors=[];
 if(!s)return {raw,entries,refs:[],errors:[{raw,reason:'구절을 입력하세요.'}],ok:false};
 for(const part of s.split(/[,;，；]/)){
  const text=part.trim();if(!text){errors.push({raw:text,reason:'빈 구절'});context=null;continue;}
  if(!allowBare&&!context&&!/[:장절]/.test(text)){errors.push({raw:text,reason:'명시적 장·절 표기 필요'});continue;}
  const ref=parsePiece(text,context);
  if(!ref){errors.push({raw:text,reason:'구절 또는 범위를 확인하세요.'});context=null;continue;}
  const v=validateRef(ref,countLookup);entries.push({raw:text,ref,...v});
  if(v.status==='invalid')errors.push({raw:text,reason:v.reason}); 
  context={book:byId.get(ref.bookId),chapter:ref.endChapter,verse:!!ref.endVerse};
 }
 const refs=[...new Map(entries.filter(e=>e.status!=='invalid').map(e=>[refKey(e.ref),e.ref])).values()];
 return {raw,entries,refs,errors,ok:!errors.length&&refs.length>0};
}
function parseRef(input,opts){const x=parseList(input,opts);return x.ok&&x.refs.length===1?x.refs[0]:null;}
function overlaps(a,b){
 if(a.bookId!==b.bookId)return false;
 const lo=r=>r.startChapter*1000+r.startVerse, hi=r=>r.endChapter*1000+(r.endVerse||999);
 return lo(a)<=hi(b)&&lo(b)<=hi(a);
}
// Strict whole-line candidate; never partially transform input or infer a chapter from prose.
function detectHeader(line,opts={}){
 const raw=String(line);if(!/[:：]|장|절/.test(raw))return null;
 const p=parseList(raw,{...opts,allowBare:false});return p.ok?p:null;
}
// Inline candidates: no mutation; reject malformed continuations rather than linking partial ranges.
function findMentions(text,{countLookup}={}){
 text=String(text);const protectedRe=/```[\s\S]*?(?:```|$)|`[^`\n]*`|!?\[\[[^\]\n]*\]\]|!?\[[^\]\n]*\]\([^\n)]*\)|https?:\/\/[^\s]+/g;
 const spans=[...text.matchAll(protectedRe)].map(m=>[m.index,m.index+m[0].length]);
 const pattern='(^|[^가-힣A-Za-z0-9_])('+aliasRe+')\\s*\\d{1,3}\\s*(?:(?::|：)\\s*\\d{1,3}(?:\\s*'+dash+'\\s*(?:\\d{1,3}\\s*[:：]\\s*)?\\d{1,3})?(?:\\s*[,，]\\s*\\d{1,3}(?:\\s*'+dash+'\\s*\\d{1,3})?)*|장(?:\\s*\\d{1,3}\\s*절(?:\\s*'+dash+'\\s*\\d{1,3}\\s*절?)?)?)';
 const out=[];for(const m of text.matchAll(new RegExp(pattern,'gm'))){
  const start=m.index+m[1].length,raw=m[0].slice(m[1].length),end=start+raw.length;
  if(spans.some(([a,b])=>start<b&&end>a))continue;
  if(/^\s*[-–—~〜∼:：\d]/.test(text.slice(end)))continue;
  if(/[가-힣A-Za-z0-9_]/.test(text[end]||'')&&!/^[은는이가을를에의와과도만로께]/.test(text.slice(end)))continue;
  const parsed=parseList(raw,{countLookup,allowBare:false});out.push({start,end,text:raw,...parsed});
 }return out;
}

function parseChapter(text){
  const verses=[],warnings=[];let v=null,paragraphBreak=false;
  const lines=String(text).replace(/\r\n/g,"\n").split("\n");
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(/^######[ \t]*$/.test(line)&&/^\d{1,3}$/.test((lines[i+1]||"").trim())){
      paragraphBreak=false;const number=Number(lines[++i].trim());v={number,body:[],notes:[],noteLines:[],ambiguous:false,anchor:false};verses.push(v);warnings.push("절 "+number+": 번호가 다음 줄에 있음");continue;
    }
    const m=line.match(/^######[ \t]+(\d{1,3})(?:[ \t]+(.*))?$/);
    if(m){paragraphBreak=false;const number=Number(m[1]);v={number,body:[],notes:[],noteLines:[],ambiguous:false,anchor:!m[2]};verses.push(v);if(m[2]){v.body.push(m[2]);warnings.push("절 "+number+": 번호와 본문이 한 줄");}continue;}
    if(!v)continue;
    if(/^\s*(?:\*\*\*|---)\s*$/.test(line)||/^\s*(?:◁|\|\|)/.test(line))continue;
    if(/^######(?:\s|$)/.test(line)){const x=line.replace(/^######\s*/,"");if(x)v.body.push(x);warnings.push("절 "+v.number+": 비표준 제목");continue;}
    if(!line.trim()){if(v.body.length)paragraphBreak=true;continue;}
    if(/^\s*>/.test(line)){v.notes.push(line.replace(/^\s*>\s?/,""));v.noteLines.push(i);paragraphBreak=true;}
    else if(paragraphBreak && v.body.length){v.notes.push(line);v.noteLines.push(i);v.ambiguous=true;warnings.push("절 "+v.number+": 구분되지 않은 추가 문단 (원본 확인)");}
    else v.body.push(line);
  }
  for(const x of verses){x.body=x.body.join("\n");x.notes=x.notes.join("\n");}
  for(let i=0;i<verses.length;i++)if(verses[i].number!==i+1)warnings.push("비연속 절: "+verses[i].number);
  return {verses,warnings};
}

function chapterIndex(files,root='KoreanRevisedVersion'){
 const map=new Map(),duplicates=[];const prefix=root.replace(/\/$/,'')+'/';
 for(const f of files){
  if(!f.path.startsWith(prefix))continue;
  const m=f.path.slice(prefix.length).match(/^(구약|신약)\/(\d{2})([^/]+)\/([^/]+)\.md$/);if(!m)continue;
  const b=byId.get(+m[2]);if(!b||m[1]!==b.testament||m[3]!==b.name)continue;
  const c=m[4].match(new RegExp('^'+escapeRe(b.abbr)+'(\\d+)$'));if(!c||!makeRef(b.id,+c[1]))continue;
  const key=b.id+':'+(+c[1]);if(map.has(key)){duplicates.push(f.path);continue;}map.set(key,f);
 }return {map,duplicates};
}
module.exports={BOOKS,byId,aliases,refKey,label,makeRef,validateRef,parseList,parseRef,overlaps,detectHeader,findMentions,parseChapter,chapterIndex};
