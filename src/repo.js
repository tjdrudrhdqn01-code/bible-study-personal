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
