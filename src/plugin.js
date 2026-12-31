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
