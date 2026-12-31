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
      const refs=uniqueRefs([...arr(meta.bs_refs).map(parseRef),...refsFromText(text)]);
      const name=f.basename||f.path.split("/").pop().replace(/\.md$/,"");
      rows.push({file:f,title:managed?String(meta.bs_title||name):name,kind:managed?String(meta.bs_kind||"본문연구"):legacyKind(f.path),managed,refs,
        topics:managed?arr(meta.bs_topics):f.path.includes("/단어/")?[name]:[],people:managed?arr(meta.bs_people):f.path.includes("/인물/")?[name]:[],
        keywords:managed?arr(meta.bs_keywords):arr(old.tags),body:text,relation:meta.bs_relation||"",from:parseRef(meta.bs_from||""),to:parseRef(meta.bs_to||""),source:meta.bs_source||"",status:meta.bs_status||"기존 자료",created:String(meta.bs_created||""),stub:!managed&&(!text.trim()||/^\s*\[\[(구약|신약)_인물\]\]\s*$/.test(text))});
    }
    if(epoch!==this.scanEpoch)return this.notes;
    this.notes=rows.sort((a,b)=>(b.created||"").localeCompare(a.created||"")||a.title.localeCompare(b.title,"ko"));return this.notes;
  }
  async ensureFolder(path){
    let at="";for(const part of path.split("/")){at=at?at+"/"+part:part;
      const ex=this.vault.getAbstractFileByPath(at);
      if(ex){if(!Array.isArray(ex.children))throw Error("폴더 위치에 파일이 존재: "+at);continue;}
      try{await this.vault.createFolder(at);}catch(e){const check=this.vault.getAbstractFileByPath(at);if(!check||!Array.isArray(check.children))throw e;}
    }
  }
  async saveRecord(r){
    if(!KINDS.includes(r.kind))throw Error("알 수 없는 분류");
    if(!r.title.trim())throw Error("제목을 입력하세요.");
    if(r.kind==="말씀필기"&&!r.raw.trim())throw Error("원본 필기를 입력하세요.");
    if(r.kind!=="말씀필기"&&!r.body.trim())throw Error("연구 내용을 입력하세요.");
    if(r.kind==="관주"&&(!r.from||!r.to||overlap(r.from,r.to)||!RELATIONS.includes(r.relation)))throw Error("서로 다른 두 구절과 관주 관계를 지정하세요.");
    r.refs=uniqueRefs(r.refs);
    const targets=new Map(),warnings=[];
    for(const x of r.refs){
      if(!await this.valid(x))throw Error("보관함에서 찾을 수 없는 구절: "+x.label);
      const t=await this.target(x);targets.set(x.key,t);if(!t)warnings.push(x.label+" (형식 문제로 직접 링크 생략)");
    }
    const linked=await this.linkText(r.body);
    r={...r,body:linked.text,created:new Date().toISOString()};
    const content=serializeRecord(r,x=>targets.get(x.key)?"[["+targets.get(x.key)+"|"+x.label+"]]":null);
    const folder=ROOT+"/"+r.kind;await this.ensureFolder(folder);
    const prefix=new Date().toISOString().replace(/[-:.TZ]/g,"").slice(0,17);
    let path=folder+"/"+prefix+" "+safeTitle(r.title)+".md",i=1;
    while(this.vault.getAbstractFileByPath(path))path=folder+"/"+prefix+" "+safeTitle(r.title)+" ("+i+++").md";
    const file=await this.vault.create(path,content);
    return {file,warnings:[...warnings,...linked.invalid.map(x=>x+" (자동 링크 생략)")]};
  }
}
