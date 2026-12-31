// Bible Study 1.0.4 - generated with node build.js
const BOOKS = [
  {
    "id": 1,
    "name": "창세기",
    "abbr": "창",
    "testament": "구약",
    "chapters": 50
  },
  {
    "id": 2,
    "name": "출애굽기",
    "abbr": "출",
    "testament": "구약",
    "chapters": 40
  },
  {
    "id": 3,
    "name": "레위기",
    "abbr": "레",
    "testament": "구약",
    "chapters": 27
  },
  {
    "id": 4,
    "name": "민수기",
    "abbr": "민",
    "testament": "구약",
    "chapters": 36
  },
  {
    "id": 5,
    "name": "신명기",
    "abbr": "신",
    "testament": "구약",
    "chapters": 34
  },
  {
    "id": 6,
    "name": "여호수아",
    "abbr": "수",
    "testament": "구약",
    "chapters": 24
  },
  {
    "id": 7,
    "name": "사사기",
    "abbr": "삿",
    "testament": "구약",
    "chapters": 21
  },
  {
    "id": 8,
    "name": "룻기",
    "abbr": "룻",
    "testament": "구약",
    "chapters": 4
  },
  {
    "id": 9,
    "name": "사무엘상",
    "abbr": "삼상",
    "testament": "구약",
    "chapters": 31
  },
  {
    "id": 10,
    "name": "사무엘하",
    "abbr": "삼하",
    "testament": "구약",
    "chapters": 24
  },
  {
    "id": 11,
    "name": "열왕기상",
    "abbr": "왕상",
    "testament": "구약",
    "chapters": 22
  },
  {
    "id": 12,
    "name": "열왕기하",
    "abbr": "왕하",
    "testament": "구약",
    "chapters": 25
  },
  {
    "id": 13,
    "name": "역대기상",
    "abbr": "대상",
    "testament": "구약",
    "chapters": 29
  },
  {
    "id": 14,
    "name": "역대기하",
    "abbr": "대하",
    "testament": "구약",
    "chapters": 36
  },
  {
    "id": 15,
    "name": "에스라",
    "abbr": "라",
    "testament": "구약",
    "chapters": 10
  },
  {
    "id": 16,
    "name": "느헤미야",
    "abbr": "느",
    "testament": "구약",
    "chapters": 13
  },
  {
    "id": 17,
    "name": "에스더",
    "abbr": "더",
    "testament": "구약",
    "chapters": 10
  },
  {
    "id": 18,
    "name": "욥기",
    "abbr": "욥",
    "testament": "구약",
    "chapters": 42
  },
  {
    "id": 19,
    "name": "시편",
    "abbr": "시",
    "testament": "구약",
    "chapters": 150
  },
  {
    "id": 20,
    "name": "잠언",
    "abbr": "잠",
    "testament": "구약",
    "chapters": 31
  },
  {
    "id": 21,
    "name": "전도서",
    "abbr": "전",
    "testament": "구약",
    "chapters": 12
  },
  {
    "id": 22,
    "name": "아가",
    "abbr": "아",
    "testament": "구약",
    "chapters": 8
  },
  {
    "id": 23,
    "name": "이사야",
    "abbr": "사",
    "testament": "구약",
    "chapters": 66
  },
  {
    "id": 24,
    "name": "예레미야",
    "abbr": "렘",
    "testament": "구약",
    "chapters": 52
  },
  {
    "id": 25,
    "name": "예레미야애가",
    "abbr": "애",
    "testament": "구약",
    "chapters": 5
  },
  {
    "id": 26,
    "name": "에스겔",
    "abbr": "겔",
    "testament": "구약",
    "chapters": 48
  },
  {
    "id": 27,
    "name": "다니엘",
    "abbr": "단",
    "testament": "구약",
    "chapters": 12
  },
  {
    "id": 28,
    "name": "호세아",
    "abbr": "호",
    "testament": "구약",
    "chapters": 14
  },
  {
    "id": 29,
    "name": "요엘",
    "abbr": "욜",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 30,
    "name": "아모스",
    "abbr": "암",
    "testament": "구약",
    "chapters": 9
  },
  {
    "id": 31,
    "name": "오바댜",
    "abbr": "옵",
    "testament": "구약",
    "chapters": 1
  },
  {
    "id": 32,
    "name": "요나",
    "abbr": "욘",
    "testament": "구약",
    "chapters": 4
  },
  {
    "id": 33,
    "name": "미가",
    "abbr": "미",
    "testament": "구약",
    "chapters": 7
  },
  {
    "id": 34,
    "name": "나훔",
    "abbr": "나",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 35,
    "name": "하박국",
    "abbr": "합",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 36,
    "name": "스바냐",
    "abbr": "습",
    "testament": "구약",
    "chapters": 3
  },
  {
    "id": 37,
    "name": "학개",
    "abbr": "학",
    "testament": "구약",
    "chapters": 2
  },
  {
    "id": 38,
    "name": "스가랴",
    "abbr": "슥",
    "testament": "구약",
    "chapters": 14
  },
  {
    "id": 39,
    "name": "말라기",
    "abbr": "말",
    "testament": "구약",
    "chapters": 4
  },
  {
    "id": 40,
    "name": "마태복음",
    "abbr": "마",
    "testament": "신약",
    "chapters": 28
  },
  {
    "id": 41,
    "name": "마가복음",
    "abbr": "막",
    "testament": "신약",
    "chapters": 16
  },
  {
    "id": 42,
    "name": "누가복음",
    "abbr": "눅",
    "testament": "신약",
    "chapters": 24
  },
  {
    "id": 43,
    "name": "요한복음",
    "abbr": "요",
    "testament": "신약",
    "chapters": 21
  },
  {
    "id": 44,
    "name": "사도행전",
    "abbr": "행",
    "testament": "신약",
    "chapters": 28
  },
  {
    "id": 45,
    "name": "로마서",
    "abbr": "롬",
    "testament": "신약",
    "chapters": 16
  },
  {
    "id": 46,
    "name": "고린도전서",
    "abbr": "고전",
    "testament": "신약",
    "chapters": 16
  },
  {
    "id": 47,
    "name": "고린도후서",
    "abbr": "고후",
    "testament": "신약",
    "chapters": 13
  },
  {
    "id": 48,
    "name": "갈라디아서",
    "abbr": "갈",
    "testament": "신약",
    "chapters": 6
  },
  {
    "id": 49,
    "name": "에베소서",
    "abbr": "엡",
    "testament": "신약",
    "chapters": 6
  },
  {
    "id": 50,
    "name": "빌립보서",
    "abbr": "빌",
    "testament": "신약",
    "chapters": 4
  },
  {
    "id": 51,
    "name": "골로새서",
    "abbr": "골",
    "testament": "신약",
    "chapters": 4
  },
  {
    "id": 52,
    "name": "데살로니가전서",
    "abbr": "살전",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 53,
    "name": "데살로니가후서",
    "abbr": "살후",
    "testament": "신약",
    "chapters": 3
  },
  {
    "id": 54,
    "name": "디모데전서",
    "abbr": "딤전",
    "testament": "신약",
    "chapters": 6
  },
  {
    "id": 55,
    "name": "디모데후서",
    "abbr": "딤후",
    "testament": "신약",
    "chapters": 4
  },
  {
    "id": 56,
    "name": "디도서",
    "abbr": "딛",
    "testament": "신약",
    "chapters": 3
  },
  {
    "id": 57,
    "name": "빌레몬서",
    "abbr": "몬",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 58,
    "name": "히브리서",
    "abbr": "히",
    "testament": "신약",
    "chapters": 13
  },
  {
    "id": 59,
    "name": "야고보서",
    "abbr": "약",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 60,
    "name": "베드로전서",
    "abbr": "벧전",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 61,
    "name": "베드로후서",
    "abbr": "벧후",
    "testament": "신약",
    "chapters": 3
  },
  {
    "id": 62,
    "name": "요한1서",
    "abbr": "요일",
    "testament": "신약",
    "chapters": 5
  },
  {
    "id": 63,
    "name": "요한2서",
    "abbr": "요이",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 64,
    "name": "요한3서",
    "abbr": "요삼",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 65,
    "name": "유다서",
    "abbr": "유",
    "testament": "신약",
    "chapters": 1
  },
  {
    "id": 66,
    "name": "요한계시록",
    "abbr": "계",
    "testament": "신약",
    "chapters": 22
  }
];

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

class StudyRepository {
  constructor(app){this.app=app;this.vault=app.vault;this.cache=new Map();this.notes=[];this.generation=0;this.scanEpoch=0;this.index=chapterIndex([]);this.refreshChapters();}
  refreshChapters(){this.generation++;this.index=chapterIndex(this.vault.getMarkdownFiles());this.cache.clear();}
  async chapter(r){
    const key=chapterKey(r),f=this.index.map.get(key);
    if(!f)return null;
    if(!this.cache.has(key)){
      const generation=this.generation;
      const p={file:f,...parseChapter(await this.vault.cachedRead(f))};
      if(generation!==this.generation)return p;
      this.cache.set(key,p);
      if(this.cache.size>32)this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(key);
  }
  async valid(r){const p=await this.chapter(r);return !!p&&(!r.start||p.verses.some(x=>x.number===r.start)&&p.verses.some(x=>x.number===r.end));}
  async target(r){const p=await this.chapter(r);return p?linkTarget(r,p.file,p):null;}
  async linkText(s){
    const map=new Map();for(const h of findRefs(s))if(!map.has(h.ref.key))map.set(h.ref.key,await this.target(h.ref));
    return linkRefs(s,r=>map.get(r.key));
  }
  async scanNotes(){
    const files=this.vault.getMarkdownFiles().filter(f=>f.path.startsWith("노트/")||f.path.startsWith(ROOT+"/"));
    const rows=[],epoch=++this.scanEpoch;
    for(const f of files){
      let text;try{text=await this.vault.cachedRead(f);}catch{continue;}
      if(typeof text!=="string")continue;
      const old=this.app.metadataCache?.getFileCache(f)?.frontmatter||{};
      const meta={...old,...frontmatter(text)};
      const managed=meta.bs_version===1;
      const arr=x=>Array.isArray(x)?x.map(String):typeof x==="string"?[x]:[];
      const explicitRefs=uniqueRefs(arr(meta.bs_refs).map(parseRef));
      const refs=uniqueRefs([...explicitRefs,...refsFromText(text)]);
      const rawKind=managed?String(meta.bs_kind||"본문연구"):legacyKind(f.path);
      const existingPrimary=parseRef(meta.bs_primary_ref||"")||parseRef(meta.bs_legacy_ref||"");
      const primaryRef=(existingPrimary&&refs.some(x=>x.key===existingPrimary.key)?existingPrimary:null)||explicitRefs[0]||refs[0]||null;
      const name=f.basename||f.path.split("/").pop().replace(/\.md$/,"");
      rows.push({file:f,title:managed?String(meta.bs_title||name):name,kind:canonicalKind(rawKind),rawKind,managed,refs,primaryRef,
        topics:managed?arr(meta.bs_topics):f.path.includes("/단어/")?[name]:[],people:managed?arr(meta.bs_people):f.path.includes("/인물/")?[name]:[],
        keywords:managed?arr(meta.bs_keywords):arr(old.tags),body:text,relation:meta.bs_relation||"",from:parseRef(meta.bs_from||""),to:parseRef(meta.bs_to||""),source:meta.bs_source||"",legacyRef:String(meta.bs_legacy_ref||""),legacySource:String(meta.bs_legacy_source||""),legacySnapshot:typeof meta.bs_legacy_snapshot==="string"?meta.bs_legacy_snapshot:null,obsolete:managed&&dropObsoleteMetadata(text)!==text,stub:!managed&&(!text.trim()||/^\s*\[\[(구약|신약)_인물\]\]\s*$/.test(text))});
    }
    if(epoch!==this.scanEpoch)return this.notes;
    this.notes=rows.sort((a,b)=>a.title.localeCompare(b.title,"ko"));return this.notes;
  }
  legacyFor(r,path){return this.notes.find(n=>n.managed&&n.legacyRef===r.key&&n.legacySource===path);}
  async legacyCandidates(onProgress=()=>{}){
    await this.scanNotes();this.refreshChapters();
    const found=[];let scanned=0,failed=0;
    for(const [key,f] of this.index.map){
      try{
        const r=parseRef(key),text=await this.vault.cachedRead(f);if(typeof text!=="string")throw Error("read failed");
        const parsed=parseChapter(text);
        for(const v of parsed.verses){if(!v.notes?.trim())continue;
          const ref=makeRef(byId.get(r.id),r.chapter,v.number);
          if(ref&&!this.legacyFor(ref,f.path))found.push({ref,path:f.path,snapshot:v.notes,ambiguous:parsed.warnings.some(w=>w.startsWith("절 "+v.number+": 구분되지 않은"))});
        }
      }catch{failed++;}
      if(++scanned%30===0)onProgress(scanned,this.index.map.size);
    }
    onProgress(scanned,this.index.map.size);return {found,failed};
  }
  legacyRecord(item){
    return {kind:"본문연구",title:item.ref.label+" 기존 메모",filename:"",body:item.snapshot,raw:"",refs:[item.ref],topics:[],people:[], keywords:[],source:item.path,legacy:{ref:item.ref.key,path:item.path,snapshot:item.snapshot}};
  }
  async importLegacy(items,onProgress=()=>{}){
    await this.scanNotes();this.refreshChapters();let added=0,skipped=0,failed=0;
    for(const item of items){
      try{
        if(this.legacyFor(item.ref,item.path)){skipped++;continue;}
        const p=await this.chapter(item.ref),v=p?.verses.find(v=>v.number===item.ref.start);
        if(!v||p.file.path!==item.path||v.notes!==item.snapshot){skipped++;continue;}
        await this.saveRecord(this.legacyRecord(item));added++;
        await this.scanNotes();
      }catch{failed++;}
      finally{onProgress(added+skipped+failed,items.length);}
    }
    return {added,skipped,failed};
  }
  async ensureFolder(path){
    let at="";for(const part of path.split("/")){at=at?at+"/"+part:part;
      const ex=this.vault.getAbstractFileByPath(at);
      if(ex){if(!Array.isArray(ex.children))throw Error("폴더 위치에 파일이 존재: "+at);continue;}
      try{await this.vault.createFolder(at);}catch(e){const check=this.vault.getAbstractFileByPath(at);if(!check||!Array.isArray(check.children))throw e;}
    }
  }
  async createChapterFolders(onProgress=()=>{}){
    let created=0,existing=0,failed=0,processed=0;
    for(const b of BOOKS)for(let ch=1;ch<=b.chapters;ch++){
      const path=chapterFolder(makeRef(b,ch)),ex=this.vault.getAbstractFileByPath(path);
      try{await this.ensureFolder(path);if(ex)existing++;else created++;}catch{failed++;}
      if(++processed%20===0||processed===1189)onProgress(processed,1189);
    }
    return {created,existing,failed};
  }
  async planResearchMoves(){
    await this.scanNotes();
    const reserved=new Set(this.vault.getMarkdownFiles().map(f=>f.path.toLowerCase()));
    const moves=[];
    for(const n of this.notes){
      if(!n.managed||n.kind!=="본문연구"||!n.file.path.startsWith(ROOT+"/"))continue;
      const source=n.file.path,folder=researchFolder(n.kind,n.primaryRef);
      if(source.substring(0,source.lastIndexOf("/"))===folder)continue;
      const filename=source.split("/").pop(),stem=filename.replace(/\.md$/i,"");
      let target=folder+"/"+filename,i=2;
      while(reserved.has(target.toLowerCase())||this.vault.getAbstractFileByPath(target))target=folder+"/"+stem+" ("+i+++").md";
      reserved.add(target.toLowerCase());
      moves.push({source,target,folder,body:n.body,title:n.title,primaryRef:n.primaryRef?.key||""});
    }
    return moves;
  }
  async moveResearchNotes(moves,onProgress=()=>{}){
    if(typeof this.app.fileManager?.renameFile!=="function")throw Error("현재 Obsidian에서는 안전한 파일 이동 API를 사용할 수 없습니다.");
    let moved=0,skipped=0,failed=0;const errors=[];
    for(const m of moves){
      try{
        const file=this.vault.getAbstractFileByPath(m.source);
        if(!file||Array.isArray(file.children)||this.vault.getAbstractFileByPath(m.target)){skipped++;continue;}
        const raw=await this.vault.read(file);
        if(raw!==m.body){skipped++;continue;}
        await this.ensureFolder(m.folder);
        if(this.vault.getAbstractFileByPath(m.target)){skipped++;continue;}
        await this.app.fileManager.renameFile(file,m.target);
        if(!this.vault.getAbstractFileByPath(m.target)||this.vault.getAbstractFileByPath(m.source))throw Error("이동 확인 실패");
        moved++;
      }catch(e){failed++;errors.push({source:m.source,error:String(e.message||e)});}
      finally{onProgress(moved+skipped+failed,moves.length);}
    }
    await this.scanNotes();return {moved,skipped,failed,errors};
  }
  async backupFile(file,text){
    const folder="Bible Study 삭제 백업";await this.ensureFolder(folder);
    // Retain original relative path in folder hierarchy, exact bytes and collision-safe names.
    const parent=file.path.substring(0,file.path.lastIndexOf("/"));
    const dest=parent?folder+"/"+parent:folder;await this.ensureFolder(dest);
    const stem=fileStem(file.path.split("/").pop(),false);let path=dest+"/"+stem+".md",i=2;
    while(this.vault.getAbstractFileByPath(path))path=dest+"/"+stem+" ("+i+++").md";
    await this.vault.create(path,text);return path;
  }
  async trashNote(note){
    if(!note.file.path.startsWith(ROOT+"/")&&!note.file.path.startsWith("노트/"))throw Error("연구 노트만 삭제할 수 있습니다.");
    const file=this.vault.getAbstractFileByPath(note.file.path);
    if(!file||Array.isArray(file.children))throw Error("파일이 없습니다. 새로고침하세요.");
    const current=await this.vault.read(file);
    if(current!==note.body)throw Error("메모가 변경되었습니다. 새로고침 후 다시 시도하세요.");
    await this.vault.trash(file,false);await this.scanNotes();
  }
  async deleteLegacy(r,path,snapshot,allowAmbiguous=false){
    const f=this.index.map.get(chapterKey(r));
    if(!f||f.path!==path||!r.start||r.start!==r.end)throw Error("원본 구절을 찾지 못했습니다.");
    const source=await this.vault.read(f),next=removeVerseMemo(source,r.start,snapshot,allowAmbiguous);
    const backup=await this.backupFile(f,source);
    await this.vault.process(f,current=>{if(current!==source)throw Error("원본이 변경되었습니다. 다시 시도하세요.");return next;});
    this.refreshChapters();return backup;
  }
  async cleanOldMetadata(notes){
    let changed=0,failed=0;
    for(const n of notes.filter(x=>x.managed&&x.obsolete)){
      try{
        const f=this.vault.getAbstractFileByPath(n.file.path);if(!f||Array.isArray(f.children))throw Error("missing");
        const before=await this.vault.read(f),after=dropObsoleteMetadata(before);
        if(before!==n.body)throw Error("changed");
        if(before===after)continue;
        await this.backupFile(f,before);
        await this.vault.process(f,current=>{if(current!==before)throw Error("changed");return after;});changed++;
      }catch{failed++;}
    }
    await this.scanNotes();return {changed,failed};
  }
  async saveRecord(r){
    r={...r,kind:canonicalKind(r.kind)};
    if(!KINDS.includes(r.kind))throw Error("알 수 없는 분류");
    if(!r.title.trim())throw Error("제목을 입력하세요.");
    if(r.kind==="말씀필기"&&!r.raw.trim())throw Error("원본 필기를 입력하세요.");
    if(r.kind!=="말씀필기"&&!r.body.trim())throw Error("연구 내용을 입력하세요.");
    if(r.kind==="관주"&&(!r.from||!r.to||overlap(r.from,r.to)||!RELATIONS.includes(r.relation)))throw Error("서로 다른 두 구절과 관주 관계를 지정하세요.");
    if(r.legacy){
      await this.scanNotes();
      const ref=parseRef(r.legacy.ref);
      if(!ref||!ref.start||this.legacyFor(ref,r.legacy.path))throw Error("이미 전환된 메모입니다. 원래 연구 노트를 여세요.");
      this.refreshChapters();const p=await this.chapter(ref),v=p?.verses.find(v=>v.number===ref.start);
      if(!v||p.file.path!==r.legacy.path||v.notes!==r.legacy.snapshot)throw Error("원본 메모가 변경됐습니다. 새로고침 후 다시 전환하세요.");
      r.refs=uniqueRefs([...r.refs,ref]);
    }
    r.refs=uniqueRefs(r.refs);
    const preferred=r.legacy?parseRef(r.legacy.ref):null;
    r.primaryRef=(preferred&&r.refs.some(x=>x.key===preferred.key)?preferred:null)||r.refs[0]||null;
    const targets=new Map(),warnings=[];
    for(const x of r.refs){
      if(!await this.valid(x))throw Error("보관함에서 찾을 수 없는 구절: "+x.label);
      const t=await this.target(x);targets.set(x.key,t);if(!t)warnings.push(x.label+" (형식 문제로 직접 링크 생략)");
    }
    const linked=await this.linkText(r.body);
    r={...r,body:linked.text};
    const content=serializeRecord(r,x=>targets.get(x.key)?"[["+targets.get(x.key)+"|"+x.label+"]]":null);
    const folder=researchFolder(r.kind,r.primaryRef);await this.ensureFolder(folder);
    const explicit=!!String(r.filename||"").trim(),stem=fileStem(explicit?r.filename:r.title,explicit);
    let path=folder+"/"+stem+".md",i=2;
    if(explicit&&this.vault.getAbstractFileByPath(path))throw Error("같은 파일 이름이 이미 있습니다. 다른 이름을 입력하세요.");
    while(this.vault.getAbstractFileByPath(path))path=folder+"/"+stem+" ("+i+++").md";
    const file=await this.vault.create(path,content);
    return {file,warnings:[...warnings,...linked.invalid.map(x=>x+" (자동 링크 생략)")]};
  }
}

const {Plugin,ItemView,Notice,Modal}=require("obsidian");
const VIEW="bible-study-mobile-view";
function clear(p){if(typeof p.replaceChildren==="function")p.replaceChildren();else while(p.firstChild)p.removeChild(p.firstChild);}
function el(p,tag,text,cls){const x=p.ownerDocument.createElement(tag);if(text!==undefined&&text!==null)x.textContent=text;if(cls)x.className=cls;p.appendChild(x);return x;}
function button(p,text,fn,cls="bs-button"){let x=el(p,"button",text,cls);x.type="button";x.addEventListener("click",()=>Promise.resolve().then(fn).catch(e=>new Notice("Bible Study: "+e.message)));return x;}
function field(p,label,value="",multiline=false,placeholder=""){const l=el(p,"label",label,"bs-label");const x=el(l,multiline?"textarea":"input",null,"bs-input");if(!multiline)x.type="text";x.value=value;x.placeholder=placeholder;if(multiline)x.rows=5;return x;}
function select(p,label,items,value){let l=el(p,"label",label,"bs-label"),x=el(l,"select",null,"bs-input");for(const item of items){const o=el(x,"option",typeof item==="string"?item:item.label);o.value=typeof item==="string"?item:item.value;}x.value=String(value);return x;}
function message(p,t){return el(p,"p",t,"bs-muted");}
function chip(p,t,fn){return button(p,t,fn,"bs-chip");}
function title(p,t){el(p,"h2",t);}
class BibleStudyView extends ItemView{
  constructor(leaf,plugin){super(leaf);this.plugin=plugin;this.repo=plugin.repo;this.tab="home";this.current=makeRef(byId.get(1),1,1);this.draft=null;this.saving=false;this.migrating=false;this.epoch=0;this.filter={kind:"전체",q:"",cat:"전체",dimension:"all",stubs:false};}
  getViewType(){return VIEW;}getDisplayText(){return "Bible Study";}getIcon(){return "book-open";}
  async onOpen(){if(!this.repo.notes.length)await this.repo.scanNotes();await this.render();}
  async onClose(){this.epoch++;clear(this.contentEl);}
  async go(tab){if(this.saving||this.migrating)return;this.tab=tab;await this.render();}
  async openFile(file,edit=false){await this.app.workspace.getLeaf(true).openFile(file,edit?{active:true,state:{mode:"source"}}:undefined);}
  async jump(r){if(!await this.repo.valid(r))throw Error("존재하지 않는 장·절입니다.");this.current=r;await this.go("bible");}
  async render(){
    if(this.saving)return;
    const token=++this.epoch,root=this.contentEl;clear(root);root.classList.add("bs-root");
    const top=el(root,"header",null,"bs-header");el(top,"h1","Bible Study");button(top,"새로고침",async()=>{this.repo.refreshChapters();await this.repo.scanNotes();await this.render();},"bs-subtle");
    const nav=el(root,"nav",null,"bs-nav");for(const [id,label] of [["home","홈"],["bible","성경"],["library","연구"],["relations","관주"],["capture","필기"]]){const b=button(nav,label,()=>this.go(id),this.tab===id?"bs-nav-active":"bs-nav-btn");b.setAttribute("aria-current",this.tab===id?"page":"false");}
    const main=el(root,"main",null,"bs-main");this.main=main;
    try{
      if(this.tab==="home")this.home(main);
      else if(this.tab==="bible")await this.bible(main,token);
      else if(this.tab==="library")this.library(main);
      else if(this.tab==="relations")this.relations(main);
      else if(this.tab==="capture")this.capture(main);
      else if(this.tab==="form")this.form(main);
    }catch(e){if(token===this.epoch)message(main,"오류: "+e.message);}
  }
  searchBar(p){const row=el(p,"form",null,"bs-search");const x=el(row,"input",null,"bs-input");x.placeholder="요3:16 · 창세기 1장";x.setAttribute("aria-label","성경 구절 검색");x.type="search";x.autocapitalize="none";x.autocomplete="off";let b=el(row,"button","이동","bs-primary");b.type="submit";row.addEventListener("submit",e=>{e.preventDefault();const r=parseRef(x.value);if(!r){new Notice("권·장·절을 확인하세요 (예: 요3:16-18)");return;}this.jump(r).catch(e=>new Notice(e.message));});}
  home(p){
    title(p,"성경 연구");this.searchBar(p);
    const g=el(p,"div",null,"bs-grid");
    for(const [label,sub,fn] of [
      ["성경 본문","권 · 장 · 절 탐색",()=>this.go("bible")],
      ["주제·키워드","카테고리별 연구",()=>{this.filter.kind="전체";this.filter.dimension="topics";this.filter.cat="전체";this.filter.q="";return this.go("library");}],
      ["인물 연구","기존 인물 노트",()=>{this.filter.kind="전체";this.filter.dimension="people";this.filter.cat="전체";this.filter.q="";return this.go("library");}],
      ["개인 관주","말씀 간 관계",()=>this.go("relations")],
      ["원어 연구","원어와 용례 기록",()=>{this.filter.kind="원어";this.filter.dimension="all";this.filter.cat="전체";this.filter.q="";return this.go("library");}],
      ["말씀 필기","설교 원본과 정리본",()=>this.go("capture")]
    ]){const b=button(g,"",fn,"bs-tile");el(b,"strong",label);el(b,"small",sub);}
    const status=el(p,"section",null,"bs-panel");el(status,"h3","보관함");message(status,this.repo.index.map.size+"장 / 1,189장 · 연구 파일 "+this.repo.notes.length+"개");
    if(this.repo.index.map.size!==1189)message(status,"KoreanRevisedVersion 경로와 파일명을 확인하세요.");
    button(status,"이어서 읽기 · "+this.current.label,()=>this.go("bible"),"bs-primary");
    el(p,"h3","연구 노트");for(const n of this.repo.notes.filter(x=>x.managed).slice(0,5))this.noteCard(p,n);
    if(!this.repo.notes.some(x=>x.managed))message(p,"새 연구를 저장하면 여기에 표시됩니다.");
  }
  async bible(p,token){
    this.searchBar(p);
    const bar=el(p,"div",null,"bs-controls");
    const book=select(bar,"성경 권",BOOKS.map(b=>({label:b.name,value:b.id})),this.current.id),chapter=select(bar,"장",Array.from({length:byId.get(this.current.id).chapters},(_,i)=>String(i+1)),this.current.chapter);
    book.addEventListener("change",()=>this.jump(makeRef(byId.get(+book.value),1,1)).catch(e=>new Notice(e.message)));
    chapter.addEventListener("change",()=>this.jump(makeRef(byId.get(this.current.id),+chapter.value,1)).catch(e=>new Notice(e.message)));
    const data=await this.repo.chapter(this.current);if(token!==this.epoch)return;
    if(!data){message(p,"성경 파일이 없습니다.");return;}
    const vr=select(bar,"절",data.verses.map(v=>String(v.number)),this.current.start||1);
    vr.addEventListener("change",()=>{this.current=makeRef(byId.get(this.current.id),this.current.chapter,+vr.value);this.render();});
    const nav=el(p,"div",null,"bs-row");
    button(nav,"‹ 이전 장",()=>this.step(-1));button(nav,"다음 장 ›",()=>this.step(1));button(nav,"원본 파일",()=>this.openFile(data.file));button(nav,"기존 메모 일괄 전환",()=>this.migrationDialog());
    title(p,byId.get(this.current.id).name+" "+this.current.chapter+"장");
    if(data.warnings.length)message(p,"원본 형식 경고 "+data.warnings.length+"건 · 원본은 변경하지 않습니다.");
    const selected=this.current;
    const summary=el(p,"section",null,"bs-panel");el(summary,"h3","선택: "+selected.label);
    const actions=el(summary,"div",null,"bs-row");
    button(actions,"+ 연구 노트",()=>this.newDraft("본문연구",selected),"bs-primary");button(actions,"+ 관주",()=>this.newDraft("관주",selected));button(actions,"범위 지정",()=>this.rangeDialog(selected,data));
    this.related(summary,selected);
    const text=el(p,"div",null,"bs-scripture");let target=null;
    for(const v of data.verses){
      const r=makeRef(byId.get(selected.id),selected.chapter,v.number),is=selected.start&&v.number>=selected.start&&v.number<=selected.end;
      const row=el(text,"article",null,is?"bs-verse bs-selected":"bs-verse");
      const b=button(row,String(v.number),()=>{this.current=r;this.render();},"bs-number");b.setAttribute("aria-label",v.number+"절 선택");
      const body=el(row,"div");const passage=el(body,"p",v.body);passage.addEventListener("click",()=>{this.current=r;this.render();});
      if(v.notes){
        const imported=this.repo.legacyFor(r,data.file.path);
        if(imported&&imported.legacySnapshot===v.notes){
          const d=el(body,"details",null,"bs-legacy");el(d,"summary","전환 완료 · 원본 메모 보기");el(d,"p",v.notes);button(d,"원본 메모 삭제",()=>this.legacyDeleteDialog(r,data.file,v),"bs-danger");
        }else{
          const d=el(body,"details",null,"bs-legacy");d.open=true;el(d,"summary",imported?"전환 후 원본 변경됨":"기존 절 메모");el(d,"p",v.notes);
          if(imported)button(d,"전환된 메모 열기 · 편집",()=>this.openFile(imported.file,true));
          else button(d,"연구 노트로 전환 · 편집",()=>this.legacyDraft(r,data.file,v),"bs-primary");
          button(d,"원본 파일 열기",()=>this.openFile(data.file),"bs-subtle");button(d,"원본 메모 삭제",()=>this.legacyDeleteDialog(r,data.file,v),"bs-danger");
        }
      }
      const notes=this.repo.notes.filter(n=>n.refs.some(x=>x.start&&overlap(x,r)));
      if(notes.length){
        const links=el(body,"div",null,"bs-verse-notes");
        for(const n of notes){const line=el(links,"div",null,"bs-verse-note");const b=button(line,n.title,()=>this.openFile(n.file,true),"bs-note-link");b.setAttribute("aria-label",n.title+" 열기 및 편집");el(line,"span",n.legacyRef?"전환 메모":kindLabel(n.kind),"bs-badge");const del=button(line,"삭제",()=>this.noteDeleteDialog(n),"bs-danger");del.setAttribute("aria-label",n.title+" 삭제");}
      }
      const quick=el(body,"div",null,"bs-row");button(quick,"+ 연구",()=>{this.current=r;return this.newDraft("본문연구",r);},"bs-subtle");
      if(v.number===selected.start)target=row;
    }
    if(target&&selected.start>1)button(nav,"선택 절로 이동",()=>target.scrollIntoView({block:"center",behavior:"smooth"}));
    // Search results must be immediately visible without losing the research controls.
    if(selected.start>1){const v=data.verses.find(x=>x.number===selected.start);if(v)el(summary,"p",v.body,"bs-excerpt");}
  }
  async step(delta){let b=byId.get(this.current.id),c=this.current.chapter+delta;if(c<1){if(b.id===1)return;b=byId.get(b.id-1);c=b.chapters;}if(c>b.chapters){if(b.id===66)return;b=byId.get(b.id+1);c=1;}await this.jump(makeRef(b,c,1));}
  rangeDialog(r,data){
    const modal=new Modal(this.app),p=modal.contentEl;p.classList.add("bs-modal");el(p,"h2","구절 범위 선택");
    const list=data.verses.map(v=>String(v.number)),a=select(p,"시작 절",list,r.start||1),b=select(p,"끝 절",list,r.end||1);
    button(p,"적용",async()=>{if(+a.value>+b.value)throw Error("끝 절은 시작 절 이후여야 합니다.");modal.close();await this.jump(makeRef(byId.get(r.id),r.chapter,+a.value,+b.value));},"bs-primary");modal.open();
  }
  related(p,r){
    const matches=this.repo.notes.filter(n=>n.refs.some(x=>overlap(x,r)));
    if(!matches.length){message(p,"연결된 연구 노트가 없습니다.");return;}
    el(p,"h4","연결된 자료 · "+matches.length);
    for(const n of matches.slice(0,30)){
      if(n.kind==="관주"&&n.from&&n.to){const other=overlap(n.from,r)?n.to:n.from;const row=el(p,"div",null,"bs-row");chip(row,n.relation+" · "+other.label,()=>this.jump(other));chip(row,"근거 열기",()=>this.openFile(n.file));button(row,"삭제",()=>this.noteDeleteDialog(n),"bs-danger");}
      else {const row=el(p,"div",null,"bs-row");chip(row,kindLabel(n.kind)+" · "+n.title,()=>this.openFile(n.file));button(row,"삭제",()=>this.noteDeleteDialog(n),"bs-danger");}
    }
    if(matches.length>30)message(p,"처음 30개 표시. 연구 탭에서 나머지 검색 가능.");
  }
  confirmAction(heading,description,action,preview=""){
    if(this.saving||this.migrating)return;
    const modal=new Modal(this.app),p=modal.contentEl;p.classList.add("bs-modal");title(p,heading);message(p,description);
    if(preview)el(p,"pre",preview,"bs-delete-preview");
    const a=el(p,"div",null,"bs-row");let busy=false;
    const yes=button(a,"확인",async()=>{if(busy||this.saving||this.migrating)return;busy=true;yes.disabled=true;no.disabled=true;this.saving=true;
      try{await action();modal.close();}finally{this.saving=false;yes.disabled=false;no.disabled=false;busy=false;await this.render();}
    },"bs-danger");const no=button(a,"취소",()=>modal.close());modal.open();
  }
  noteDeleteDialog(n){
    this.confirmAction("연구 노트 삭제",n.title+" 파일을 보관함의 .trash로 이동합니다. 연결된 모든 구절에서 사라집니다."+(n.legacyRef?" 전환 전 원본 메모가 남아 있으면 다시 표시됩니다.":""),async()=>{await this.repo.trashNote(n);new Notice("휴지통으로 이동했습니다.");});
  }
  legacyDeleteDialog(r,file,v){
    this.confirmAction("원본 메모 삭제",r.label+"의 아래 메모 줄만 제거합니다. 전체 장 원본을 Bible Study 삭제 백업에 보존합니다."+(v.ambiguous?" 본문과 구분이 불명확한 문단이 포함되어 있습니다. 아래 내용을 꼭 확인하세요.":""),async()=>{await this.repo.deleteLegacy(r,file.path,v.notes,v.ambiguous);new Notice("메모 삭제 완료 · 원본 백업 보존");},v.notes);
  }
  noteCard(p,n){
    const card=el(p,"article",null,"bs-note");const line=el(card,"div",null,"bs-row");el(line,"strong",n.title);el(line,"span",kindLabel(n.kind),"bs-badge");
    if(n.stub)message(card,"초안 또는 빈 문서");
    const tags=unique([...n.topics,...n.people,...n.keywords]);if(tags.length)message(card,tags.join(" · "));
    const r=el(card,"div",null,"bs-row");for(const x of n.refs.slice(0,6))chip(r,x.label,()=>this.jump(x));if(n.refs.length>6)message(card,"외 "+(n.refs.length-6)+"개");
    const a=el(card,"div",null,"bs-row");button(a,"Markdown 열기",()=>this.openFile(n.file));
    if(n.kind==="말씀필기"&&!n.managed)button(a,"정리본 만들기",()=>this.newDraft("말씀필기",null,n));
  }
  library(p){
    const head=el(p,"div",null,"bs-row");title(head,"연구 자료");button(head,"+ 새 연구",()=>this.newDraft("본문연구"),"bs-primary");
    const kinds=select(p,"자료 유형",["전체",...KIND_OPTIONS],this.filter.kind);
    const dim=select(p,"카테고리",[{label:"전체",value:"all"},{label:"주제",value:"topics"},{label:"인물",value:"people"},{label:"키워드",value:"keywords"}],this.filter.dimension);
    const sub=el(p,"div",null,"bs-category-sub");let cat;
    const rebuild=(value="전체")=>{clear(sub);const key=dim.value;
      if(key==="all"){cat=null;return;}
      const all=unique(this.repo.notes.flatMap(n=>n[key]||[])).sort((a,b)=>a.localeCompare(b,"ko"));
      cat=select(sub,{topics:"주제 선택",people:"인물 선택",keywords:"키워드 선택"}[key],["전체",...all],all.includes(value)?value:"전체");
      cat.addEventListener("change",update);
      if(!all.length)message(sub,"등록된 항목이 없습니다.");
    };
    const search=field(p,"검색",this.filter.q,false,"제목, 내용, 구절");
    const c=el(p,"label",null,"bs-check");const cb=el(c,"input");cb.type="checkbox";cb.checked=this.filter.stubs;el(c,"span","빈 문서 포함");
    const list=el(p,"section",null,"bs-list");
    const update=()=>{this.filter={kind:kinds.value,dimension:dim.value,cat:cat?.value||"전체",q:search.value,stubs:cb.checked};clear(list);const q=search.value.trim().toLowerCase(),ref=parseRef(q);
      const rows=this.repo.notes.filter(n=>(this.filter.kind==="전체"||n.kind===this.filter.kind)&&(this.filter.dimension==="all"||this.filter.cat==="전체"||(n[this.filter.dimension]||[]).includes(this.filter.cat))&&(this.filter.stubs||!n.stub)&&(!q||(ref&&n.refs.some(x=>overlap(x,ref)))||[n.title,n.body,...n.topics,...n.people,...n.keywords].join(" ").toLowerCase().includes(q)));
      message(list,rows.length+"개");for(const n of rows)this.noteCard(list,n);if(!rows.length)message(list,"검색 조건에 맞는 연구 자료가 없습니다.");};
    dim.addEventListener("change",()=>{rebuild();update();});rebuild(this.filter.cat);
    for(const x of [kinds,cb])x.addEventListener("change",update);search.addEventListener("input",update);update();
    const organize=el(p,"section",null,"bs-panel");el(organize,"h3","본문연구 폴더 관리");
    button(organize,"기존 연구 파일 권·장별 정리",()=>this.organizeDialog(),"bs-button");
    button(organize,"66권 · 1,189장 폴더 전체 생성",()=>this.folderDialog(),"bs-subtle");
    const obsolete=this.repo.notes.filter(n=>n.obsolete);
    if(obsolete.length)button(p,"기존 작성날짜·연구 상태 정리 ("+obsolete.length+"개)",()=>this.confirmAction("기존 연구 속성 정리","기존 관리 노트의 작성날짜와 연구 상태 속성만 제거합니다. 원본 사본은 Bible Study 삭제 백업에 저장합니다.",async()=>{const r=await this.repo.cleanOldMetadata(obsolete);new Notice("정리 "+r.changed+"개 · 실패 "+r.failed+"개");}),"bs-subtle");
  }
  async organizeDialog(){
    if(this.saving||this.migrating)return;
    if(this.draft)throw Error("작성 중인 연구를 먼저 저장하거나 취소하세요.");
    this.migrating=true;
    const modal=new Modal(this.app),p=modal.contentEl;p.classList.add("bs-modal");title(p,"기존 연구 파일 권·장별 정리");const progress=message(p,"대상 확인 중…");modal.open();
    try{
      const moves=await this.repo.planResearchMoves();
      clear(p);title(p,"기존 연구 파일 권·장별 정리");
      message(p,"이동 대상 "+moves.length+"개 · 파일 내용은 재작성하지 않습니다. Obsidian 링크 자동 갱신 설정에 따라 기존 내부 링크가 갱신될 수 있습니다. 처음에는 한 기기에서만 실행하세요.");
      message(p,"주제·인물 유형의 기존 관리 노트도 일반 연구로 통합하여 이동합니다. 원래 노트 폴더(/노트)는 변경하지 않습니다.");
      const preview=el(p,"div",null,"bs-migration-preview");
      for(const m of moves){const d=el(preview,"details",null,"bs-legacy");el(d,"summary",m.title);message(d,"이전: "+m.source);message(d,"이후: "+m.target);}
      const a=el(p,"div",null,"bs-row");
      const run=button(a,moves.length+"개 파일 이동",async()=>{
        if(run.disabled||this.migrating)return;run.disabled=true;close.disabled=true;this.migrating=true;
        const status=message(p,"이동 중…");
        try{const result=await this.repo.moveResearchNotes(moves,(n,total)=>status.textContent="이동 "+n+" / "+total);
          status.textContent="완료 "+result.moved+"개 · 건너뜀 "+result.skipped+"개 · 실패 "+result.failed+"개";
          for(const e of result.errors)message(p,e.source+" · "+e.error);
          new Notice(status.textContent);await this.render();
        }finally{this.migrating=false;close.disabled=false;}
      },"bs-primary");run.disabled=!moves.length;
      const close=button(a,"닫기",()=>modal.close());
    }catch(e){progress.textContent="검사 실패: "+e.message;button(p,"닫기",()=>modal.close());}
    finally{this.migrating=false;}
  }
  folderDialog(){
    if(this.saving||this.migrating)return;
    const modal=new Modal(this.app),p=modal.contentEl;p.classList.add("bs-modal");title(p,"성경 권·장 폴더 전체 생성");
    message(p,"66권 및 1,189장의 빈 폴더를 만듭니다. 기존 폴더·파일은 그대로 두며, 빈 폴더 동기화는 사용 중인 동기화 도구 설정에 따라 달라질 수 있습니다.");
    const status=message(p,"필요한 폴더만 자동 생성하는 기본 동작도 계속 사용할 수 있습니다.");
    const a=el(p,"div",null,"bs-row");
    const run=button(a,"전체 생성",async()=>{if(this.migrating||run.disabled)return;this.migrating=true;run.disabled=true;close.disabled=true;
      try{const r=await this.repo.createChapterFolders((n,total)=>status.textContent="생성 확인 "+n+" / "+total);status.textContent="장 폴더 신규 "+r.created+"개 · 기존 "+r.existing+"개 · 실패 "+r.failed+"개";new Notice(status.textContent);}
      finally{this.migrating=false;close.disabled=false;}
    },"bs-primary");const close=button(a,"닫기",()=>modal.close());modal.open();
  }
  relations(p){
    const head=el(p,"div",null,"bs-row");title(head,"개인 관주");button(head,"+ 새 관주",()=>this.newDraft("관주",this.current),"bs-primary");
    const search=field(p,"연결 구절 검색","",false,"예: 요3:16"),type=select(p,"관계 유형",["전체",...RELATIONS],"전체"),list=el(p,"section");
    const update=()=>{clear(list);let q=search.value.trim(),r=parseRef(q),rows=this.repo.notes.filter(n=>n.kind==="관주"&&n.from&&n.to&&(type.value==="전체"||n.relation===type.value)&&(!q||(r&&(overlap(n.from,r)||overlap(n.to,r)))||n.title.includes(q)));
      message(list,rows.length+"개 · 양방향 탐색");for(const n of rows){const box=el(list,"article",null,"bs-note");el(box,"strong",n.relation+" · "+n.title);const rr=el(box,"div",null,"bs-row");chip(rr,n.from.label,()=>this.jump(n.from));el(rr,"span","↔");chip(rr,n.to.label,()=>this.jump(n.to));button(box,"연결 근거 보기",()=>this.openFile(n.file));}if(!rows.length)message(list,"직접 발견한 말씀 관계를 등록해 보세요.");};
    search.addEventListener("input",update);type.addEventListener("change",update);update();
  }
  legacyDraft(r,file,v){
    if(this.draft){new Notice("작성 중인 노트가 있어 먼저 저장하거나 취소하세요.");return this.go("form");}
    this.current=r;const item={ref:r,path:file.path,snapshot:v.notes};
    this.draft={...this.repo.legacyRecord(item),refs:r.key,topics:"",people:"",keywords:"",from:r.key,to:"",relation:RELATIONS[0],returnTab:"bible"};
    return this.go("form");
  }
  async migrationDialog(){
    if(this.migrating||this.saving)return;
    if(this.draft)throw Error("작성 중인 연구를 먼저 저장하거나 취소하세요.");
    this.migrating=true;
    const modal=new Modal(this.app),p=modal.contentEl;p.classList.add("bs-modal");
    title(p,"기존 절 메모 일괄 전환");message(p,"보관함 전체를 검사합니다. 원본 파일은 수정하거나 삭제하지 않습니다.");
    const progress=message(p,"검사 중…");modal.open();
    try{
      const report=await this.repo.legacyCandidates((n,total)=>progress.textContent="검사 "+n+" / "+total+"장");
      clear(p);title(p,"기존 절 메모 일괄 전환");
      message(p,"전환 가능 "+report.found.length+"개 · 읽기 실패 "+report.failed+"장");
      message(p,"기존 메모를 구절별 연구 노트로 복사합니다. 이미 전환된 항목은 제외합니다. 원문과 설정은 유지됩니다.");
      const ambiguous=report.found.filter(x=>x.ambiguous).length;
      let includeAmbiguous=false,check=null;
      if(ambiguous){
        message(p,"형식이 불명확한 추가 문단 "+ambiguous+"개는 기본 제외됩니다. 미리보기에서 확인한 뒤 포함할 수 있습니다.");
        const label=el(p,"label",null,"bs-check");check=el(label,"input");check.type="checkbox";check.checked=false;el(label,"span","형식 불명확 문단도 전환");
      }
      const chosen=()=>report.found.filter(x=>includeAmbiguous||!x.ambiguous);
      const preview=el(p,"div",null,"bs-migration-preview");
      for(const item of report.found){const d=el(preview,"details",null,"bs-legacy");el(d,"summary",item.ref.label+(item.ambiguous?" (형식 확인)":""));el(d,"p",item.snapshot);}
      const a=el(p,"div",null,"bs-row");
      const confirm=button(a,chosen().length+"개 연구 노트로 전환",async()=>{
        if(confirm.disabled)return;confirm.disabled=true;cancel.disabled=true;if(check)check.disabled=true;
        const status=message(p,"전환 중…");this.migrating=true;
        try{
          const result=await this.repo.importLegacy(chosen(),(n,total)=>status.textContent="전환 처리 "+n+" / "+total);
          await this.repo.scanNotes();status.textContent="완료 "+result.added+"개 · 건너뜀 "+result.skipped+"개 · 실패 "+result.failed+"개";
          new Notice(status.textContent);await this.render();
        }finally{this.migrating=false;cancel.disabled=false;cancel.textContent="닫기";}
      },"bs-primary");confirm.disabled=!chosen().length;if(check)check.addEventListener("change",()=>{includeAmbiguous=check.checked;confirm.textContent=chosen().length+"개 연구 노트로 전환";confirm.disabled=!chosen().length;});
      const cancel=button(a,"닫기",()=>modal.close());
    }catch(e){progress.textContent="검사 실패: "+e.message;button(p,"닫기",()=>modal.close());}
    finally{this.migrating=false;}
  }
  newDraft(kind,r=null,legacy=null){
    if(this.draft){new Notice("작성 중인 노트가 있어 먼저 저장하거나 취소하세요.");return this.go("form");}
    this.draft={kind:canonicalKind(kind),filename:"",returnTab:this.tab==="bible"?"bible":null,title:kind==="관주"?"":r?r.label+" 연구":legacy?legacy.title+" 정리":"",refs:r?r.key:"",topics:"",people:"",keywords:"",source:legacy?legacy.file.path:"",body:"",raw:legacy?legacy.body:"",from:r?r.key:"",to:"",relation:RELATIONS[0]};return this.go("form");
  }
  capture(p){
    title(p,"말씀 필기");
    button(p,this.draft?"작성 중인 노트 계속":"＋ 새 말씀 필기",()=>this.draft?this.go("form"):this.newDraft("말씀필기"),"bs-primary");
    message(p,"설교 중에는 원본 필기만 작성해도 됩니다. 정리본은 원본과 함께 별도 저장됩니다.");
    for(const n of this.repo.notes.filter(x=>x.kind==="말씀필기"))this.noteCard(p,n);
  }
  form(p){
    const d=this.draft;if(!d){message(p,"작성 중인 노트가 없습니다.");return;}
    title(p,d.kind==="말씀필기"?"말씀 필기":d.kind==="관주"?"개인 관주 등록":"연구 노트");
    const bind=(key,x)=>{x.addEventListener("input",()=>d[key]=x.value);x.addEventListener("change",()=>d[key]=x.value);return x;};
    const kind=bind("kind",select(p,"자료 유형",KIND_OPTIONS,canonicalKind(d.kind)));
    kind.addEventListener("change",()=>this.render());
    bind("title",field(p,"제목",d.title,false,d.kind==="말씀필기"?"예: 수요말씀 · 믿음":"연구 제목"));
    bind("filename",field(p,"파일 이름 (선택)",d.filename||"",false,"비워두면 제목을 파일 이름으로 사용"));
    if(d.kind==="본문연구")message(p,"일반 연구는 첫 관련 구절의 권·장 폴더에 저장합니다. 구절이 없으면 미분류에 저장됩니다.");
    if(d.legacy)message(p,"원본 절 메모는 그대로 두고 이 내용을 새 연구 노트에 저장합니다.");
    if(d.kind==="말씀필기")bind("raw",field(p,"원본 필기 (수정 없이 저장)",d.raw,true,"구절과 들은 말씀을 자유롭게 적으세요."));
    if(d.kind==="관주"){
      bind("from",field(p,"출발 구절",d.from,false,"요3:16"));bind("to",field(p,"연결 구절",d.to,false,"롬5:8"));bind("relation",select(p,"관계 유형",RELATIONS,d.relation));
    }
    const body=bind("body",field(p,d.kind==="말씀필기"?"정리본 (선택)":d.kind==="관주"?"연결 이유 / 근거":"연구 내용",d.body,true,"본문 관찰, 해석, 출처 등을 기록"));
    if(d.kind==="말씀필기")button(p,"원본에서 정리 양식 만들기",async()=>{
      if(d.body.trim())throw Error("이미 정리본이 있습니다. 덮어쓰지 않습니다.");
      const x=await this.repo.linkText(d.raw);d.body="### 핵심 주제\n\n### 들은 말씀과 근거\n"+x.text+"\n\n### 적용 및 질문\n";body.value=d.body;new Notice(x.count+"개 구절 링크 생성 · 내용은 직접 정리하세요.");
    });
    const preview=el(p,"div",null,"bs-preview");
    button(p,"구절 자동 링크 미리보기",async()=>{const x=await this.repo.linkText(d.body||d.raw);clear(preview);message(preview,x.count+"개 링크 · 생략 "+x.invalid.length+"개");el(preview,"pre",x.text);},"bs-subtle");
    bind("refs",field(p,"관련 구절 (쉼표로 구분)",d.refs,false,"요3:16, 롬5:8"));bind("topics",field(p,"주제",d.topics,false,"사랑, 구원"));bind("people",field(p,"인물",d.people,false,"바울, 아담"));bind("keywords",field(p,"키워드",d.keywords,false,"은혜, 영생"));bind("source",field(p,"출처",d.source,false,"설교 날짜 / 책 / 사전"));
    const actions=el(p,"div",null,"bs-row");const save=button(actions,"저장",async()=>{if(this.saving)return;this.saving=true;save.disabled=true;const controls=Array.from(p.querySelectorAll?.("input,textarea,select,button")||[]);controls.forEach(x=>x.disabled=true);try{
      const manual=words(d.refs).map(s=>{const r=parseRef(s);if(!r)throw Error("구절 형식 확인: "+s);return r;});
      const from=parseRef(d.from),to=parseRef(d.to);
      // Automatically collect valid references; uncertain refs remain visible in raw note.
      const auto=refsFromText(d.body+"\n"+(d.kind==="말씀필기"?d.raw:"")),valid=[];for(const x of auto)if(await this.repo.valid(x))valid.push(x);
      const refs=uniqueRefs([...manual,...valid,...(d.kind==="관주"?[from,to]:[])]);
      const r={...d,refs,from,to,topics:words(d.topics),people:words(d.people),keywords:words(d.keywords)};
      if(d.kind==="말씀필기"&&!r.title.trim())r.title="말씀 필기";
      const result=await this.repo.saveRecord(r);this.draft=null;await this.repo.scanNotes();new Notice("저장 완료"+(result.warnings.length?" · "+result.warnings.length+"개 링크 생략":""));this.tab=d.returnTab|| (r.kind==="말씀필기"?"capture":r.kind==="관주"?"relations":"library");
    }finally{this.saving=false;save.disabled=false;controls.forEach(x=>x.disabled=false);if(!this.draft)await this.render();}},"bs-primary");
    button(actions,"작성 취소",()=>{const modal=new Modal(this.app);el(modal.contentEl,"h2","작성 중인 노트를 버릴까요?");button(modal.contentEl,"계속 작성",()=>modal.close());button(modal.contentEl,"버리기",()=>{modal.close();this.draft=null;return this.go("home");});modal.open();});
    message(p,"이 화면을 닫거나 앱을 종료하면 저장하지 않은 입력은 사라질 수 있습니다. 먼저 저장하세요.");
  }
}
class BibleStudyPlugin extends Plugin {
  async onload(){
    this.repo=new StudyRepository(this.app);
    this.registerView(VIEW,leaf=>new BibleStudyView(leaf,this));
    this.addRibbonIcon("book-open","Bible Study 열기",()=>this.activate().catch(e=>new Notice(e.message)));
    this.addCommand({id:"open-bible-study",name:"성경 연구 열기",callback:()=>this.activate().catch(e=>new Notice(e.message))});
    this.addCommand({id:"capture-sermon",name:"말씀 필기",callback:async()=>{try{const v=await this.activate();if(v instanceof BibleStudyView)await v.go("capture");}catch(e){new Notice(e.message);}}});
  }
  async activate(){
    this.repo.refreshChapters();await this.repo.scanNotes();
    let leaf=this.app.workspace.getLeavesOfType(VIEW)[0];
    if(!leaf){leaf=this.app.workspace.getLeaf(true);await leaf.setViewState({type:VIEW,active:true});}
    await this.app.workspace.revealLeaf(leaf);
    if(typeof leaf.loadIfDeferred==="function")await leaf.loadIfDeferred();
    if(leaf.view instanceof BibleStudyView)await leaf.view.render();
    return leaf.view;
  }
  onunload(){/* Obsidian manages registered views and commands. Never change vault files on unload. */}
}
module.exports=BibleStudyPlugin;
