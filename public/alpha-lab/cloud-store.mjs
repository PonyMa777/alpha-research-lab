const PREFIX='ponyma777:alpha-cloud-drafts:v1:';
const ID=/^draft-[A-Za-z0-9][A-Za-z0-9_-]{0,149}$/;
const clone=value=>JSON.parse(JSON.stringify(value));
const canonical=value=>JSON.stringify(value,(_key,item)=>item && typeof item==='object' && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
const validCloud=value=>value && value.draft && ID.test(value.draft.id) && Number.isSafeInteger(value.revision) && value.revision>=1;

export class CloudDraftStore {
  constructor({onChange=()=>{},fetch=globalThis.fetch,storage,base='/api/ideas',crypto=globalThis.crypto,now=()=>Date.now()}={}) {
    // Native browser fetch must not be invoked with this store as its receiver.
    this._fetch=(...args)=>fetch(...args);
    try{this._storage=storage===undefined?globalThis.localStorage:storage;}catch{this._storage=null;}
    this._base=base.replace(/\/$/,'');this._crypto=crypto;this._now=now;this._onChange=onChange;
    this._user=null;this._records=new Map();this._imports={};this._generation=0;this._error=null;this._storageError=false;
    this._lastSave=null;
    this._writer=this._id('writer-');this._journalSequence=0;this._journalLast=new Map();this._activeWrites=new Set();
    this._corrupt=false;this._checking=false;this._syncing=false;this._run=null;this._again=false;this._retry=false;
  }
  get user(){return this._user?clone(this._user):null;}
  get error(){return this._error || [...this._records.values()].find(row=>row.error)?.error || null;}
  get storageError(){return this._storageError;}
  get lastSave(){return this._lastSave?clone(this._lastSave):null;}
  get records(){return [...this._records.values()].map(row=>({draft:clone(row.draft),revision:row.revision,
    pending:row.queue.length>0,conflict:row.conflict?clone(row.conflict):null,error:row.error||null,updated_at:row.updated_at||null,
    ackMutationId:row.ackMutationId||null,ackRevision:row.ackRevision||null,recoveredCopy:Boolean(row.recoveredCopy)}));}
  get status(){
    if(this._checking)return 'checking';if(!this._user)return 'anonymous';if(this._storageError)return 'storage_error';
    if([...this._records.values()].some(row=>row.conflict))return 'conflict';
    if(this.error)return 'error';if(this._syncing)return 'syncing';
    return [...this._records.values()].some(row=>row.queue.length)?'pending':'synced';
  }
  get snapshot(){return {user:this.user,status:this.status,error:this.error,storageError:this.storageError,records:this.records};}
  _emit(event=null){try{this._onChange({...this.snapshot,event});}catch{}}
  _key(owner=this._user?.id){return PREFIX+encodeURIComponent(owner);}
  _keys(prefix){
    if(typeof this._storage?.key!=='function' || typeof this._storage.length!=='number')throw new Error('storage_unavailable');
    const keys=[];for(let i=0;i<this._storage.length;i++){const key=this._storage.key(i);if(key?.startsWith(prefix))keys.push(key);}
    return keys;
  }
  _hash(text){
    return [2166136261,2246822519,3266489917,668265263].map(seed=>{
      let hash=seed;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
      return (hash>>>0).toString(16).padStart(8,'0');
    }).join('');
  }
  _receipt(mutationId){
    const raw=this._storage.getItem(this._key()+':receipt:'+encodeURIComponent(mutationId));
    if(!raw)return null;
    try{const value=JSON.parse(raw);return value.owner===this._user.id && ['acked','retired'].includes(value.kind)?value:null;}catch{return null;}
  }
  _writeReceipt(mutationId,value){
    try{
      const existing=this._receipt(mutationId);
      if(existing?.kind==='acked' && value.kind==='retired')return true;
      this._storage.setItem(this._key()+':receipt:'+encodeURIComponent(mutationId),JSON.stringify({owner:this._user.id,...value}));return true;
    }catch{this._storageError=true;this._error='storage_error';return false;}
  }
  _consumeReceipts(row){
    let retired=false;
    while(row.queue.length){
      const op=row.queue[0],receipt=this._receipt(op.mutationId);if(!receipt)break;
      row.queue.shift();
      if(receipt.kind==='acked'){
        row.revision=Math.max(row.revision,receipt.appliedRevision);
        if(row._journalWriter===this._writer){row.ackMutationId=op.mutationId;row.ackRevision=receipt.appliedRevision;}
        row.updated_at=receipt.updated_at;retired=false;
      }else retired=true;
      if(row.queue.length && row.queue[0].baseRevision===null)
        row.queue[0].baseRevision=receipt.kind==='acked'?receipt.appliedRevision:row.revision;
    }
    return !row.queue.length && retired;
  }
  _mergeJournals(){
    const prefix=this._key()+':journal:';const latest=new Map();
    const retiring=new Set([...this._records.values()].flatMap(row=>row._retires||[]));
    // A whole-cache snapshot may be stale, so it is never the only durable outbox.
    for(const [id,row] of this._records){
      if(this._activeWrites.has(id))continue;
      if(this._consumeReceipts(row))this._records.delete(id);
    }
    for(const key of this._keys(prefix)){
      let entry;try{entry=JSON.parse(this._storage.getItem(key)||'null');}catch{continue;}
      if(entry?.version!==1 || entry.owner!==this._user.id || typeof entry.writer!=='string' ||
        !Number.isSafeInteger(entry.sequence) || !entry.row?.draft || !ID.test(entry.row.draft.id) || !Array.isArray(entry.row.queue))continue;
      const group=entry.writer+'\0'+entry.row.draft.id;
      if(!latest.has(group) || latest.get(group).entry.sequence<entry.sequence)latest.set(group,{entry,key});
    }
    for(const {entry,key} of latest.values()){
      const row=clone(entry.row);row._journalWriter=entry.writer;row._journalSequence=entry.sequence;
      if(row.queue.length && row.queue.every(op=>retiring.has(op.mutationId)))continue;
      const retired=this._consumeReceipts(row);
      if(retired || !row.queue.length){this._storage.removeItem(key);continue;}
      const id=row.draft.id,existing=this._records.get(id);
      if(!existing || !existing.queue.length){this._records.set(id,row);continue;}
      if(existing._journalWriter===entry.writer){
        if(!this._activeWrites.has(id) && (existing._journalSequence||0)<entry.sequence)Object.assign(existing,row);
        continue;
      }
      if(canonical(existing.draft)===canonical(row.draft) &&
        canonical(existing.queue.map(op=>op.mutationId))===canonical(row.queue.map(op=>op.mutationId)))continue;
      // Independent tabs must never be mistaken for a single causal head/tail.
      // Keep the second saved branch under a stable recovery ID instead of rebasing it.
      const finalOp=row.queue.at(-1);
      const copyId='draft-recovered-'+this._hash(entry.writer+'\0'+id+'\0'+finalOp.mutationId);
      if(this._records.has(copyId))continue;
      const draft={...clone(row.draft),id:copyId};
      const mutationId='mutation-recovered-'+this._hash(copyId+'\0'+finalOp.mutationId);
      const receipt=this._receipt(mutationId);
      if(receipt){
        for(const op of row.queue)this._writeReceipt(op.mutationId,{kind:'retired',targetId:copyId});
        continue;
      }
      this._records.set(copyId,{draft,revision:0,updated_at:null,queue:[{...this._op(draft,0),mutationId}],conflict:null,error:null,
        recoveredCopy:true,_journalWriter:this._writer,_retires:row.queue.map(op=>op.mutationId)});
    }
    for(const key of this._keys(this._key()+':import:')){
      try{const marker=JSON.parse(this._storage.getItem(key)||'null');
        if(marker?.owner===this._user.id && typeof marker.sourceId==='string' && typeof marker.signature==='string' && ID.test(marker.id))
          this._imports[marker.sourceId]={signature:marker.signature,id:marker.id};
      }catch{}
    }
  }
  _id(prefix='draft-'){return prefix+(this._crypto?.randomUUID?.() || `${this._now()}-${Math.random().toString(16).slice(2)}`);}
  async _signature(value){
    const text=canonical(value);
    if(!this._crypto?.subtle)return text;
    const hash=await this._crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
    return [...new Uint8Array(hash)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  _op(draft,revision){return {draft:clone(draft),baseRevision:revision,mutationId:this._id('mutation-'),attempted:false,blocked:false};}
  _persist(){
    if(!this._user || this._corrupt)return false;
    try{
      this._mergeJournals();
      const prefix=this._key()+':journal:';
      // Each immutable snapshot has a unique writer/sequence key. A stale tab can
      // replace the cache but cannot erase another tab's durably saved pending text.
      for(const row of this._records.values()){
        if(!row.queue.length || row._journalWriter!==this._writer)continue;
        const snapshot=clone(row);delete snapshot._journalSequence;
        const signature=canonical(snapshot);const prior=this._journalLast.get(row.draft.id);
        if(prior?.signature===signature && this._storage.getItem(prior.key))continue;
        const sequence=++this._journalSequence;const key=prefix+this._writer+':'+sequence;
        row._journalSequence=sequence;
        this._storage.setItem(key,JSON.stringify({version:1,owner:this._user.id,writer:this._writer,sequence,row}));
        this._journalLast.set(row.draft.id,{key,signature});
        if(prior)this._storage.removeItem(prior.key);
      }
      // Retire old branches only after their independent copy is durable.
      for(const row of this._records.values())if(row._retires?.length){
        for(const mutationId of row._retires)if(!this._writeReceipt(mutationId,{kind:'retired',targetId:row.draft.id}))return false;
      }
      for(const [sourceId,marker] of Object.entries(this._imports)){
        this._storage.setItem(this._key()+':import:'+this._hash(sourceId+'\0'+marker.signature),JSON.stringify({owner:this._user.id,sourceId,...marker}));
      }
      this._storage.setItem(this._key(),JSON.stringify({version:1,owner:this._user.id,records:[...this._records.values()],imports:this._imports}));
      this._storageError=false;return true;
    }catch{this._storageError=true;this._error='storage_error';return false;}
  }
  _switchUser(user){
    const id=user?.id||null;
    if(id===this._user?.id){this._user=user?clone(user):null;return;}
    this._generation++;this._user=user?clone(user):null;this._records=new Map();this._imports={};
    this._lastSave=null;
    this._journalLast=new Map();
    this._error=null;this._storageError=false;this._corrupt=false;
    if(!id){this._emit();return;}
    try{
      const raw=this._storage.getItem(this._key(id));
      if(raw){
        const data=JSON.parse(raw);
        if(data.version!==1 || data.owner!==id || !Array.isArray(data.records))throw new Error('corrupt');
        for(const row of data.records){
          if(!row?.draft || !ID.test(row.draft.id) || !Number.isSafeInteger(row.revision) || row.revision<0 || !Array.isArray(row.queue))throw new Error('corrupt');
          if(row.queue.length>2 || row.queue.some((op,index)=>!op?.draft || op.draft.id!==row.draft.id || typeof op.mutationId!=='string' ||
            (index===0?(!Number.isSafeInteger(op.baseRevision)||op.baseRevision<0):op.baseRevision!==null)))throw new Error('corrupt');
          this._records.set(row.draft.id,clone(row));
          if(row.queue.length && !row._journalWriter)this._records.get(row.draft.id)._journalWriter=this._writer;
        }
        this._imports=data.imports && typeof data.imports==='object' && !Array.isArray(data.imports)?data.imports:{};
      }
      this._mergeJournals();
    }catch{this._storageError=true;this._error='storage_error';this._corrupt=true;}
    this._emit();
  }
  async _request(path,options={}){
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),15000);
    try{return await this._fetch(this._base+path,{credentials:'same-origin',cache:'no-store',redirect:'error',...options,signal:controller.signal});}
    finally{clearTimeout(timer);}
  }
  async _checkSession(){
    const res=await this._request('/session');
    if(!res.ok)throw new Error('session_unavailable');
    const body=await res.json();
    if(body.user!==null && (!body.user || typeof body.user.id!=='string' || !body.user.id))throw new Error('invalid_response');
    this._switchUser(body.user);return this._user;
  }
  async start(){return this.sync();}
  sync({retry=false}={}){
    this._again=true;this._retry=this._retry||retry;
    if(this._run)return this._run;
    this._run=(async()=>{
      let passes=0;
      do{
        this._again=false;const force=this._retry;this._retry=false;
        if(!await this._cycle(force))break;
      }while(this._again && ++passes<3);
    })().finally(()=>{this._run=null;this._syncing=false;this._checking=false;this._emit();});
    return this._run;
  }
  async _cycle(retry){
    this._checking=true;this._error=null;this._emit();
    try{await this._checkSession();}catch(error){this._error=error.message==='invalid_response'?'invalid_response':'network';return false;}
    finally{this._checking=false;}
    if(!this._user){this._emit();return false;}
    const owner=this._user.id,generation=this._generation;
    this._syncing=true;this._emit();
    if(retry)for(const row of this._records.values()){for(const op of row.queue)op.blocked=false;row.error=null;}
    if(this._corrupt || !this._persist()){this._emit();return false;}
    try{
      const res=await this._request('',{headers:{'X-Idea-Account':owner}});
      if(res.status===401 || res.status===409){await this._checkSession();return false;}
      if(!res.ok){this._error=res.status===429?'rate_limited':'unavailable';return false;}
      const body=await res.json();
      if(generation!==this._generation)return false;
      if(body.user_id!==owner){await this._checkSession();this._error='account_changed';return false;}
      if(!Array.isArray(body.ideas) || body.ideas.some(row=>!validCloud(row)))throw new Error('invalid_response');
      const remoteIds=new Set();
      for(const remote of body.ideas){
        remoteIds.add(remote.draft.id);const existing=this._records.get(remote.draft.id);
        if(existing?.queue.length || existing?.conflict)continue;
        if(existing && remote.revision<existing.revision)continue;
        this._records.set(remote.draft.id,{draft:clone(remote.draft),revision:remote.revision,updated_at:remote.updated_at,queue:[],conflict:null,error:null,
          ackMutationId:existing?.ackMutationId||null,ackRevision:existing?.ackRevision||null});
      }
      // A previously acknowledged cache is retained if a remote record goes missing.
      // A create-only retry can recover it; it cannot overwrite another device's record.
      for(const row of this._records.values())if(!remoteIds.has(row.draft.id) && !row.queue.length && !row.conflict){
        row.queue=[this._op(row.draft,0)];row.error=null;
      }
      if(!this._persist())return false;
      for(const id of [...this._records.keys()]){
        if(generation!==this._generation)return false;
        if(!await this._push(id,owner,generation))return false;
      }
      this._emit();return true;
    }catch(error){this._error=error.message==='invalid_response'?'invalid_response':'network';this._emit();return false;}
    finally{this._syncing=false;}
  }
  async _push(id,owner,generation){
    this._activeWrites.add(id);
    try{return await this._pushUnlocked(id,owner,generation);}finally{this._activeWrites.delete(id);}
  }
  async _pushUnlocked(id,owner,generation){
    for(let sent=0;sent<2;sent++){
      const row=this._records.get(id);const op=row?.queue[0];
      if(!op || op.blocked || row.conflict)return true;
      if(generation!==this._generation || this._user?.id!==owner)return false;
      op.attempted=true;if(!this._persist())return false;
      let res,body;
      try{
        res=await this._request('/'+encodeURIComponent(id),{method:'PUT',headers:{'Content-Type':'application/json','X-Idea-Account':owner},
          body:JSON.stringify({draft:op.draft,expected_revision:op.baseRevision,mutation_id:op.mutationId})});
        body=await res.json();
      }catch{row.error='network';this._error='network';this._persist();this._emit();return false;}
      if(generation!==this._generation || this._user?.id!==owner)return false;
      if(res.status===401 || body.code==='ACCOUNT_CHANGED'){
        await this._checkSession();return false;
      }
      if(res.ok){
        if(body.user_id!==owner || !validCloud(body) || body.draft.id!==id || !Number.isSafeInteger(body.applied_revision) || body.applied_revision<1 || body.applied_revision>body.revision){
          row.error='invalid_response';this._error='invalid_response';this._persist();return false;
        }
        if(row.queue[0]?.mutationId!==op.mutationId)return false;
        if(!this._writeReceipt(op.mutationId,{kind:'acked',appliedRevision:body.applied_revision,updated_at:body.updated_at}))return false;
        row.queue.shift();row.revision=body.revision;row.updated_at=body.updated_at;row.error=null;
        const ownWriter=row._journalWriter===this._writer;
        if(ownWriter){row.ackMutationId=op.mutationId;row.ackRevision=body.applied_revision;}
        if(row.queue.length)row.queue[0].baseRevision=body.applied_revision;
        else row.draft=clone(body.draft);
        if(!this._persist())return false;
        this._emit({reason:ownWriter?'ack':'remote_ack',id,revision:body.applied_revision,mutation_id:op.mutationId});continue;
      }
      if(res.status===409 && validCloud(body.current) && body.current.draft.id===id && body.user_id===owner){
        row.conflict=clone(body.current);row.error='revision_conflict';op.blocked=true;
      }else{
        row.error=body.error || (res.status===429?'rate_limited':res.status>=500?'unavailable':'save_rejected');
        op.blocked=res.status<500 && res.status!==408;
      }
      this._error=row.error;this._persist();this._emit();return false;
    }
    return true;
  }
  save(draft,{baseRevision}={}){
    if(!this._user){this._error='signin_required';this._emit();return false;}
    if(!draft || !ID.test(draft.id)){this._error='invalid_draft';this._emit();return false;}
    if(baseRevision!==undefined && (!Number.isSafeInteger(baseRevision) || baseRevision<0)){this._error='invalid_revision';this._emit();return false;}
    const value=clone(draft);let row=this._records.get(value.id);
    if(row?.queue.length && row._journalWriter && row._journalWriter!==this._writer){
      row={draft:value,revision:row.revision,queue:[],conflict:null,error:null,updated_at:row.updated_at};this._records.set(value.id,row);
    }
    if(!row){row={draft:value,revision:0,queue:[],conflict:null,error:null,updated_at:null};this._records.set(value.id,row);}
    row.draft=value;row._journalWriter=this._writer;
    if(row.conflict){
      row.error='revision_conflict';
      const head=row.queue[0];row.queue=head?[head,this._op(value,null)]:[this._op(value,baseRevision??row.revision)];
    }
    else{
      const head=row.queue[0];
      if(!head)row.queue=[this._op(value,baseRevision??row.revision)];
      else if(!head.attempted || head.blocked)row.queue=[this._op(value,head.baseRevision)];
      else row.queue=[head,this._op(value,null)];
      row.error=null;
    }
    const operation=row.conflict?null:row.queue.at(-1);
    this._lastSave={id:value.id,mutation_id:operation?.mutationId||null,draft:clone(value)};
    this._error=null;const saved=this._persist();this._emit();if(saved)void this.sync();return saved;
  }
  async importLegacy(drafts){
    const intendedOwner=this._user?.id;
    try{await this._checkSession();}catch{this._error='network';this._emit();return 0;}
    if(!this._user){this._error='signin_required';this._emit();return 0;}
    if(intendedOwner && intendedOwner!==this._user.id){this._error='account_changed';this._emit();return 0;}
    const owner=this._user.id,generation=this._generation;
    let count=0;
    for(const source of Array.isArray(drafts)?drafts:[]){
      if(!source || !ID.test(source.id))continue;
      const signature=await this._signature(source);
      if(generation!==this._generation || this._user?.id!==owner)return 0;
      try{
        const marker=JSON.parse(this._storage.getItem(this._key()+':import:'+this._hash(source.id+'\0'+signature))||'null');
        if(marker?.owner===owner && marker.sourceId===source.id && marker.signature===signature && ID.test(marker.id)){
          this._imports[source.id]={signature,id:marker.id};continue;
        }
      }catch{}
      if(this._imports[source.id]?.signature===signature && this._records.has(this._imports[source.id].id))continue;
      let value=clone(source),existing=this._records.get(value.id);
      if(existing && canonical(existing.draft)===canonical(source)){this._imports[source.id]={signature,id:value.id};continue;}
      if(existing)value={...value,id:this._id()};
      this._records.set(value.id,{draft:value,revision:0,queue:[this._op(value,0)],conflict:null,error:null,updated_at:null,_journalWriter:this._writer});
      this._imports[source.id]={signature,id:value.id};count++;
    }
    this._error=null;const saved=this._persist();this._emit();if(saved)void this.sync();return saved?count:0;
  }
  keepBoth(id){
    const row=this._records.get(id);if(!this._user || !row?.conflict)return null;
    const remote=row.conflict;const now=new Date(this._now()).toISOString();
    const value={...clone(row.draft),id:this._id(),created_at:now,updated_at:now};
    this._records.set(id,{draft:clone(remote.draft),revision:remote.revision,updated_at:remote.updated_at,queue:[],conflict:null,error:null});
    this._records.set(value.id,{draft:value,revision:0,updated_at:null,queue:[this._op(value,0)],conflict:null,error:null,
      _journalWriter:this._writer,_retires:row.queue.map(op=>op.mutationId)});
    this._lastSave={id:value.id,mutation_id:this._records.get(value.id).queue[0].mutationId,draft:clone(value)};
    this._error=null;const saved=this._persist();this._emit();if(saved)void this.sync();return saved?clone(value):null;
  }
  stashEditor(userId,draft,{baseRevision=null}={}){
    if(typeof userId!=='string' || !userId || !draft)return false;
    try{this._storage.setItem(this._key(userId)+':editor',JSON.stringify({owner:userId,draft:clone(draft),baseRevision,saved_at:new Date(this._now()).toISOString()}));return true;}
    catch{this._storageError=true;this._error='storage_error';this._emit();return false;}
  }
  readEditorStash(userId){
    return this.readEditorSnapshot(userId)?.draft||null;
  }
  readEditorSnapshot(userId){
    if(!this._user || this._user.id!==userId)return null;
    try{const value=JSON.parse(this._storage.getItem(this._key(userId)+':editor')||'null');return value?.owner===userId?{draft:clone(value.draft),baseRevision:value.baseRevision??null,saved_at:value.saved_at}:null;}
    catch{return null;}
  }
}
