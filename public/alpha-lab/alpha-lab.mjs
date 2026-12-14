import {CloudDraftStore} from './cloud-store.mjs?v=sync-1';
import {makeResearchDraft, matchesCard} from './drafts.mjs';

// Enable only after the repository has been created and verified.
const PROJECT_REPO = 'https://github.com/PonyMa777/alpha-research-lab';
const PRINCIPLES_URL = 'https://github.com/PonyMa777/alpha-research-lab';
const LANGUAGE_KEY = 'ponyma777:language';
const DRAFTS_KEY = 'ponyma777:alpha-research-drafts:v1';
const FAMILY_LABELS = {
  anomaly:{en:'Return anomalies',zh:'收益异象'},
  factor:{en:'Factor premia & strategies',zh:'因子溢价与策略'},
  template:{en:'Strategy templates',zh:'策略模板'}
};
const copy = {
  en: {
    skip:'Skip to research ideas', markets:'Market workspace', backtests:'Backtest workbench', principles:'Project principles',
    eyebrow:'ALPHA RESEARCH LAB', title:'Good research starts with a question.', intro:'Explore classic strategy ideas, understand where they can fail, and develop your own hypothesis.', freedom:'Keep ideas open. Make execution precise when you are ready to test.',
    blankDraft:'Start a research draft', savedDrafts:'Saved drafts', stage:'FIRST STEP', noteTitle:'Inspiration before implementation.', noteBody:'These cards summarize published research. They are not complete trading systems, and this site has not revalidated their returns.', readRules:'Read how an idea becomes a testable strategy',
    libraryEyebrow:'RESEARCH LIBRARY', libraryTitle:'Classic ideas. Open questions.', libraryHelp:'Choose a study for a research starting point.', searchLabel:'Search ideas', searchPlaceholder:'Momentum, earnings, value...', categoryLabel:'Research family', allCategories:'All research families', loading:'Loading research...', empty:'No matching studies. Try a different term or research family.', loadError:'The research library could not be loaded. Reload the page to try again.',
    nextEyebrow:'YOUR NEXT QUESTION', nextTitle:'An unfinished idea is welcome here.', nextBody:'Save what you think might happen and why. Entry, exit, position sizing and risk rules can remain undecided in a research draft. The execution checks apply later, before a real backtest.', footer:'Historical research is inspiration, not evidence of a current trading edge.', sourceProject:'View the research project',
    details:'How to research it', construction:'A research starting point', data:'Data you would need', limitations:'Why it might fail', questions:'Questions to explore', sources:'Original research', fromCard:'Create a research draft',
    draftEyebrow:'RESEARCH DRAFT', draftTitle:'Capture the hypothesis.', draftIntro:'This is a local research note, not an executable strategy. Unknown details can stay blank.', draftName:'Working title', namePlaceholder:'A question worth testing', hypothesisLabel:'What might happen, and why?', hypothesisPlaceholder:'Describe the mechanism you want to investigate...', questionLabel:'What would you investigate next?', optionalRules:'Execution details — optional at this stage', universeLabel:'Market or instruments', frequencyLabel:'Data frequency', periodLabel:'Research period', sizingLabel:'Position sizing', entryLabel:'Entry rule', exitLabel:'Exit rule', executionLabel:'Signal and execution timing', costLabel:'Fees and trading-cost assumptions', riskLabel:'Hard drawdown rule', riskUndecided:'Not decided', riskNone:'No hard drawdown rule', riskCustom:'Specify a rule', riskRuleLabel:'Drawdown rule or open question', saveDraft:'Save in this browser', copyDraft:'Copy draft', close:'Close', savedTitle:'Saved research drafts',
    storageNote:'Drafts stay in this browser. They are not sent to an AI service or a backtest engine. Clearing site data removes local drafts.', savedEmpty:'No drafts saved in this browser yet.', untitled:'Untitled research idea', saved:'Draft saved in this browser. Nothing was submitted for execution.', storageError:'This browser could not save the draft. Use Copy draft to keep a copy.', copied:'Draft copied. It is still a research note, not an executable strategy.', copyFallback:'Automatic copying is unavailable. Select and copy the draft below.',
    resultCount:(shown,total)=>`${shown} of ${total} studies`, dateLabel:'Updated'
  },
  zh: {
    skip:'跳到研究灵感', markets:'行情工作区', backtests:'回测工作台', principles:'研究原则',
    eyebrow:'ALPHA 研究实验室', title:'好的研究，从一个问题开始。', intro:'阅读经典策略的思路，理解它们可能失效的原因，再提出你自己的假设。', freedom:'想法阶段保持开放，准备测试时再把执行规则写清楚。',
    blankDraft:'开始研究草稿', savedDrafts:'已保存草稿', stage:'第一步', noteTitle:'先找灵感，再做实现。', noteBody:'这些卡片概括已发表的研究，并非完整交易系统。本站尚未重新验证其收益表现。', readRules:'了解如何将想法变成可测试的策略',
    libraryEyebrow:'研究灵感库', libraryTitle:'经典思路，开放问题。', libraryHelp:'选择一项研究，作为继续探索的起点。', searchLabel:'搜索研究', searchPlaceholder:'动量、财报、价值……', categoryLabel:'研究类型', allCategories:'全部研究类型', loading:'正在加载研究……', empty:'没有匹配的研究，请尝试其他关键词或研究类型。', loadError:'研究资料暂时无法加载，请刷新页面重试。',
    nextEyebrow:'你的下一个问题', nextTitle:'还没想完整，也可以先记下来。', nextBody:'先记录你认为会发生什么，以及为什么。研究草稿中的买点、卖点、仓位和风险规则可以暂时留空；真正运行回测前，再检查执行条件。', footer:'历史研究提供灵感，不代表当前仍有可交易的优势。', sourceProject:'查看研究项目',
    details:'如何继续研究', construction:'研究起点', data:'需要哪些数据', limitations:'为什么可能失效', questions:'值得继续追问', sources:'原始研究', fromCard:'以此创建研究草稿',
    draftEyebrow:'研究草稿', draftTitle:'先记下这个假设。', draftIntro:'这是本地研究笔记，不是可执行策略。不确定的细节可以先留空。', draftName:'暂定标题', namePlaceholder:'一个值得测试的问题', hypothesisLabel:'你认为会发生什么？为什么？', hypothesisPlaceholder:'描述你想研究的机制……', questionLabel:'下一步想验证什么？', optionalRules:'执行细节——这个阶段可以不填', universeLabel:'市场或交易标的', frequencyLabel:'数据频率', periodLabel:'研究区间', sizingLabel:'仓位设定', entryLabel:'买入或入场规则', exitLabel:'卖出或离场规则', executionLabel:'信号形成与成交时点', costLabel:'手续费与交易成本假设', riskLabel:'硬性回撤规则', riskUndecided:'尚未决定', riskNone:'不设置硬性回撤规则', riskCustom:'填写具体规则', riskRuleLabel:'回撤规则或待解决的问题', saveDraft:'保存在此浏览器', copyDraft:'复制草稿', close:'关闭', savedTitle:'已保存的研究草稿',
    storageNote:'草稿仅保存在当前浏览器，不会发给 AI 服务或回测引擎。清除网站数据会移除本地草稿。', savedEmpty:'此浏览器还没有保存研究草稿。', untitled:'未命名研究想法', saved:'草稿已保存在当前浏览器，没有提交任何执行任务。', storageError:'此浏览器无法保存草稿，请用“复制草稿”保留内容。', copied:'已复制草稿。它仍是研究笔记，不是可执行策略。', copyFallback:'当前无法自动复制，请选中并复制下方草稿。',
    resultCount:(shown,total)=>`共 ${total} 项研究，显示 ${shown} 项`, dateLabel:'更新于'
  }
};

Object.assign(copy.en, {
  draftIntro:'Keep an unfinished research idea. Save locally, or unlock shared drafts to sync it across devices.',
  storageNote:'Anyone with the password can read and edit shared drafts. Browser-only drafts are uploaded only when you choose to sync them. Saving never runs AI or a backtest.',
  saved:'Saved only in this browser. Unlock shared drafts to sync across devices.', saveCloud:'Save & sync',
  signOut:'Sign out', syncNow:'Sync now', syncLocal:'Sync browser drafts',
  checking:'Checking drafts…', anonymous:'Shared drafts',

  signedAs:'Signed in as ', syncing:'Syncing…', synced:'Synced.', pending:'Saved locally. Waiting to sync.',
  conflict:'Another device saved a different version. Your changes are kept locally.', cloudError:'Sync is unavailable. Your local changes are kept; use Sync now to retry.',
  accountDrafts:'Cloud drafts', browserDrafts:'Browser-only drafts / original local backups', keepBoth:'Keep both versions',
  accountChanged:'The account changed. The previous account’s unfinished edit was kept on this device.',
  unsaved:'You have unsaved changes. Leave this draft?', imported:'Browser drafts queued for sync. Original local copies are unchanged.',
  noAccountDrafts:'No cloud drafts yet.', recovered:'An unfinished edit was recovered from this device.', restoreEdit:'Restore unfinished edit'
});
Object.assign(copy.zh, {
  draftIntro:'还没想完整也可以记录。可保存在本机，或解锁后在手机和电脑间同步。',
  storageNote:'知道密码的人都能查看和修改共享草稿。本机旧草稿只在你选择同步时上传；保存不会调用 AI 或运行回测。',
  saved:'仅保存在当前浏览器。解锁后可跨设备同步。', saveCloud:'保存并同步',
  signOut:'退出登录', syncNow:'立即同步', syncLocal:'同步本机草稿',
  checking:'正在检查草稿本状态……', anonymous:'共享草稿本',

  signedAs:'当前账号：', syncing:'正在同步……', synced:'已同步。', pending:'已存本机，等待同步。',
  conflict:'另一台设备保存了不同版本。你的修改已保留在本机。', cloudError:'暂时无法同步，本机修改仍保留；可点击“立即同步”重试。',
  accountDrafts:'云端草稿', browserDrafts:'仅在此浏览器 / 原本机备份', keepBoth:'保留两个版本',
  accountChanged:'账号已切换。上一账号未完成的编辑已保存在本机。',
  unsaved:'当前修改尚未保存，确定离开这份草稿吗？', imported:'本机草稿已加入云端同步队列，原本机副本保留。',
  noAccountDrafts:'云端还没有草稿。', recovered:'已恢复本机未完成的编辑。', restoreEdit:'恢复未完成编辑'
});

const $ = id => document.getElementById(id);
const cardsElement = $('cards');
const search = $('search');
const category = $('category');
const dialog = $('draft-dialog');
const form = $('draft-form');
let locale = 'en';
let catalog = {cards:[]};
let catalogState = 'loading';
let currentDraft = null;
let savedDrafts = readSavedDrafts();
let draftMessage = '';
let cloud = null;
let lastAccount = null;
let editorAccount = null;
let editorRevision = 0;
let formSnapshot = '';
const editorBackups = new Map();
try { locale = localStorage.getItem(LANGUAGE_KEY) === 'zh' ? 'zh' : 'en'; } catch {}
const t = key => copy[locale][key];
const local = value => value?.[locale] ?? value?.en ?? '';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function appendList(parent, heading, values) {
  parent.append(element('h3', heading));
  const list = element('ul');
  for (const value of values || []) list.append(element('li', value));
  parent.append(list);
}
function sourceLink(source) {
  const a = element('a', source.title);
  try {
    const url = new URL(source.url);
    if (!['https:', 'http:'].includes(url.protocol)) return element('span', source.title);
    a.href = url.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  } catch { return element('span', source.title); }
  return a;
}
function renderCategories() {
  const selected = category.value;
  const categories = new Map(catalog.cards.map(card => [card.category.id, card.category]));
  category.replaceChildren(new Option(t('allCategories'), 'all'));
  for (const [id, value] of categories) category.add(new Option(local(FAMILY_LABELS[id] || value), id));
  if (categories.has(selected)) category.value = selected;
}
function renderCards() {
  if (catalogState !== 'ready') {
    $('results-status').textContent = t(catalogState === 'error' ? 'loadError' : 'loading');
    $('empty').hidden = true;
    return;
  }
  const openCards = new Set([...cardsElement.querySelectorAll('details[open]')].map(d => d.dataset.card));
  const cards = catalog.cards.filter(card => matchesCard(card, search.value, category.value));
  cardsElement.replaceChildren();
  for (const card of cards) {
    const article = element('article', null, 'alpha-card');
    article.dataset.cardId = card.id;
    const meta = element('div', null, 'card-meta');
    meta.append(element('span', local(card.category)), element('span', String(card.year)));
    const title = element('h2', local(card.name));
    const hypothesis = element('p', local(card.hypothesis), 'hypothesis');
    const status = element('p', local(card.status || catalog.status), 'research-status');
    const details = element('details');
    details.dataset.card = card.id;
    details.open = openCards.has(card.id);
    details.append(element('summary', t('details')));
    const body = element('div', null, 'card-detail');
    body.append(element('h3', t('construction')), element('p', local(card.construction)));
    appendList(body, t('data'), local(card.data));
    appendList(body, t('limitations'), local(card.limitations));
    appendList(body, t('questions'), local(card.questions));
    body.append(element('h3', t('sources')));
    const sources = element('ul', null, 'sources');
    for (const source of card.sources) { const item = element('li'); item.append(sourceLink(source)); sources.append(item); }
    body.append(sources);
    details.append(body);
    const draft = element('button', t('fromCard'), 'draft-from-card');
    draft.type = 'button';
    draft.addEventListener('click', () => startDraft(card));
    article.append(meta, title, hypothesis, status, details, draft);
    cardsElement.append(article);
  }
  $('results-status').textContent = t('resultCount')(cards.length, catalog.cards.length);
  $('empty').hidden = cards.length !== 0;
}
function setLocale(next, persist = true) {
  locale = next === 'zh' ? 'zh' : 'en';
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  document.title = locale === 'zh' ? 'Alpha 研究实验室 | Pony Ma' : 'Alpha Research Lab | Pony Ma';
  document.querySelector('.language-switch').setAttribute('aria-label', locale === 'zh' ? '语言' : 'Language');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-placeholder]')) node.placeholder = t(node.dataset.placeholder);
  for (const node of document.querySelectorAll('[data-aria]')) node.setAttribute('aria-label', t(node.dataset.aria));
  for (const button of document.querySelectorAll('[data-lang]')) button.setAttribute('aria-pressed', String(button.dataset.lang === locale));
  if (persist) { try { localStorage.setItem(LANGUAGE_KEY, locale); } catch {} }
  if (catalogState === 'ready') renderCategories();
  renderCards();
  renderSavedDrafts();
  renderSyncPanels();
  if (draftMessage) $('draft-status').textContent = t(draftMessage);
}
function readSavedDrafts() {
  try {
    const value = JSON.parse(localStorage.getItem(DRAFTS_KEY) || '[]');
    return Array.isArray(value) ? value.filter(d => d && typeof d.id === 'string' && d.status === 'research_draft') : [];
  } catch { return []; }
}
function showDialog() {
  if (!dialog.open) { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', ''); }
  renderSavedDrafts();
}
function fingerprint() { return JSON.stringify([...new FormData(form).entries()]); }
function canLeave() { return !dialog.open || !formSnapshot || fingerprint() === formSnapshot || confirm(t('unsaved')); }
function startDraft(card = null) {
  if (!canLeave()) return;
  form.reset();
  currentDraft = makeResearchDraft({}, {source:card ? {card_id:card.id,study_name:card.name.en,sources:card.sources}:null});
  if (card) {
    form.elements.title.value = local(card.name);
    form.elements.hypothesis.value = local(card.hypothesis);
    form.elements.researchQuestion.value = (local(card.questions)||[])[0]||'';
  }
  editorAccount = cloud?.user?.id || null; editorRevision = 0;
  $('risk-rule-field').hidden = true; $('copy-output').hidden = true;
  draftMessage = ''; $('draft-status').textContent = '';
  formSnapshot = fingerprint(); showDialog(); form.elements.title.focus();
}
function draftFromForm() {
  return makeResearchDraft(Object.fromEntries(new FormData(form)), {
    id:currentDraft?.id, created_at:currentDraft?.created_at, source:currentDraft?.source || null
  });
}
function loadDraft(draft, owner = null, revision = 0, focusTitle = true) {
  if (!canLeave()) return;
  currentDraft = draft;
  editorAccount = owner; editorRevision = revision;
  const mapping = {title:'title',hypothesis:'hypothesis',researchQuestion:'research_question',universe:'market_or_instruments',frequency:'data_frequency',period:'research_period',entry:'entry_rule',exit:'exit_rule',sizing:'position_sizing',execution:'signal_and_execution_timing',costs:'cost_assumptions'};
  for (const [field, key] of Object.entries(mapping)) form.elements[field].value = draft[key] || '';
  form.elements.riskMode.value = ['undecided','none','custom'].includes(draft.drawdown_policy?.mode) ? draft.drawdown_policy.mode : 'undecided';
  form.elements.riskRule.value = draft.drawdown_policy?.rule || '';
  $('risk-rule-field').hidden = form.elements.riskMode.value !== 'custom';
  $('copy-output').hidden = true;
  draftMessage = '';
  $('draft-status').textContent = '';
  formSnapshot = fingerprint();
  if(focusTitle)form.elements.title.focus();
}
function draftButton(draft, owner, revision, state) {
  const button=element('button',draft.title||t('untitled'),'saved-draft'); button.type='button';
  const date=new Date(draft.updated_at);
  if(Number.isFinite(date.getTime()))button.append(element('small',`${t('dateLabel')} ${date.toLocaleDateString(locale==='zh'?'zh-CN':'en-US')}`));
  if(state)button.append(element('small',state));
  button.addEventListener('click',()=>loadDraft(draft,owner,revision));return button;
}
function renderSavedDrafts() {
  const container=$('saved-list');container.replaceChildren();
  if(cloud?.user){
    container.append(element('h4',t('accountDrafts')));
    const records=cloud.records.sort((a,b)=>String(b.draft.updated_at).localeCompare(String(a.draft.updated_at)));
    if(!records.length)container.append(element('p',t('noAccountDrafts'),'saved-empty'));
    for(const row of records){
      const wrap=element('div',null,'saved-account-row');
      wrap.append(draftButton(row.draft,cloud.user.id,row.revision,t(row.conflict?'conflict':row.pending?'pending':'synced')));
      if(row.conflict){
        const both=element('button',t('keepBoth'),'secondary');both.type='button';
        both.addEventListener('click',()=>{const draft=cloud.keepBoth(row.draft.id);if(draft)loadDraft(draft,cloud.user.id,0);});
        wrap.append(both);
      }
      container.append(wrap);
    }
  }
  if(savedDrafts.length)container.append(element('h4',t('browserDrafts')));
  for(const draft of [...savedDrafts].sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))))container.append(draftButton(draft,null,0));
  if(!savedDrafts.length&&!cloud?.user)container.append(element('p',t('savedEmpty'),'saved-empty'));
}
function updateDraftStatus() {
  const newer=latestEditorRow(cloud?.records);
  if(newer && fingerprint()!==formSnapshot){
    $('draft-status').textContent=word('另一台设备已更新这条草稿。你尚未保存的修改仍在这里。','Updated on another device. Your unsaved edits are still here.');
    return;
  }
  if(draftMessage){$('draft-status').textContent=t(draftMessage);return;}
  const row=cloud?.records.find(row=>row.draft.id===currentDraft?.id);
  if(row&&editorAccount===cloud?.user?.id)$('draft-status').textContent=t(cloud.storageError?'storageError':row.conflict?'conflict':row.pending?(row.error?'cloudError':'pending'):'synced');
}
let ticket='';
const word=(zh,en)=>locale==='zh'?zh:en;
function bookForm(){
  const box=element('form',null,'sync-actions');
  const field=element('input');field.type='password';field.autocomplete='current-password';field.required=true;field.maxLength=128;
  field.placeholder=word('共享密码','Shared password');field.setAttribute('aria-label',field.placeholder);
  field.style.cssText='width:14rem;max-width:100%;min-width:0;padding:.65rem;border:1px solid var(--line);border-radius:.35rem;background:white;color:#192d47;font-size:1rem';
  const open=element('button',word('解锁草稿本','Unlock drafts'),'sync-login');open.type='submit';
  const err=element('span',null,'sync-detail');err.setAttribute('role','alert');
  box.append(field,open,err);
  box.addEventListener('submit',async event=>{
    event.preventDefault();if(open.disabled)return;
    open.disabled=true;err.textContent='';
    try{
      const res=await fetch('/api/ideas/unlock',{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:field.value})});
      if(res.status===401){err.textContent=word('密码不正确','Incorrect password');field.select();return;}
      if(res.status===429){err.textContent=word('请一分钟后再试','Try again in one minute');return;}
      if(!res.ok)throw Error();
      const body=await res.json();if(!body.ticket)throw Error();
      field.value='';ticket=body.ticket;await cloud.sync({retry:true});
      if(ticket&&cloud.user?.id!=='shared:alpha-book:v1')await cloud.sync({retry:true});
    }catch{err.textContent=word('暂时无法连接，请重试','Connection failed. Please retry.');}
    finally{open.disabled=false;}
  });
  return box;
}
function renderSyncPanels() {
  for(const panel of document.querySelectorAll('[data-sync-panel]')){
    if(cloud?.user?.id!=='shared:alpha-book:v1' && !ticket && (panel.querySelector('input')?.value||panel.contains(document.activeElement)) && panel.lang===locale)continue;
    panel.lang=locale;panel.replaceChildren();
    const state=cloud?.status||'checking';const user=cloud?.user;
    const status=element('p',user?t('signedAs')+user.display_name:t(state==='checking'?'checking':cloud?.error?'cloudError':'anonymous'),'sync-caption');
    if(user?.id==='shared:alpha-book:v1')status.textContent=word('共享草稿本已解锁','Shared drafts unlocked');
    panel.append(status);
    const actions=element('div',null,'sync-actions');
    if(user){
      const note=element('span',t(state==='synced'?'synced':state==='conflict'?'conflict':state==='syncing'?'syncing':state==='checking'?'checking':state==='error'?'cloudError':state==='storage_error'?'storageError':'pending'),'sync-detail');
      panel.append(note);
      const refresh=element('button',t('syncNow'),'secondary');refresh.type='button';refresh.disabled=state==='syncing'||state==='checking';
      refresh.addEventListener('click',()=>cloud.sync({retry:true}));actions.append(refresh);
      if(savedDrafts.length){
        const migrate=element('button',t('syncLocal'),'secondary');migrate.type='button';migrate.disabled=state==='syncing'||state==='checking';
        migrate.addEventListener('click',async()=>{const owner=user.id;migrate.disabled=true;try{await cloud.importLegacy(savedDrafts);draftMessage=cloud.user?.id!==owner?'accountChanged':cloud.storageError?'storageError':cloud.error?'cloudError':'imported';}catch{draftMessage='cloudError';}updateDraftStatus();});actions.append(migrate);
      }
      if(user.id==='shared:alpha-book:v1'){
        const lock=element('button',word('锁定','Lock'),'secondary');lock.type='button';protectAccountNavigation(lock);
        lock.addEventListener('click',e=>{if(!e.defaultPrevented){ticket='';location.reload();}});actions.append(lock);
      }else{
        const leave=element('a',t('signOut'));leave.href='/signout-with-chatgpt?return_to=%2Falpha-lab%2F';leave.target='_top';protectAccountNavigation(leave);actions.append(leave);
        panel.append(bookForm());
      }
      const recovery=editorBackups.get(user.id)||cloud.readEditorSnapshot?.(user.id);
      if(recovery?.draft){const restore=element('button',t('restoreEdit'),'secondary');restore.type='button';restore.addEventListener('click',()=>{loadDraft(recovery.draft,user.id,recovery.baseRevision||0);draftMessage='recovered';updateDraftStatus();});actions.append(restore);}
    }else if(state!=='checking'){
      panel.append(bookForm());
      if(cloud?.error){const retry=element('button',t('syncNow'),'secondary');retry.type='button';retry.addEventListener('click',()=>cloud.sync({retry:true}));actions.append(retry);}
    }
    panel.append(actions);
  }
  const save=form.querySelector('[type=submit]');save.textContent=t(cloud?.user?'saveCloud':'saveDraft');
  updateDraftStatus();
}
function latestEditorRow(records){
  if(!dialog.open || !currentDraft || !editorAccount || editorAccount!==cloud?.user?.id)return null;
  return records?.find(row=>row.draft.id===currentDraft.id && row.revision>editorRevision &&
    !row.pending && !row.conflict && !row.error);
}
function onCloudChange(snapshot) {
  const owner=snapshot.user?.id||null;
  const previousAccount=lastAccount;lastAccount=owner;
  if(previousAccount&&previousAccount!==owner&&editorAccount===previousAccount){
    let durable=true;
    if(currentDraft&&fingerprint()!==formSnapshot){const draft=draftFromForm();editorBackups.set(previousAccount,{draft,baseRevision:editorRevision});durable=cloud.stashEditor(previousAccount,draft,{baseRevision:editorRevision});}
    form.reset();currentDraft=null;editorAccount=null;editorRevision=0;formSnapshot=fingerprint();draftMessage=durable?'accountChanged':'storageError';
  }
  if(snapshot.event?.reason==='ack'&&snapshot.event.id===currentDraft?.id&&editorAccount===owner)editorRevision=snapshot.event.revision;
  const newer=latestEditorRow(snapshot.records);
  if(newer && fingerprint()===formSnapshot)loadDraft(newer.draft,owner,newer.revision,false);
  renderSyncPanels();renderSavedDrafts();
}
function protectAccountNavigation(link) {
  link.addEventListener('click',event=>{
    if(cloud?.storageError&&cloud.records.some(row=>row.pending)){event.preventDefault();draftMessage='storageError';updateDraftStatus();return;}
    if(!currentDraft||fingerprint()===formSnapshot)return;
    const draft=draftFromForm();
    if(editorAccount){
      if(!cloud.stashEditor(editorAccount,draft,{baseRevision:editorRevision})){event.preventDefault();draftMessage='storageError';updateDraftStatus();return;}
    }else{
      const next=savedDrafts.some(d=>d.id===draft.id)?savedDrafts.map(d=>d.id===draft.id?draft:d):[...savedDrafts,draft];
      try{localStorage.setItem(DRAFTS_KEY,JSON.stringify(next));savedDrafts=next;}catch{event.preventDefault();draftMessage='storageError';updateDraftStatus();return;}
    }
    formSnapshot=fingerprint();
  });
}

for (const a of document.querySelectorAll('[data-principles-link]')) a.href = PRINCIPLES_URL;
for (const a of document.querySelectorAll('[data-project-link]')) {
  a.hidden = !PROJECT_REPO;
  if (PROJECT_REPO) a.href = PROJECT_REPO;
}
for (const button of document.querySelectorAll('[data-lang]')) button.addEventListener('click', () => setLocale(button.dataset.lang));
search.addEventListener('input', renderCards);
category.addEventListener('change', renderCards);
$('new-draft').addEventListener('click', () => startDraft());
$('open-drafts').addEventListener('click', showDialog);
dialog.addEventListener('cancel',event=>{if(!canLeave())event.preventDefault();});
$('close-dialog').addEventListener('click', () => { if(!canLeave())return; if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open'); });
form.elements.riskMode.addEventListener('change', () => { $('risk-rule-field').hidden = form.elements.riskMode.value !== 'custom'; });
form.addEventListener('submit', event => {
  event.preventDefault();const draft=draftFromForm();draftMessage='';
  if(cloud?.user){
    const owner=cloud.user.id;
    const durable=cloud.save(draft,{baseRevision:editorAccount===owner?editorRevision:0});
    currentDraft=draft;editorAccount=owner;
    if(durable)formSnapshot=fingerprint();else draftMessage='storageError';
    renderSavedDrafts();renderSyncPanels();updateDraftStatus();return;
  }
  const next=savedDrafts.some(d=>d.id===draft.id)?savedDrafts.map(d=>d.id===draft.id?draft:d):[...savedDrafts,draft];
  try{localStorage.setItem(DRAFTS_KEY,JSON.stringify(next));savedDrafts=next;currentDraft=draft;editorAccount=null;formSnapshot=fingerprint();draftMessage='saved';renderSavedDrafts();renderSyncPanels();}
  catch{draftMessage='storageError';}
  updateDraftStatus();
});
$('copy-draft').addEventListener('click', async () => {
  const json = JSON.stringify(draftFromForm(), null, 2);
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(json);
    $('copy-output').hidden = true;
    draftMessage = 'copied';
  } catch {
    $('copy-output').value = json;
    $('copy-output').hidden = false;
    $('copy-output').focus();
    $('copy-output').select();
    draftMessage = 'copyFallback';
  }
  $('draft-status').textContent = t(draftMessage);
});
window.addEventListener('storage', event => {
  if (event.key === LANGUAGE_KEY || event.key === null) setLocale(event.newValue, false);
  if (event.key === DRAFTS_KEY || event.key === null) { savedDrafts = readSavedDrafts(); renderSavedDrafts(); }
});
cloud=new CloudDraftStore({onChange:onCloudChange,fetch:async(url,options)=>{
  if(!ticket)return fetch(url,options);
  const active=ticket;
  const res=await fetch(url,{...options,headers:{...options.headers,'X-Alpha-Book':active}});
  if(res.status===401&&active===ticket){ticket='';if(url.endsWith('/session'))return fetch(url,options);}
  return res;
}});
setLocale(locale,false);
void cloud.start();
window.addEventListener('online',()=>cloud.sync());
window.addEventListener('focus',()=>cloud.sync());
setInterval(()=>{if(!document.hidden)void cloud.sync();},30000);
try {
  const response = await fetch('./alpha-catalog.json');
  if (!response.ok) throw new Error(`Catalog response ${response.status}`);
  const data = await response.json();
  if (data.schemaVersion !== 1 || !Array.isArray(data.cards)) throw new Error('Unsupported catalog');
  catalog = data;
  catalogState = 'ready';
  renderCategories();
  renderCards();
} catch {
  catalogState = 'error';
  renderCards();
}
