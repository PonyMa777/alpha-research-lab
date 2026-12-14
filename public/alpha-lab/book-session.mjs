// The ticket lives only in this tab's memory, never in a draft or a cache key.
export function bookSession(send=globalThis.fetch) {
  let ticket='';
  return {
    get active() { return Boolean(ticket); },
    shared(user) { return user?.kind === 'shared'; },
    lock() { ticket=''; },
    async unlock(password) {
      const res=await send('/api/ideas/unlock',{method:'POST',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
      if(!res.ok)return res;
      const body=await res.json();
      if(!body.ticket)throw Error('invalid_response');
      ticket=body.ticket;
      return res;
    },
    async request(url,options) {
      if(!ticket)return send(url,options);
      const active=ticket;
      const res=await send(url,{...options,headers:{...options.headers,'X-Alpha-Book':active}});
      if(res.status===401 && active===ticket){
        ticket='';
        if(url.endsWith('/session'))return send(url,options);
      }
      return res;
    }
  };
}
