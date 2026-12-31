// Pure, offline data layer. No Obsidian, Node or network dependencies.
const ROOT = "Bible Study 연구";
const KINDS = ["본문연구","원어","말씀필기","관주","질문"];
const canonicalKind = kind => ["주제","인물","일반 연구"].includes(kind)?"본문연구":kind||"본문연구";
const kindLabel = kind => ({"본문연구":"일반 연구","원어":"원어 연구","말씀필기":"말씀 필기"})[canonicalKind(kind)]||canonicalKind(kind);
const KIND_OPTIONS=KINDS.map(value=>({value,label:kindLabel(value)}));
const PRIMARY_ROOT=ROOT+"/본문연구";
function chapterFolder(ref){
  const book=ref&&BOOKS.find(b=>b.id===ref.id);
  if(!book||ref.chapter<1||ref.chapter>book.chapters)return PRIMARY_ROOT+"/미분류";
  return PRIMARY_ROOT+"/"+String(book.id).padStart(2,"0")+book.name+"/"+String(ref.chapter).padStart(3,"0")+"장";
}
function researchFolder(kind,primary){return canonicalKind(kind)==="본문연구"?chapterFolder(primary):ROOT+"/"+kind;}

const RELATIONS = ["직접 인용","예언과 성취","병행 본문","문맥","주제적 연결","원어 연결","모형적 해석","대조","개인 연구"];
const byId = new Map(BOOKS.map(b=>[b.id,b]));
const aliases = new Map();
for (const b of BOOKS) {
  aliases.set(b.name,b); aliases.set(b.abbr,b);
  if (/^[가-힣]+[123]서$/.test(b.name)) aliases.set(b.name.replace(/1서$/,"일서").replace(/2서$/,"이서").replace(/3서$/,"삼서"),b);
}
for (const [a,id] of [["에스라",15],["스",15],["에",17],["딛",56],["시편",19],["요한일서",62],["요한이서",63],["요한삼서",64]]) aliases.set(a,byId.get(id));
const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const aliasPattern=[...aliases.keys()].sort((a,b)=>b.length-a.length).map(esc).join("|");
const refPattern="("+aliasPattern+")\\s*(\\d{1,3})(?:\\s*장)?(?:\\s*[:：]\\s*(\\d{1,3})(?:\\s*[-–~〜]\\s*(\\d{1,3}))?|\\s*(\\d{1,3})\\s*절(?:\\s*[-–~〜]\\s*(\\d{1,3})\\s*절?)?)?";
function makeRef(book,c,v=0,end=v) {
  c=Number(c);v=Number(v??0);end=Number(end??v);
  if(!book||!Number.isInteger(c)||c<1||c>book.chapters||!Number.isInteger(v)||!Number.isInteger(end)||v<0||end<v||end>999) return null;
  return {id:book.id,chapter:c,start:v,end,key:book.abbr+c+(v?":"+v+(end!==v?"-"+end:""):""),label:book.name+" "+c+(v?":"+v+(end!==v?"-"+end:""):"장")};
}
function parseRef(s) {
  const m=String(s).trim().match(new RegExp("^"+refPattern+"$"));
  if(!m)return null;
  if ((m[3]!==undefined && Number(m[3])===0)||(m[5]!==undefined && Number(m[5])===0)) return null;
  return makeRef(aliases.get(m[1]),m[2],m[3]||m[5],m[4]||m[6]);
}
function findRefs(s) {
  // Skip code, existing links and URLs. Existing links are parsed separately.
  const protectedRe=/```[\s\S]*?(?:```|$)|`[^`\n]*`|!?\[\[[^\]\n]*\]\]|!?\[[^\]\n]*\]\([^\n)]*\)|https?:\/\/[^\s]+/g;
  const spans=[...String(s).matchAll(protectedRe)].map(m=>[m.index,m.index+m[0].length]);
  const re=new RegExp("(^|[^가-힣A-Za-z0-9_])("+refPattern+")","gm");
  const out=[];
  for(const m of String(s).matchAll(re)){
    const start=m.index+m[1].length,end=start+m[2].length;
    if(spans.some(x=>start<x[1]&&end>x[0]))continue;
    if(/[가-힣A-Za-z0-9_]/.test(s[end]||"") && !/^[은는이가을를에의와과도만로께]/.test(s.slice(end)))continue;
    // For auto-linking require explicit verse or 장; never convert ambiguous bare numbers in prose.
    if(!/[:：]|장|절/.test(m[2]))continue;
    // Preserve unsupported cross-chapter ranges rather than silently linking a partial range.
    if (/^\s*[:：]/.test(s.slice(end)) || /^\s*[-–~〜]\s*(?:(?:[가-힣]+\s*)?\d+\s*[:：]|\d+\s*장)/.test(s.slice(end)) || (/[-–~〜]$/.test(s.slice(end,end+1)))) continue;
    const r=parseRef(m[2]);if(r)out.push({ref:r,start,end,text:m[2]});
  }
  return out;
}
function linkRefs(s,lookup){
  let out="",last=0,n=0,invalid=[];
  for(const h of findRefs(s)){
    const dest=lookup(h.ref);
    if(!dest){invalid.push(h.text);continue;}
    out+=s.slice(last,h.start)+"[["+dest+"|"+h.text+"]]";last=h.end;n++;
  }
  return {text:out+s.slice(last),count:n,invalid};
}
function refsFromText(s){
  const rr=findRefs(s).map(h=>h.ref);
  // Link targets in existing vault, including [label](chapter#verse) and WK links.
  for(const m of s.matchAll(/\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]|\[([^\]\n]+)\]\(([^)\n]+)\)/g)){
    const target=(m[1]||m[4]).split("/").pop().replace(/\.md(?=#|$)/,"");
    const a=target.match(/^(.+?\d+)(?:#(\d+))?$/);
    if(!a)continue;
    const r=parseRef(a[1]+(a[2]?":"+a[2]:""));
    if(r){const label=parseRef(m[2]||m[3]||"");rr.push(label&&label.id===r.id&&label.chapter===r.chapter&&label.start===r.start?label:r);}
  }
  return uniqueRefs(rr);
}
const unique = a=>[...new Set(a.filter(x=>x!==null&&x!==undefined&&x!==""))];
const uniqueRefs = a=>[...new Map(a.filter(Boolean).map(r=>[r.key,r])).values()];
const words = s=>unique(String(s||"").split(/[,;\n]/).map(x=>x.trim()).filter(Boolean));
function overlap(a,b){
  return a.id===b.id&&a.chapter===b.chapter&&(!a.start||!b.start||a.start<=b.end&&b.start<=a.end);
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
// Remove only the exact parsed memo lines, preserving all other bytes including CRLF.
function removeVerseMemo(text,number,snapshot,allowAmbiguous=false){
  const before=parseChapter(text),matches=before.verses.filter(v=>v.number===number);
  if(matches.length!==1||matches[0].notes!==snapshot||!snapshot.trim())throw Error("원본 메모가 변경되었거나 절 번호가 중복됩니다. 새로고침하세요.");
  const verse=matches[0];if(verse.ambiguous&&!allowAmbiguous)throw Error("본문과 구분되지 않는 문단은 확인 후에만 삭제할 수 있습니다.");
  const indices=new Set(verse.noteLines),parts=String(text).match(/[^\n]*\n|[^\n]+$/g)||[];
  const next=parts.filter((_,i)=>!indices.has(i)).join("");
  const after=parseChapter(next);
  if(before.verses.length!==after.verses.length||before.verses.some((v,i)=>v.number!==after.verses[i].number||v.body!==after.verses[i].body||v.anchor!==after.verses[i].anchor||(v.number===number?after.verses[i].notes!=="":v.notes!==after.verses[i].notes)))throw Error("본문 보존 검증 실패: 원본을 변경하지 않았습니다.");
  return next;
}
function dropObsoleteMetadata(text){
  const m=String(text).match(/^---(?:\r?\n)([\s\S]*?)(?:\r?\n)---(?:\r?\n|$)/);
  if(!m||frontmatter(text).bs_version!==1)return text;
  const clean=m[0].replace(/^bs_(?:created|status):[ \t]*(?:"(?:[^"\\]|\\.)*"|[^\r\n|>]*?)[ \t]*\r?\n(?![ \t])/gm,"");
  return clean+text.slice(m[0].length);
}
function chapterIndex(files){
  const map=new Map(),duplicates=[];
  for(const f of files){
    const m=f.path.match(/^KoreanRevisedVersion\/(구약|신약)\/(\d{2})([^/]+)\/([^/]+)\.md$/);
    if(!m)continue;
    const book=byId.get(Number(m[2]));if(!book||m[1]!==book.testament||m[3]!==book.name)continue;
    const chapter=m[4].match(new RegExp("^"+esc(book.abbr)+"(\\d+)$"));
    if(!chapter)continue;
    const r=makeRef(book,chapter[1]);if(!r)continue;
    if(map.has(r.key)){duplicates.push(f.path);continue;}map.set(r.key,f);
  }
  return {map,duplicates};
}
function chapterKey(r){return byId.get(r.id).abbr+r.chapter;}
function linkTarget(r,file,parsed){
  if(!file||!parsed)return null;
  const path=file.path.replace(/\.md$/,"");
  if(!r.start)return path;
  const a=parsed.verses.find(v=>v.number===r.start),b=parsed.verses.find(v=>v.number===r.end);
  if(!a||!b)return null;
  return a.anchor?path+"#"+r.start:null; // existing malformed heading: never generate broken anchor
}
function frontmatter(text){
  // Managed notes use JSON scalars/arrays, valid YAML. Existing notes metadata is obtained from Obsidian cache.
  const m=String(text).match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);if(!m)return {};
  const o={};for(const l of m[1].split(/\r?\n/)){const a=l.match(/^(bs_[a-z_]+):\s*(.*)$/);if(a)try{o[a[1]]=JSON.parse(a[2]);}catch{}}
  return o;
}
function safeTitle(s){return String(s||"").replace(/[\\/:*?"<>|#\[\]^]/g," ").replace(/[\x00-\x1f]/g," ").replace(/\s+/g," ").trim().slice(0,70)||"제목 없음";}
function fileStem(name,explicit=false){
  let n=String(name||"").trim().replace(/\.md$/i,"");
  if(!explicit)n=safeTitle(n).replace(/[. ]+$/g,"").trim()||"제목 없음";
  if(!n||n.length>100||/[\\/:*?"<>|#\[\]\^\x00-\x1f]/.test(n)||/[. ]$/.test(n)||/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(n)){
    if(!explicit)return "연구 노트 "+n.replace(/[^가-힣A-Za-z0-9 _-]/g,"").slice(0,50);
    throw Error("파일 이름을 확인하세요. 특수문자, 끝의 점/공백, Windows 예약 이름은 사용할 수 없습니다.");
  }
  return n;
}
function serializeRecord(r,linked){
  const meta={bs_version:1,bs_kind:r.kind,bs_title:r.title,bs_refs:r.refs.map(x=>x.key),bs_topics:r.topics,bs_people:r.people,bs_keywords:r.keywords,bs_source:r.source||""};
  if(r.kind==="본문연구"&&r.primaryRef)meta.bs_primary_ref=r.primaryRef.key;
  if(r.legacy){meta.bs_legacy_ref=r.legacy.ref;meta.bs_legacy_source=r.legacy.path;meta.bs_legacy_snapshot=r.legacy.snapshot;}
  if(r.kind==="관주"){meta.bs_from=r.from.key;meta.bs_to=r.to.key;meta.bs_relation=r.relation;}
  const header="---\n"+Object.entries(meta).map(([k,v])=>k+": "+JSON.stringify(v)).join("\n")+"\n---\n";
  let text=header+"\n# "+r.title.replace(/[\r\n]/g," ")+"\n\n";
  if(r.kind==="관주")text+="## 관계\n"+r.from.label+" → "+r.to.label+" ("+r.relation+")\n\n";
  if(r.refs.length)text+="## 관련 말씀\n"+r.refs.map(x=>"- "+(linked(x)||x.label)).join("\n")+"\n\n";
  if(r.kind==="말씀필기")text+="## 원본 필기\n"+r.raw+"\n\n## 정리본 (사용자 확인 필요)\n"+r.body+"\n";
  else text+="## 연구 내용\n"+r.body+"\n";
  return text;
}
function legacyKind(path){
  if(path.includes("/인물/"))return "인물";
  if(path.includes("/단어/"))return "주제";
  if(path.includes("/필기/")||path.includes("/성경강연회/"))return "말씀필기";
  return "본문연구";
}
