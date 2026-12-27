const $=s=>document.querySelector(s),main=$('main'),ui={};
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const ico=cls=>{const i=el('i',{className:cls});i.setAttribute('aria-hidden','true');return i};
let cfg,api,timer,last,editing;
const save=()=>{clearTimeout(timer);timer=setTimeout(()=>api.save(cfg),100)};
const here=()=>cfg.terms.filter(t=>t.tab===cfg.active);
const tabOf=id=>cfg.tabs.find(x=>x.id===id);
const uid=()=>'t'+Date.now()+Math.floor(Math.random()*1e4);
const unique=n=>{let s=n,i=2;while(here().some(t=>t.name===s))s=n+' '+i++;return s};
const make=(name,cmd,color)=>({id:uid(),name,cmd,color,cwd:'',tab:cfg?.active,font:13,w:540,h:380,sel:false});
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));

function applyPanelWidths(){
  if(cfg.sideW)$('aside').style.width=clamp(cfg.sideW,170,480)+'px';
  else $('aside').style.width='';
  if(cfg.filesW)$('#files').style.width=clamp(cfg.filesW,260,Math.max(260,Math.floor(window.innerWidth*0.75)))+'px';
  else $('#files').style.width='';
  if(cfg.webW)$('#web').style.width=clamp(cfg.webW,280,Math.max(280,Math.floor(window.innerWidth*0.75)))+'px';
  else $('#web').style.width='';
}

function setupSplitter(handle,panel,opts){
  const setWidth=w=>{
    const max=typeof opts.max==='function'?opts.max():opts.max;
    const next=Math.round(clamp(w,opts.min,Math.max(opts.min,max)));
    panel.style.width=next+'px';
    cfg[opts.key]=next;
    save();
  };
  handle.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.preventDefault();
    const startX=e.clientX,startW=panel.getBoundingClientRect().width;
    handle.setPointerCapture(e.pointerId);
    handle.classList.add('dragging');
    document.body.classList.add('resizing-col');
    const onMove=ev=>{
      const dx=ev.clientX-startX;
      setWidth(opts.side==='right'?startW-dx:startW+dx);
    };
    const onUp=()=>{
      handle.classList.remove('dragging');
      document.body.classList.remove('resizing-col');
      handle.removeEventListener('pointermove',onMove);
      handle.removeEventListener('pointerup',onUp);
      handle.removeEventListener('pointercancel',onUp);
      syncWebLayout();
    };
    handle.addEventListener('pointermove',onMove);
    handle.addEventListener('pointerup',onUp);
    handle.addEventListener('pointercancel',onUp);
  });
  handle.addEventListener('dblclick',()=>{
    panel.style.width=opts.def+'px';
    cfg[opts.key]=opts.def;
    save();
    syncWebLayout();
  });
  handle.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    const step=e.key==='ArrowLeft'?-20:20;
    const cur=panel.getBoundingClientRect().width;
    setWidth(opts.side==='right'?cur-step:cur+step);
    syncWebLayout();
  });
}

function updateStatusBar(){
  const tab=tabOf(cfg.active);
  const cwd=root();
  const count=here().length;
  $('#sb-left').replaceChildren(
    ico('fa-solid fa-code-branch'),
    tab?tab.name:'',
    ...(cwd?[' · ',cwd]:[])
  );
  $('#sb-right').replaceChildren(
    ico('fa-solid fa-terminal'),
    count+' terminal',
    ' · ',
    flow().auto?'Tự gửi: Bật':'Tự gửi: Chờ duyệt',
    ...(cfg.mute?[' · Tắt tiếng']:[])
  );
}

function side(){
  seedRolesIfEmpty();
  const tool=(iconCls,title,fn,active=false,hasDot=false)=>{
    const cls=[active?'active':'',hasDot?'has-dot':''].filter(Boolean).join(' ');
    return el('button',{className:cls,title,onclick:fn},ico(iconCls));
  };
  $('aside').hidden=!!cfg.hideSide;
  $('#side-resizer').hidden=!!cfg.hideSide;
  $('#rail-agents').classList.toggle('active',!cfg.hideSide);
  $('#rail-files').classList.toggle('active',!!cfg.files);
  $('#rail-web').classList.toggle('active',!!cfg.web);

  $('#tabs').replaceChildren(
    ...cfg.tabs.map(x=>{
      const active=x.id===cfg.active;
      const kids=[x.name];
      if(active)kids.push(ico('fa-solid fa-pen'));
      return el('button',{className:active?'go':'',onclick:()=>{if(active)return editTab(x);cfg.active=x.id;dir='';main.classList.remove('max');side();save();refresh();syncWebLayout()}},...kids);
    }),
    el('button',{onclick:()=>editTab(null),title:'Thêm tab dự án mới'},ico('fa-solid fa-plus'))
  );

  $('#tools').replaceChildren(
    tool(flow().auto?'fa-solid fa-bolt':'fa-solid fa-hand',flow().auto?'Tự gửi: Bật (bấm để đổi)':'Tự gửi: Chờ duyệt (bấm để đổi)',()=>{flow().auto=!flow().auto;side();save();scan()},flow().auto,true),
    tool('fa-solid fa-puzzle-piece','Giao việc & phân công Agent',openFlow),
    tool('fa-solid fa-cloud-arrow-up','Đồng bộ dự án với VPS',async()=>{
      const r=rootOf(tabOf(cfg.active));
      if(!r)return alert('Hãy đặt thư mục dự án cho tab trước.');
      if(file?.dirty)return alert('Hãy lưu tệp đang sửa trước.');
      toast('Đang đồng bộ…');alert(await api.cloud_sync(r));refresh();if(diffMode)renderDiff();
    }),
    tool('fa-brands fa-telegram','Điều khiển từ xa qua Telegram',openRemote),
    tool('fa-solid fa-globe','Trình duyệt Web của dự án',()=>showWeb(!cfg.web),!!cfg.web),
    tool('fa-regular fa-file-lines','Trình xem Tệp & Diff',()=>showFiles(!cfg.files),!!cfg.files),
    tool(cfg.mute?'fa-solid fa-bell-slash':'fa-solid fa-bell',cfg.mute?'Đang tắt thông báo':'Đang bật thông báo',()=>{cfg.mute=!cfg.mute;side();save()},!cfg.mute)
  );

  const curTerms=here();
  $('#agent-count').textContent='AGENTS ('+curTerms.length+')';
  $('#list').replaceChildren(...curTerms.map(t=>{
    const dot=el('span',{className:'dot'});dot.style.background=t.color;
    return el('div',{className:'item'+(t.sel?' sel':'')},el('input',{type:'checkbox',checked:t.sel,onchange:e=>{t.sel=e.target.checked;side();save()}}),dot,
      el('button',{textContent:t.name,onclick:()=>{if(main.classList.contains('max'))big(t);ui[t.id].box.scrollIntoView();ui[t.id].term.focus()}}));
  }));

  const renderAgentPicker=()=>{
    const terms=here(),sel=terms.filter(t=>t.sel),isPlan=PLAN_RE.test($('#msg')?.value||'');
    const trigKids=[];
    if(isPlan){
      trigKids.push(ico('fa-solid fa-puzzle-piece'),el('span',{className:'ap-main',textContent:'@plan'}),el('span',{className:'ap-sub',textContent:flow().planner}));
    }else if(sel.length===1){
      const d=el('span',{className:'dot'});d.style.background=sel[0].color;
      trigKids.push(d,el('span',{className:'ap-main',textContent:sel[0].name}));
    }else if(sel.length>1){
      const d=el('span',{className:'dot'});d.style.background=sel[0].color;
      trigKids.push(d,el('span',{className:'ap-main',textContent:sel[0].name}),el('span',{className:'ap-sub',textContent:'+'+(sel.length-1)}));
    }else{
      trigKids.push(ico('fa-solid fa-terminal'),el('span',{className:'ap-sub',textContent:'Chọn terminal'}));
    }
    trigKids.push(ico('fa-solid fa-chevron-down ap-chev'));

    const trig=el('button',{type:'button',className:'agent-drop-btn'+(agentMenuOpen?' open':''),title:'Chọn terminal nhận lệnh',onclick:e=>{
      e.stopPropagation();agentMenuOpen=!agentMenuOpen;renderAgentPicker();
    }},...trigKids);

    const menu=el('div',{className:'agent-menu',hidden:!agentMenuOpen,onclick:e=>e.stopPropagation()},
      el('button',{type:'button',className:'am-item'+(isPlan?' on':''),onclick:()=>{
        const m=$('#msg');
        if(!PLAN_RE.test(m.value))m.value='@plan '+m.value.trimStart();
        opts=[];$('#sug').replaceChildren();agentMenuOpen=false;
        m.focus();m.selectionStart=m.selectionEnd=m.value.length;updateTo();renderAgentPicker();
      }},ico('fa-solid fa-puzzle-piece'),el('span',{className:'am-name',textContent:'@plan'}),el('span',{className:'am-meta',textContent:flow().planner})),
      el('div',{className:'am-sep'}),
      ...terms.map(t=>{
        const d=el('span',{className:'dot'});d.style.background=t.color;
        return el('button',{type:'button',className:'am-item'+(t.sel?' on':''),onclick:()=>{
          t.sel=!t.sel;side();save();
        }},d,el('span',{className:'am-name',textContent:t.name}),...(t.sel?[ico('fa-solid fa-check am-chk')]:[]));
      }),
      el('div',{className:'am-foot'},
        el('button',{type:'button',textContent:'Tất cả',onclick:()=>{terms.forEach(t=>t.sel=true);side();save()}}),
        el('button',{type:'button',textContent:'Bỏ chọn',onclick:()=>{terms.forEach(t=>t.sel=false);side();save()}})
      )
    );
    $('#quick-agents').replaceChildren(trig,menu);
  };
  window._renderAgentPicker=renderAgentPicker;
  renderAgentPicker();

  cfg.terms.forEach(t=>{const u=ui[t.id];if(!u)return;u.box.hidden=t.tab!==cfg.active;u.box.classList.toggle('sel',t.sel);u.title.textContent=t.name;u.title.style.color=t.color;u.dot.style.background=t.color});
  updateTo();
  updateStatusBar();
  renderWebTabs();
}
let agentMenuOpen=false;
document.addEventListener('click',()=>{if(agentMenuOpen){agentMenuOpen=false;window._renderAgentPicker?.()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&agentMenuOpen){agentMenuOpen=false;window._renderAgentPicker?.()}});
function updateTo(){
  const raw=$('#msg')?.value||'';
  if(PLAN_RE.test(raw)){
    seedRolesIfEmpty();
    $('#to').textContent='Giao lên kế hoạch (@plan → '+flow().planner+') rồi chia việc theo rule';
    window._renderAgentPicker?.();
    return;
  }
  const names=here().filter(t=>t.sel).map(t=>t.name);
  $('#to').textContent=names.length?'Gửi đến: '+names.join(', '):'Gõ @plan để giao theo rule, @tên hoặc bấm chọn terminal';
  window._renderAgentPicker?.();
}
function big(t){
  Object.values(ui).forEach(u=>u.box.classList.remove('big'));
  ui[t.id].box.classList.add('big');main.classList.add('max');
}
const type=(id,data)=>{const u=ui[id];if(data.includes('\r')){u.armed=Date.now();u.out=0}u.chain=u.chain.then(()=>api.write(id,data)).catch(()=>{})};
const start=t=>{const u=ui[t.id];u.gen++;u.armed=0;u.watch=null;u.chain=Promise.resolve();u.term.write('\x1bc');u.term.focus();return api.start(t.id,t.cwd||tabOf(t.tab).cwd||'',t.cmd,u.term.rows,u.term.cols,u.gen)};
function remove(t){
  api.stop(t.id);ui[t.id].box.remove();ui[t.id].term.dispose();delete ui[t.id];
  const st=codingState[t.tab];if(st){st.pending.delete(t.id);st.finished.delete(t.id)}
  cfg.terms.splice(cfg.terms.indexOf(t),1);
}

function syncTermOrderFromDOM(){
  const orderedIds=[...main.querySelectorAll('section')].filter(s=>!s.hidden&&s.dataset.tid).map(s=>s.dataset.tid);
  if(!orderedIds.length)return;
  const byId=new Map(cfg.terms.map(x=>[x.id,x]));
  const activeOrdered=orderedIds.map(id=>byId.get(id)).filter(Boolean);
  const others=cfg.terms.filter(x=>x.tab!==cfg.active);
  cfg.terms=[...others,...activeOrdered];
}

function attachTermDrag(box,bar,t,fit){
  bar.title='Kéo thanh tiêu đề để di chuyển vị trí cửa sổ';
  bar.addEventListener('pointerdown',e=>{
    if(e.button!==0||main.classList.contains('max')||e.target.closest('button'))return;
    e.preventDefault();
    const startX=e.clientX,startY=e.clientY;
    let dragging=false,rect=null,placeholder=null,origNext=null,scrollTimer=0,lastY=e.clientY;
    bar.setPointerCapture(e.pointerId);

    const placePreview=(cx,cy)=>{
      const siblings=[...main.querySelectorAll('section')].filter(s=>s!==box&&!s.hidden);
      let target=null,before=true;
      for(const s of siblings){
        const r=s.getBoundingClientRect();
        if(cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom){
          target=s;
          before=cx<r.left+r.width/2;
          break;
        }
      }
      if(!target){
        for(const s of siblings){
          const r=s.getBoundingClientRect();
          if(cy<r.top-6){target=s;before=true;break}
          if(cy>=r.top-6&&cy<=r.bottom+6&&cx<r.left+r.width/2){target=s;before=true;break}
        }
      }
      if(target){
        const ref=before?target:target.nextSibling;
        if(ref!==placeholder&&placeholder.nextSibling!==ref){
          main.insertBefore(placeholder,ref);
        }
      }else if(main.lastElementChild!==placeholder){
        main.append(placeholder);
      }
    };

    const tickScroll=()=>{
      if(!dragging)return;
      const mr=main.getBoundingClientRect();
      if(lastY<mr.top+48)main.scrollTop-=12;
      else if(lastY>mr.bottom-48)main.scrollTop+=12;
      scrollTimer=requestAnimationFrame(tickScroll);
    };

    const onMove=ev=>{
      lastY=ev.clientY;
      const dx=ev.clientX-startX,dy=ev.clientY-startY;
      if(!dragging){
        if(Math.hypot(dx,dy)<6)return;
        dragging=true;
        rect=box.getBoundingClientRect();
        origNext=box.nextSibling;
        placeholder=el('div',{className:'drop-placeholder'},
          el('span',{className:'drop-hint'},ico('fa-solid fa-location-crosshairs'),'Thả "'+t.name+'" vào đây'));
        placeholder.style.width=rect.width+'px';
        placeholder.style.height=rect.height+'px';
        main.insertBefore(placeholder,box);
        box.classList.add('dragging-card');
        box.style.position='fixed';
        box.style.left=rect.left+'px';
        box.style.top=rect.top+'px';
        box.style.width=rect.width+'px';
        box.style.height=rect.height+'px';
        box.style.zIndex='60';
        box.style.pointerEvents='none';
        document.body.classList.add('dragging-term');
        scrollTimer=requestAnimationFrame(tickScroll);
      }
      box.style.left=(rect.left+dx)+'px';
      box.style.top=(rect.top+dy)+'px';
      placePreview(ev.clientX,ev.clientY);
    };

    const cleanup=cancel=>{
      cancelAnimationFrame(scrollTimer);
      bar.removeEventListener('pointermove',onMove);
      bar.removeEventListener('pointerup',onUp);
      bar.removeEventListener('pointercancel',onCancel);
      window.removeEventListener('keydown',onKey);
      if(!dragging)return;
      dragging=false;
      box.classList.remove('dragging-card');
      box.style.position='';
      box.style.left='';
      box.style.top='';
      box.style.zIndex='';
      box.style.pointerEvents='';
      box.style.width=t.w+'px';
      box.style.height=t.h+'px';
      document.body.classList.remove('dragging-term');
      if(cancel){
        placeholder.remove();
        main.insertBefore(box,origNext);
      }else{
        placeholder.replaceWith(box);
        syncTermOrderFromDOM();
        side();
        fit.fit();
        save();
      }
    };

    const onUp=()=>cleanup(false);
    const onCancel=()=>cleanup(true);
    const onKey=ke=>{if(ke.key==='Escape')cleanup(true)};

    bar.addEventListener('pointermove',onMove);
    bar.addEventListener('pointerup',onUp);
    bar.addEventListener('pointercancel',onCancel);
    window.addEventListener('keydown',onKey);
  });
}

function attachTermResize(box,t,fit){
  const badge=el('div',{className:'size-badge'});
  const rhE=el('div',{className:'rh rh-e',title:'Kéo để chỉnh độ rộng • Nhấp đúp để đặt lại / mở rộng'});
  const rhS=el('div',{className:'rh rh-s',title:'Kéo để chỉnh chiều cao'});
  const rhSE=el('div',{className:'rh rh-se',title:'Kéo để chỉnh kích thước'});
  box.append(rhE,rhS,rhSE,badge);

  const mainInnerW=()=>Math.max(260,Math.floor(main.clientWidth-20));
  let raf=0;
  const scheduleFit=()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;fit.fit()})};

  const bind=(handle,mode,bodyCls)=>{
    handle.addEventListener('pointerdown',e=>{
      if(e.button!==0||main.classList.contains('max'))return;
      e.preventDefault();
      const startX=e.clientX,startY=e.clientY;
      const startW=box.offsetWidth,startH=box.offsetHeight;
      handle.setPointerCapture(e.pointerId);
      handle.classList.add('dragging');
      box.classList.add('resizing');
      document.body.classList.add(bodyCls);
      badge.textContent=startW+' × '+startH;
      const onMove=ev=>{
        let w=box.offsetWidth,h=box.offsetHeight;
        if(mode==='e'||mode==='se'){
          w=Math.round(clamp(startW+(ev.clientX-startX),260,mainInnerW()));
          box.style.width=w+'px';
          t.w=w;
        }
        if(mode==='s'||mode==='se'){
          h=Math.round(clamp(startH+(ev.clientY-startY),180,2000));
          box.style.height=h+'px';
          t.h=h;
        }
        badge.textContent=w+' × '+h;
        scheduleFit();
      };
      const onUp=()=>{
        handle.classList.remove('dragging');
        box.classList.remove('resizing');
        document.body.classList.remove(bodyCls);
        handle.removeEventListener('pointermove',onMove);
        handle.removeEventListener('pointerup',onUp);
        handle.removeEventListener('pointercancel',onUp);
        fit.fit();
        save();
      };
      handle.addEventListener('pointermove',onMove);
      handle.addEventListener('pointerup',onUp);
      handle.addEventListener('pointercancel',onUp);
    });
  };

  bind(rhE,'e','resizing-ew');
  bind(rhS,'s','resizing-ns');
  bind(rhSE,'se','resizing-nwse');

  rhE.addEventListener('dblclick',()=>{
    if(main.classList.contains('max'))return;
    const full=mainInnerW();
    const next=Math.abs(box.offsetWidth-full)<20?540:full;
    box.style.width=next+'px';
    t.w=next;
    fit.fit();
    save();
  });
}

async function build(t){
  const grip=ico('fa-solid fa-grip-vertical drag-grip');
  const dot=el('span',{className:'dot'});dot.style.background=t.color;
  const title=el('b'),host=el('div',{className:'host'});
  const btn=(content,title,fn)=>typeof content==='string'
    ?el('button',{textContent:content,title,onclick:fn})
    :el('button',{title,onclick:fn},content);
  const zoom=d=>{t.font=Math.min(24,Math.max(9,t.font+d));term.options.fontSize=t.font;fit.fit();save()};
  const bar=el('div',{className:'bar'},grip,dot,title,
    btn('A−','Chữ nhỏ hơn',()=>zoom(-1)),btn('A+','Chữ lớn hơn',()=>zoom(1)),
    btn(ico('fa-solid fa-expand'),'Phóng to hoặc thu lại',()=>main.classList.contains('max')?main.classList.remove('max'):big(t)),
    btn(ico('fa-regular fa-clone'),'Mở thêm một cửa sổ giống vậy',()=>add({...t,id:uid(),name:unique(t.name),sel:false})),
    btn(ico('fa-solid fa-rotate-right'),'Mở lại terminal',()=>start(t)),
    btn(ico('fa-solid fa-gear'),'Đổi tên và lệnh',()=>edit(t)),
    btn(ico('fa-solid fa-xmark'),'Đóng',()=>{if(!confirm('Đóng "'+t.name+'"?'))return;remove(t);main.classList.remove('max');side();save()}));
  const box=el('section',{},bar,host);
  box.dataset.tid=t.id;
  box.style.width=t.w+'px';box.style.height=t.h+'px';main.append(box);
  const term=new Terminal({fontSize:t.font,fontFamily:'"Cascadia Mono",Consolas,monospace',cursorBlink:true,theme:{background:'#0c0c0d',foreground:'#ececef',cursor:'#e4e4e7',selectionBackground:'rgba(255,255,255,0.2)'}});
  const fit=new FitAddon.FitAddon();term.loadAddon(fit);term.open(host);fit.fit();
  ui[t.id]={box,title,dot,term,gen:0,chain:Promise.resolve()};
  term.attachCustomKeyEventHandler(e=>!(e.ctrlKey&&(e.code==='KeyV'||(e.code==='KeyC'&&term.hasSelection()))));
  term.textarea.addEventListener('focus',()=>last=t.id);
  host.addEventListener('contextmenu',e=>{if(e.shiftKey)return;e.preventDefault();last=t.id;term.focus();pasteFromClipboardTo({kind:'term',id:t.id,term})});
  term.onData(d=>{if(ui[t.id])ui[t.id].watch=null;type(t.id,d)});term.onBell(()=>done(t));
  term.onResize(s=>api.resize(t.id,s.rows,s.cols));
  attachTermDrag(box,bar,t,fit);
  attachTermResize(box,t,fit);
  new ResizeObserver(()=>{if(!box.offsetWidth)return;fit.fit()}).observe(box);
  await start(t);
}
async function add(t){cfg.terms.push(t);main.classList.remove('max');await build(t);side();save()}

function edit(t){
  editing=t;
  for(const k of ['name','cwd','cmd','color'])$('#'+k).value=t?t[k]:(k==='color'?'#3b82f6':'');
  $('#role').value=t?roleOfAgent(t.name):'';
  $('#preset').value='';$('#dlg').showModal();syncWebLayout();
}
$('#preset').onchange=e=>{const o=e.target.selectedOptions[0];$('#cmd').value=o.value;if(!editing)$('#name').value=o.value?unique(o.text):''};
$('#cancel').onclick=()=>$('#dlg').close();
$('#ok').onclick=async()=>{
  const v={cwd:$('#cwd').value.trim(),cmd:$('#cmd').value,color:$('#color').value},name=$('#name').value.trim()||'Terminal',role=$('#role').value;
  $('#dlg').close();
  if(editing){
    const oldName=editing.name;
    const newName=name===oldName?name:unique(name);
    Object.assign(editing,v,{name:newName});
    if(oldName!==newName)renameAgentInFlow(oldName,newName);
    if(role!==roleOfAgent(newName))applyAgentRole(newName,role);
    side();save();
    if($('#wdlg').open)renderFlowDialog();
  }else{
    const newName=unique(name);
    await add({...make(newName,'',v.color),...v});
    if(role)applyAgentRole(newName,role);
    if($('#wdlg').open)renderFlowDialog();
  }
};
function parse(text){
  const found=[];
  for(const t of here().sort((a,b)=>b.name.length-a.name.length)){
    const re=new RegExp('@'+t.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}_])','giu');
    if(re.test(text)){found.push(t);text=text.replace(re,'')}
  }
  return{found,text:text.trim()};
}
const PLAN_RE=/(?:^|\s)@plan(?![\p{L}\p{N}_])/iu;
async function send(){
  const raw=$('#msg').value;
  if(PLAN_RE.test(raw)){
    const jobText=raw.replace(/(?:^|\s)@plan(?![\p{L}\p{N}_])/giu,' ').trim();
    const full=[jobText,...atts.map(p=>'"'+p+'"')].join(' ').trim();
    if(!full){$('#to').textContent='Hãy nhập nội dung việc sau @plan';return}
    if(await runPlan(full)){$('#msg').value='';atts=[];chips();updateTo()}
    return;
  }
  const {found,text}=parse(raw);
  const list=found.length?found:here().filter(t=>t.sel);
  if(!found.length&&raw.trim().startsWith('@')){$('#to').textContent='Không có cửa sổ tên này trong tab';return}
  if(!list.length){$('#to').textContent='Chưa chọn cửa sổ: gõ @plan, @tên hoặc bấm chip @Agent ở trên';return}
  if(!text&&!atts.length)return;
  const full=[text,...atts.map(p=>'"'+p+'"')].join(' ').trim();
  $('#msg').value='';atts=[];chips();updateTo();
  list.forEach(t=>{ui[t.id].term.paste(full);setTimeout(()=>type(t.id,'\r'),250)});
}
let opts=[],cur=0;
const query=()=>{const m=$('#msg').value.slice(0,$('#msg').selectionStart).match(/@([^@\n]*)$/);return m?m[1]:null};
function suggest(){
  const q=query();
  if(q===null){opts=[]}
  else{
    seedRolesIfEmpty();
    const ql=q.toLowerCase();
    opts=[
      ...('plan'.startsWith(ql)?[{name:'plan',label:'@plan → '+(flow().planner||'chưa chọn'),isPlan:true}]:[]),
      ...here().filter(t=>t.name.toLowerCase().startsWith(ql)).map(t=>({name:t.name,label:'@'+t.name,color:t.color}))
    ];
  }
  cur=Math.min(cur,Math.max(0,opts.length-1));
  $('#sug').replaceChildren(...opts.map((t,i)=>{
    if(t.isPlan)return el('button',{className:i===cur?'go':'',onmousedown:e=>{e.preventDefault();complete(t)}},ico('fa-solid fa-puzzle-piece'),t.label);
    const dot=el('span',{className:'dot'});dot.style.background=t.color;
    return el('button',{className:i===cur?'go':'',onmousedown:e=>{e.preventDefault();complete(t)}},dot,t.label);
  }));
  $('#quick-agents').hidden=opts.length>0;
}
function complete(t){
  const m=$('#msg'),head=m.value.slice(0,m.selectionStart).replace(/@[^@\n]*$/,()=>'@'+t.name+' ');
  m.value=head+m.value.slice(m.selectionStart);m.selectionStart=m.selectionEnd=head.length;
  opts=[];$('#sug').replaceChildren();$('#quick-agents').hidden=false;updateTo();m.focus();
}
let tabEdit;
const cleanPath=p=>(p||'').trim().replace(/^["']+|["']+$/g,'').replace(/[\\/]+$/,'');
function applyTabFolder(raw){
  const p=cleanPath(raw);
  if(!p)return;
  $('#tcwd').value=p;
  const curName=$('#tname').value.trim();
  if(!curName||/^Dự án(\s+\d+)?$/i.test(curName)){
    const folderName=p.split(/[\\/]/).pop();
    if(folderName)$('#tname').value=folderName;
  }
}
function editTab(x){
  tabEdit=x;$('#tname').value=x?x.name:'Dự án '+(cfg.tabs.length+1);$('#tcwd').value=x?x.cwd:'';
  $('#copyrow').hidden=!!x;$('#tdel').hidden=!x||cfg.tabs.length<2;$('#tdlg').showModal();syncWebLayout();
}
$('#tpick').onclick=async()=>{
  try{
    const picked=await api.pick_folder(cleanPath($('#tcwd').value));
    if(picked)applyTabFolder(picked);
  }catch{toast('Không mở được hộp thoại chọn thư mục')}
};
$('#tpaste').onclick=async()=>{
  try{
    const txt=await navigator.clipboard.readText();
    if(!txt||!txt.trim())return toast('Clipboard đang trống');
    applyTabFolder(txt);
    toast('Đã dán đường dẫn thư mục');
  }catch{
    $('#tcwd').focus();
    toast('Nhấn Ctrl+V vào ô đường dẫn để dán');
  }
};
$('#tcwd').addEventListener('paste',()=>{setTimeout(()=>applyTabFolder($('#tcwd').value),0)});
$('#tcancel').onclick=()=>$('#tdlg').close();
$('#tok').onclick=async()=>{
  const v={name:$('#tname').value.trim()||'Dự án',cwd:cleanPath($('#tcwd').value)};
  $('#tdlg').close();
  if(tabEdit){Object.assign(tabEdit,v);side();save();return}
  const copies=$('#tcopy').checked?here():[];
  const x={id:uid(),...v};cfg.tabs.push(x);cfg.active=x.id;main.classList.remove('max');side();save();
  for(const t of copies)await add({...t,id:uid(),tab:x.id,cwd:'',sel:false});
};
$('#tdel').onclick=()=>{
  if(!confirm('Xóa tab "'+tabEdit.name+'" và mọi terminal trong đó?'))return;
  here().forEach(remove);api.web_go(tabEdit.id+':','close_prefix');cfg.tabs.splice(cfg.tabs.indexOf(tabEdit),1);cfg.active=cfg.tabs[0].id;
  $('#tdlg').close();main.classList.remove('max');side();save();
};
$('#send').onclick=send;
$('#msg').oninput=()=>{cur=0;suggest();updateTo()};
$('#msg').onkeydown=e=>{
  if(e.isComposing)return;
  if(opts.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();cur=(cur+(e.key==='ArrowDown'?1:opts.length-1))%opts.length;suggest();return}
  if(opts.length&&(e.key==='Tab'||(e.key==='Enter'&&!/\s$/.test(query()??' ')))){e.preventDefault();complete(opts[cur]);return}
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();opts=[];$('#sug').replaceChildren();$('#quick-agents').hidden=false;send()}
};
let dir='',file=null,atts=[],hide;
const root=()=>(tabOf(cfg.active).cwd||'').replace(/^\s*"|"\s*$/g,'');
const base=p=>p.split(/[\\/]/).pop();

const EXT_LANG={
  js:'javascript',mjs:'javascript',cjs:'javascript',jsx:'javascript',
  ts:'typescript',tsx:'typescript',
  css:'css',scss:'scss',less:'less',
  html:'xml',htm:'xml',xml:'xml',svg:'xml',
  json:'json',jsonc:'json',
  py:'python',md:'markdown',
  sh:'bash',bash:'bash',zsh:'bash',ps1:'powershell',bat:'dos',cmd:'dos',
  sql:'sql',yml:'yaml',yaml:'yaml',toml:'ini',ini:'ini',env:'ini',gitignore:'ini',
  java:'java',c:'c',h:'c',cpp:'cpp',hpp:'cpp',cs:'csharp',go:'go',rs:'rust',php:'php'
};
function detectLang(path){
  if(!path)return'';
  const name=base(path).toLowerCase();
  if(name.startsWith('.env'))return'ini';
  if(name==='.gitignore'||name==='dockerfile')return'bash';
  const ext=name.includes('.')?name.split('.').pop():'';
  return EXT_LANG[ext]||'';
}
function syncCodeScroll(){
  const box=$('#code'),hl=$('#code-hl'),gut=$('#code-gutter');
  hl.scrollTop=box.scrollTop;
  hl.scrollLeft=box.scrollLeft;
  gut.scrollTop=box.scrollTop;
}
function updateCodeView(){
  const box=$('#code'),wrap=$('#code-wrap'),inner=$('#code-hl-inner'),gut=$('#code-gutter'),langEl=$('#flang');
  const text=box.value||'';
  const lines=text?text.split('\n').length:1;
  let nums='';for(let i=1;i<=lines;i++)nums+=(i>1?'\n':'')+i;
  gut.textContent=nums;

  const lang=detectLang(file?.path);
  if(lang){langEl.textContent=lang==='xml'?'HTML':lang.toUpperCase();langEl.hidden=false}
  else langEl.hidden=true;

  if(typeof hljs!=='undefined'&&text.length<=250000){
    try{
      const res=lang&&hljs.getLanguage(lang)
        ?hljs.highlight(text,{language:lang,ignoreIllegals:true})
        :(text?hljs.highlightAuto(text):{value:''});
      inner.innerHTML=res.value+(text.endsWith('\n')||!text?'\n':'');
      wrap.classList.add('hl-ready');
    }catch{
      wrap.classList.remove('hl-ready');
    }
  }else{
    wrap.classList.remove('hl-ready');
  }
  syncCodeScroll();
}

function setFname(name,dirty){
  const fn=$('#fname');
  if(dirty)fn.replaceChildren(ico('fa-solid fa-circle dirty-dot'),name);
  else fn.textContent=name;
  $('#fsave')?.classList.toggle('go',!!dirty);
}
function toast(s){$('#toast').textContent=s;clearTimeout(hide);hide=setTimeout(()=>$('#toast').textContent='',5000)}
const ANSI_RE=/\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;
function armWatch(t){
  const u=ui[t.id];
  if(u)u.watch={at:Date.now(),postBytes:0,warned:false,tabName:tabOf(t.tab)?.name||''};
}
function done(t){
  const u=ui[t.id];if(!u?.armed)return;u.armed=0;u.remote=false;u.watch=null;
  tell(t.name+' ('+tabOf(t.tab).name+') đã xong hoặc đang chờ bạn:\n\n'+screen(t));
  if(flow().autoReview!==false&&codingState[t.tab]?.pending.has(t.id)){
    handleCoderFinished(t);
    return;
  }
  if(cfg.mute)return;
  const where=tabOf(t.tab).name;
  toast(t.name+' ('+where+') đã xong hoặc đang chờ bạn');api.notify(t.name+' đã xong hoặc đang chờ bạn','Tab: '+where);
}
setInterval(()=>cfg?.terms.forEach(t=>{
  const u=ui[t.id],now=Date.now();
  if(u?.armed&&u.out&&now-u.out>6000){if(u.out-u.armed>3000||u.remote)done(t);else u.armed=0}
  if(u?.watch&&!u.watch.warned&&now-u.watch.at>=20000&&u.watch.postBytes<40){
    u.watch.warned=true;
    const msg=`⚠️ ${t.name} (${u.watch.tabName}) chưa bắt đầu làm sau khi nhận việc từ Plan!`;
    toast(msg);
    if(!cfg.mute)api.notify('⚠️ '+t.name+' chưa làm việc được giao','Tab: '+u.watch.tabName+' — Kiểm tra lại terminal');
    tell(msg+'\n\n'+(screen(t)||'(chưa có nội dung mới)'),[['⏎ Gửi Enter','/phim '+t.name+' enter'],['👀 Xem màn hình','/xem '+t.name]]);
  }
}),1000);
const thumbs={};
function chips(){$('#atts').replaceChildren(...atts.map(p=>{
  const chip=el('button',{title:'Bấm để bỏ '+p,onclick:()=>{atts=atts.filter(x=>x!==p);chips()}});
  if(thumbs[p])chip.append(el('img',{src:thumbs[p],alt:base(p)}),ico('fa-solid fa-xmark'));
  else chip.append(base(p),ico('fa-solid fa-xmark'));
  return chip;
}))}
async function attach(p){
  if(!atts.includes(p))atts.push(p);chips();
  if(!(p in thumbs)){thumbs[p]=await api.preview(p);chips()}
}
function dropped(list){for(const[p,isDir]of list){if(isDir){dir=p;showFiles(true)}else if(/\.(png|jpe?g|gif|webp|bmp)$/i.test(p))attach(p);else openFile(p)}}
function showFiles(on){
  cfg.files=on;
  if(on){cfg.web=false;$('#web').hidden=true;$('#web-resizer').hidden=true}
  $('#files').hidden=!on;$('#files-resizer').hidden=!on;
  side();save();refresh();syncWebLayout();
}
async function refresh(){
  if($('#files').hidden)return;
  const r=root(),[list,changed]=await Promise.all([api.list_dir(dir||r),r?api.recent(r):[]]);
  const row=(iconCls,s,p,fn)=>el('button',{title:p,onclick:fn},ico(iconCls),s);
  $('#tree').replaceChildren(
    ...(changed.length?[el('b',{textContent:'Vừa được sửa'}),...changed.map(p=>row('fa-solid fa-circle dirty-dot',base(p),p,()=>openFile(p)))]:[]),
    el('b',{textContent:list.path}),el('button',{className:'tree-up',title:list.parent,onclick:()=>{dir=list.parent;refresh()}},ico('fa-solid fa-arrow-up'),'Lên một cấp'),
    ...list.entries.map(([n,p,d])=>row(d?'fa-regular fa-folder':'fa-regular fa-file-lines',n,p,()=>{if(d){dir=p;refresh()}else openFile(p)})));
  if(file&&!file.dirty){const m=await api.mtime(file.path);if(m&&m!==file.mtime)openFile(file.path,true)}
}
async function openFile(p,reload){
  if(!reload&&file?.dirty&&!confirm('Bỏ thay đổi chưa lưu?'))return;
  const r=await api.read_file(p);
  if(r.error)return toast(r.error);
  if(reload&&file.dirty)return;
  const box=$('#code'),top=box.scrollTop;
  file={path:p,...r,dirty:false};box.value=r.text;box.scrollTop=reload?top:0;setFname(base(p),false);
  updateCodeView();
  if(diffMode)renderDiff();
  if($('#files').hidden)showFiles(true);
}
async function saveFile(force){
  if(!file)return;
  const m=await api.write_file(file.path,$('#code').value,force?'':file.mtime,file.crlf);
  if(m==='conflict'){if(confirm('Tệp đã bị sửa trên đĩa. Ghi đè bằng bản của bạn?'))saveFile(true);return}
  if(!m||m.startsWith('error'))return toast(m||'Không lưu được');
  file.mtime=m;file.dirty=false;setFname(base(file.path),false);toast('Đã lưu');
  if(diffMode)renderDiff();
}
let diffMode=false;
const DIFF_STATUS={modified:'Đã sửa (Git)',added:'Tệp mới',clean:'Chưa thay đổi',nogit:'So với bản lúc mở',error:'Lỗi'};
async function renderDiff(){
  if(!diffMode)return;
  const bar=$('#diff-bar'),linesEl=$('#diff-lines');
  if(!file){
    bar.replaceChildren(el('span',{textContent:'Chưa mở tệp nào'}));
    linesEl.replaceChildren(el('div',{className:'diff-empty',textContent:'Hãy chọn một tệp ở cây thư mục bên trái để xem thay đổi.'}));
    return;
  }
  let res;
  try{res=await api.file_diff(root(),file.path)}catch(e){res={diff:'',added:0,removed:0,status:'error'}}
  const added=res?.added||0,removed=res?.removed||0,status=res?.status||'clean';
  bar.replaceChildren(
    el('span',{className:'diff-stat-add',textContent:'+'+added}),
    el('span',{className:'diff-stat-del',textContent:'-'+removed}),
    el('span',{textContent:DIFF_STATUS[status]||status})
  );
  const raw=res?.diff||'';
  if(!raw.trim()){
    linesEl.replaceChildren(el('div',{className:'diff-empty',textContent:'Không có thay đổi so với bản gốc'}));
    return;
  }
  const rows=[];
  let oldLn=0,newLn=0;
  for(const line of raw.split(/\r?\n/)){
    if(line.startsWith('diff --git ')||line.startsWith('index ')||line.startsWith('--- ')||line.startsWith('+++ '))continue;
    if(line.startsWith('@@')){
      const m=line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if(m){oldLn=+m[1];newLn=+m[2]}
      rows.push(el('div',{className:'diff-row diff-hunk'},
        el('span',{className:'diff-ln',textContent:''}),
        el('span',{className:'diff-ln',textContent:''}),
        el('span',{className:'diff-sign',textContent:''}),
        el('span',{className:'diff-code',textContent:line})
      ));
      continue;
    }
    if(line.startsWith('\\'))continue;
    if(line.startsWith('+')){
      rows.push(el('div',{className:'diff-row diff-add'},
        el('span',{className:'diff-ln',textContent:''}),
        el('span',{className:'diff-ln',textContent:String(newLn++)}),
        el('span',{className:'diff-sign',textContent:'+'}),
        el('span',{className:'diff-code',textContent:line.slice(1)})
      ));
    }else if(line.startsWith('-')){
      rows.push(el('div',{className:'diff-row diff-del'},
        el('span',{className:'diff-ln',textContent:String(oldLn++)}),
        el('span',{className:'diff-ln',textContent:''}),
        el('span',{className:'diff-sign',textContent:'-'}),
        el('span',{className:'diff-code',textContent:line.slice(1)})
      ));
    }else if(line.startsWith(' ')){
      rows.push(el('div',{className:'diff-row diff-ctx'},
        el('span',{className:'diff-ln',textContent:String(oldLn++)}),
        el('span',{className:'diff-ln',textContent:String(newLn++)}),
        el('span',{className:'diff-sign',textContent:' '}),
        el('span',{className:'diff-code',textContent:line.slice(1)})
      ));
    }
  }
  if(!rows.length)linesEl.replaceChildren(el('div',{className:'diff-empty',textContent:'Không có thay đổi so với bản gốc'}));
  else linesEl.replaceChildren(...rows);
}
function setDiffMode(on){
  diffMode=!!on;
  $('#fdiff').classList.toggle('active',diffMode);
  $('#code-wrap').hidden=diffMode;
  $('#diff-view').hidden=!diffMode;
  if(diffMode)renderDiff();
}
$('#fdiff').onclick=()=>setDiffMode(!diffMode);
setInterval(()=>{if(cfg)refresh()},4000);
$('#code').oninput=()=>{if(file){file.dirty=true;setFname(base(file.path),true)}updateCodeView()};
$('#code').onscroll=syncCodeScroll;
$('#code').addEventListener('keydown',e=>{
  if(e.key==='Tab'){
    e.preventDefault();
    const box=$('#code'),s=box.selectionStart,en=box.selectionEnd;
    box.value=box.value.slice(0,s)+'  '+box.value.slice(en);
    box.selectionStart=box.selectionEnd=s+2;
    box.dispatchEvent(new Event('input'));
  }
});
window.addEventListener('load',updateCodeView);
$('#fsave').onclick=()=>saveFile();
$('#fopen').onclick=async()=>{for(const[p]of await api.pick())openFile(p)};
$('#fadd').onclick=()=>{if(file)attach(file.path)};
$('#clip').onclick=async()=>{for(const[p]of await api.pick())attach(p)};
const FLOW={planner:'Codex',auto:true,
  rule:'Bạn là người lên kế hoạch, không tự viết mã. Chia công việc thành các nhiệm vụ nhỏ cho những cửa sổ sau: {agents}.\nKhi kế hoạch xong, mỗi nhiệm vụ hãy tạo một tệp .md riêng trong thư mục {outbox}. Dòng đầu tiên chỉ ghi @tên-cửa-sổ, các dòng sau mô tả đầy đủ việc cần làm.\nNếu các nhiệm vụ phụ thuộc nhau, chỉ tạo tệp cho nhiệm vụ làm được ngay.',
  reply:'Đọc tệp {file} và thực hiện đúng nhiệm vụ trong đó.'};
const flow=()=>cfg.flow||(cfg.flow={...FLOW});
const rootOf=x=>(x.cwd||'').replace(/^\s*"|"\s*$/g,'');
const isAgent=t=>/\b(claude|codex|agy|gemini|opencode)\b/i.test(t.cmd);
const fill=(s,v)=>s.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m);
const hops={};let scanning=false;
function deliver(t,text){ui[t.id].armed=Date.now();ui[t.id].term.paste(text);setTimeout(()=>type(t.id,'\r'),300)}
const findWin=(x,name)=>{
  if(!name)return null;
  if(name.toLowerCase()==='plan'){
    const p=flow().planner;
    const hit=p&&cfg.terms.find(t=>t.tab===x.id&&t.name.toLowerCase()===p.toLowerCase());
    if(hit)return hit;
    const agents=cfg.terms.filter(t=>t.tab===x.id&&isAgent(t));
    const fallback=agents.find(t=>/\bplan\b/i.test(t.name))||agents[0]||null;
    if(fallback&&x.id===cfg.active)flow().planner=fallback.name;
    return fallback;
  }
  return cfg.terms.find(t=>t.tab===x.id&&t.name.toLowerCase()===name.toLowerCase());
};
const codingState={};
function getCodingState(tabId){
  return codingState[tabId]||(codingState[tabId]={pending:new Set(),finished:new Set(),round:1,reviewDispatched:false});
}
function resetCodingState(tabId){
  codingState[tabId]={pending:new Set(),finished:new Set(),round:1,reviewDispatched:false};
}
function isCoder(t){
  if(!t||!isAgent(t))return false;
  const r=flowRoles(),n=t.name.toLowerCase();
  return r.backend.some(x=>x.toLowerCase()===n)||r.frontend.some(x=>x.toLowerCase()===n);
}
function isReviewer(t){
  if(!t||!isAgent(t))return false;
  const r=flowRoles(),n=t.name.toLowerCase();
  return r.review.some(x=>x.toLowerCase()===n);
}
function getReviewers(tab){
  if(!tab)return[];
  const revSet=new Set(flowRoles().review.map(x=>x.toLowerCase()));
  return cfg.terms.filter(t=>t.tab===tab.id&&isAgent(t)&&revSet.has(t.name.toLowerCase()));
}
function markCoderDispatched(t){
  if(!isCoder(t))return;
  const st=getCodingState(t.tab);
  st.pending.add(t.id);
  st.finished.delete(t.id);
  st.reviewDispatched=false;
}
async function handleCoderFinished(t){
  const st=codingState[t.tab];
  if(!st||!st.pending.has(t.id))return;
  st.pending.delete(t.id);
  st.finished.add(t.id);
  const tab=tabOf(t.tab);
  if(!tab)return;
  const tabCoders=cfg.terms.filter(x=>x.tab===tab.id&&isCoder(x));
  const stillCoding=tabCoders.filter(x=>x.id!==t.id&&(st.pending.has(x.id)||ui[x.id]?.armed));
  if(stillCoding.length){
    toast(`✅ ${t.name} đã code xong — còn ${stillCoding.map(x=>x.name).join(', ')} đang code, chờ hoàn tất rồi tự gửi review.`);
    return;
  }
  if(st.reviewDispatched)return;
  const reviewers=getReviewers(tab).filter(r=>ui[r.id]&&!ui[r.id].armed);
  if(!reviewers.length)return;
  st.reviewDispatched=true;
  const doneNames=tabCoders.filter(x=>st.finished.has(x.id)).map(x=>x.name);
  if(!doneNames.length)doneNames.push(t.name);
  const r=rootOf(tab);
  const outbox=r?await api.outbox(r):'';
  const round=Math.min(st.round,3);
  const outboxPart=outbox?` tạo tệp .md trong "${outbox}" với dòng đầu ghi @plan và`:' báo @plan và';
  const prompt=`Các phòng ban code (${doneNames.join(', ')}) đã hoàn thành. Hãy kiểm duyệt toàn bộ UI/UX, logic và các thay đổi vừa thực hiện (Lần review: ${round}/3). Nếu ĐẠT báo @plan kết thúc ngay; nếu CHƯA ĐẠT${outboxPart} liệt kê lỗi cụ thể.`;
  if(flow().auto){
    reviewers.forEach(rev=>{deliver(rev,prompt);armWatch(rev)});
    st.round=Math.min(st.round+1,3);
    toast(`🔍 Tất cả phòng ban code đã xong — đã tự động gửi review cho ${reviewers.map(x=>x.name).join(', ')}!`);
    if(!cfg.mute)api.notify('Đã tự động gửi Review',reviewers.map(x=>x.name).join(', ')+' · '+tab.name);
  }else if(outbox){
    const taskPath=outbox.replace(/[\\/]+$/,'')+'\\auto-review-'+Date.now()+'.md';
    await api.write_file(taskPath,`@${reviewers[0].name}\n${prompt}`,'',false);
    st.round=Math.min(st.round+1,3);
    toast(`🔍 Tất cả phòng ban code đã xong — đã tạo phiếu chờ duyệt gửi Review cho ${reviewers[0].name}.`);
    scan();
  }else{
    reviewers.forEach(rev=>{deliver(rev,prompt);armWatch(rev)});
    st.round=Math.min(st.round+1,3);
    toast(`🔍 Tất cả phòng ban code đã xong — đã tự động gửi review cho ${reviewers.map(x=>x.name).join(', ')}!`);
  }
}
async function dispatch(x,path,name){
  const t=findWin(x,name),file=await api.take(path);
  if(!t||!isAgent(t)){toast('Không giao được: không có cửa sổ CLI tên "'+name+'"');return}
  if(isCoder(t))markCoderDispatched(t);
  else if(isReviewer(t))getCodingState(x.id).reviewDispatched=true;
  deliver(t,fill(flow().reply,{file:'"'+file+'"',from:flow().planner,outbox:'"'+await api.outbox(rootOf(x))+'"'}));
  armWatch(t);
  toast('Đã giao việc cho '+t.name);
}
const cards=new Map();
function drop(path){cards.get(path)?.remove();cards.delete(path)}
async function addCard(x,path,name){
  cards.set(path,el('div'));
  const r=await api.read_file(path),box=el('textarea',{rows:6,value:r.text||r.error});
  const approve=async force=>{
    const to=box.value.trim().split('\n')[0].match(/^@(.+)/)?.[1].trim()||name,t=findWin(x,to);
    if(!t||!isAgent(t)||!ui[t.id])return (force?tell:alert)('Không có cửa sổ CLI tên "'+to+'". Sửa dòng đầu thành @tên-cửa-sổ.');
    if(ui[t.id].armed&&!force&&!confirm(t.name+' có vẻ đang chạy. Vẫn gửi?'))return;
    drop(path);
    if(r.text!==undefined&&box.value!==r.text)await api.write_file(path,box.value,'',false);
    await dispatch(x,path,to);
  };
  const card=el('div',{className:'card'},el('b',{textContent:'Chờ duyệt: '+(name||'chưa ghi tên')+' · '+x.name}),box,
    el('button',{className:'go',textContent:'Duyệt gửi',onclick:()=>approve()}),' ',
    el('button',{textContent:'Bỏ việc này',onclick:async()=>{drop(path);await api.take(path)}}));
  cards.set(path,card);$('#queue').append(card);
  const n=card.n=++seq;card.ok=()=>approve(true);card.no=async()=>{drop(path);await api.take(path)};
  tell('Chờ duyệt · '+x.name+'\n\n'+box.value,[['✅ Duyệt','/ok '+n],['❌ Bỏ','/no '+n]]);
  if(!cfg.mute)api.notify('Có việc chờ bạn duyệt',(name||'Chưa ghi tên')+' · '+x.name);
}
async function scan(){
  if(!cfg?.tabs||scanning)return;scanning=true;
  try{
    const waiting=new Set();
    for(const x of cfg.tabs){
      const r=rootOf(x);if(!r)continue;
      for(const[path,name]of await api.tasks(r)){
        if(!flow().auto){waiting.add(path);if(!cards.has(path))await addCard(x,path,name);continue}
        const t=findWin(x,name);
        if(t&&(!ui[t.id]||ui[t.id].armed))continue;
        if(hops[x.id]>=20){toast('Đã tự giao 20 việc, tạm dừng. Giao việc mới để chạy tiếp');break}
        hops[x.id]=(hops[x.id]||0)+1;
        await dispatch(x,path,name);
      }
    }
    for(const path of [...cards.keys()])if(!waiting.has(path))drop(path);
  }finally{scanning=false}
}
setInterval(scan,2000);
function flowRoles(){
  const f=flow();
  if(!f.roles)f.roles={backend:[],frontend:[],review:[]};
  for(const k of ['backend','frontend','review'])if(!Array.isArray(f.roles[k]))f.roles[k]=[];
  return f.roles;
}
function roleOfAgent(name){
  const f=flow(),r=flowRoles();
  if(f.planner&&f.planner.toLowerCase()===name.toLowerCase())return'plan';
  for(const k of ['backend','frontend','review'])if(r[k].some(n=>n.toLowerCase()===name.toLowerCase()))return k;
  return'';
}
function escRe(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function formatMentions(list,fallback){return list.length?list.map(n=>'@'+n).join(', '):fallback}
function buildRuleTemplate(roles){
  const be=formatMentions(roles.backend,'@Backend');
  const fe=formatMentions(roles.frontend,'@Frontend');
  const rev=formatMentions(roles.review,'@Review');
  const coders=formatMentions([...roles.backend,...roles.frontend],'@Backend hoặc @Frontend');
  return [
    'Bạn là Trưởng nhóm Kế hoạch & Điều phối (không tự viết hay sửa mã nguồn).',
    'Các phòng ban hiện có: {agents}',
    '',
    'Phân công đúng vai trò:',
    `- ${be}: Xử lý backend, API, database, cấu trúc dữ liệu, xác thực và logic server.`,
    `- ${fe}: Xây dựng giao diện frontend, component, CSS/layout, trải nghiệm người dùng và kết nối API.`,
    `- ${rev}: Kiểm duyệt tổng thể UI/UX, luồng logic, bug, edge cases và chất lượng code sau khi code xong.`,
    '',
    'Quy tắc giao việc qua thư mục {outbox}:',
    '1. Mỗi nhiệm vụ tạo 1 tệp .md riêng trong {outbox} (ví dụ: 01-backend.md, 02-ui.md, 03-review.md).',
    '2. Dòng đầu tiên của tệp CHỈ ghi chính xác @tên-cửa-sổ nhận việc.',
    '3. Nội dung tệp phải ghi rõ: Mục tiêu, số vòng hiện tại (Lần review: 1/3, 2/3 hoặc 3/3), các file cần tạo/sửa, contract API/dữ liệu chung, và tiêu chí hoàn thành.',
    '',
    'Luồng thực hiện & xử lý Review (không bắt buộc đủ 3 lần — đạt là cho qua ngay, tối đa 3 lần nếu chưa đạt):',
    `- Bước 1 (Code): Giao việc cho ${coders} (song song nếu độc lập/đã chốt contract; tuần tự nếu phụ thuộc).`,
    `- Bước 2 (Review): Mỗi khi một phòng ban code báo xong, kiểm tra xem còn phòng ban code nào khác đang làm không; nếu còn thì chờ hoàn tất, nếu không còn ai đang code thì chuyển ngay sang ${rev} kiểm duyệt.`,
    `- Nếu ${rev} báo ĐẠT ngay từ lần 1 (hoặc ĐẠT ngay sau khi sửa): CHO QUA & HOÀN TẤT NGAY, không cần review thêm và không tạo thêm tệp trong {outbox}.`,
    `- Chỉ lặp lại khi ${rev} báo CHƯA ĐẠT (tối đa 3 lần):`,
    `  + Nếu ${rev} báo CHƯA ĐẠT lần 1 (1/3): Giao trực tiếp danh sách lỗi cho đúng phòng ban code cần sửa (${coders}), xong gửi review lại lần 2 (nếu lần 2 ĐẠT thì cho qua ngay).`,
    `  + Nếu ${rev} báo CHƯA ĐẠT lần 2 (2/3): Tổng hợp toàn bộ lỗi từ 2 lần trước, LẬP LẠI KẾ HOẠCH MỚI giải quyết tận gốc vấn đề, sau đó giao lại cho các phòng ban code và gửi review lại lần 3.`,
    `  + Nếu ${rev} báo CHƯA ĐẠT lần 3 (3/3): DỪNG NGAY, KHÔNG tạo thêm tệp .md nào trong {outbox}. In tóm tắt rõ ràng nguyên nhân lỗi qua 3 lần review để báo trực tiếp cho người dùng xử lý.`
  ].join('\n');
}
function buildReplyTemplate(roles){
  const rev=formatMentions(roles.review,'@Review');
  const coders=formatMentions([...roles.backend,...roles.frontend],'@Backend hoặc @Frontend');
  return [
    'Đọc tệp {file} và thực hiện đúng nhiệm vụ trong phạm vi được giao (không sửa tràn sang phần của phòng ban khác nếu không cần thiết).',
    '',
    'Sau khi hoàn thành (và đã tự kiểm tra lỗi cú pháp/logic):',
    '- Tạo 1 tệp .md báo cáo trong thư mục {outbox} với dòng đầu tiên ghi chính xác: @plan',
    '- Nếu bạn là phòng ban Code: liệt kê các file đã tạo/sửa, tóm tắt thay đổi và contract API/prop (nếu có).',
    `- Nếu bạn là ${rev}:`,
    '  + Ghi rõ "Lần review: X/3" (tối đa 3 lần, không bắt buộc đủ 3 lần) và kết luận: ĐẠT hoặc CHƯA ĐẠT.',
    '  + Nếu đã ổn / đã sửa đạt yêu cầu: kết luận ĐẠT để @plan cho qua và hoàn tất ngay.',
    `  + Chỉ khi còn lỗi cần sửa mới kết luận CHƯA ĐẠT: liệt kê rõ từng lỗi (file, vị trí, nguyên nhân gốc rễ, cách sửa đề xuất) và ghi rõ thuộc phòng ban nào (${coders}) để @plan xử lý hoặc lập lại kế hoạch.`
  ].join('\n');
}
function syncRuleTextInPlace(ruleText,replyText,roles){
  const be=formatMentions(roles.backend,'@Backend');
  const fe=formatMentions(roles.frontend,'@Frontend');
  const rev=formatMentions(roles.review,'@Review');
  const coders=formatMentions([...roles.backend,...roles.frontend],'@Backend hoặc @Frontend');
  let rule=ruleText||'',reply=replyText||'';
  let touched=false;
  const rep=(src,re,val)=>{const next=src.replace(re,val);if(next!==src)touched=true;return next};
  rule=rep(rule,/^-\s*@[^:\n]+:(?=\s*Xử lý backend)/gim,`- ${be}:`);
  rule=rep(rule,/^-\s*@[^:\n]+:(?=\s*Xây dựng giao diện)/gim,`- ${fe}:`);
  rule=rep(rule,/^-\s*@[^:\n]+:(?=\s*Kiểm duyệt)/gim,`- ${rev}:`);
  rule=rep(rule,/(Bước 1 \(Code\): Giao việc cho\s+)[^\n(]+(?=\s*\()/gi,`$1${coders} `);
  rule=rep(rule,/(Chỉ giao cho\s+|chuyển ngay sang\s+)@[^\n]+?(?=\s+(?:sau khi|kiểm duyệt))/gi,`$1${rev}`);
  rule=rep(rule,/(Nếu\s+|Chỉ lặp lại khi\s+)@[^\n]+?(?=\s+báo (?:ĐẠT|CHƯA ĐẠT))/gi,`$1${rev}`);
  rule=rep(rule,/(phòng ban code cần sửa\s*\()[^)]+(\))/gi,`$1${coders}$2`);
  reply=rep(reply,/^-\s*Nếu bạn là\s+@[^:\n]+:/gim,`- Nếu bạn là ${rev}:`);
  reply=rep(reply,/(thuộc phòng ban nào\s*\()[^)]+(\))/gi,`$1${coders}$2`);
  if(!touched&&(!rule.trim()||rule.trim()===FLOW.rule.trim())){
    rule=buildRuleTemplate(roles);
    reply=buildReplyTemplate(roles);
  }
  return{rule,reply};
}
function syncFlowInputs(forceRegen=false){
  const f=flow(),r=flowRoles();
  if(forceRegen){
    $('#wrule').value=buildRuleTemplate(r);
    $('#wreply').value=buildReplyTemplate(r);
    f.rule=$('#wrule').value;f.reply=$('#wreply').value;
    save();
    return;
  }
  if(!$('#wsync')?.checked)return;
  const synced=syncRuleTextInPlace($('#wrule').value,$('#wreply').value,r);
  $('#wrule').value=synced.rule;
  $('#wreply').value=synced.reply;
  f.rule=synced.rule;f.reply=synced.reply;
  save();
}
function renameAgentInFlow(oldName,newName){
  const f=flow(),r=flowRoles();
  if(f.planner&&f.planner.toLowerCase()===oldName.toLowerCase())f.planner=newName;
  for(const k of ['backend','frontend','review']){
    r[k]=r[k].map(n=>n.toLowerCase()===oldName.toLowerCase()?newName:n);
  }
  const re=new RegExp('@'+escRe(oldName)+'(?![\\p{L}\\p{N}_])','giu');
  if(f.rule)f.rule=f.rule.replace(re,'@'+newName);
  if(f.reply)f.reply=f.reply.replace(re,'@'+newName);
  if($('#wrule'))$('#wrule').value=f.rule||'';
  if($('#wreply'))$('#wreply').value=f.reply||'';
  toast('Đã tự động cập nhật @'+oldName+' → @'+newName+' trong Rule');
}
function applyAgentRole(name,role){
  const f=flow(),r=flowRoles();
  for(const k of ['backend','frontend','review']){
    r[k]=r[k].filter(n=>n.toLowerCase()!==name.toLowerCase());
  }
  if(role==='plan'){
    f.planner=name;
  }else if(role&&r[role]){
    r[role].push(name);
  }
  const synced=syncRuleTextInPlace(f.rule||'',f.reply||'',r);
  f.rule=synced.rule;f.reply=synced.reply;
  save();
  if(role)toast('Đã cập nhật @'+name+' vào Rule ('+role+')');
}
function seedRolesIfEmpty(){
  if(!cfg?.tabs)return;
  const f=flow(),r=flowRoles(),agents=here().filter(isAgent);
  const validNames=new Set(agents.map(t=>t.name.toLowerCase()));
  for(const k of ['backend','frontend','review']){
    r[k]=r[k].filter(n=>validNames.has(n.toLowerCase()));
  }
  if(!agents.some(t=>t.name.toLowerCase()===(f.planner||'').toLowerCase())){
    const p=agents.find(t=>/\bplan\b/i.test(t.name))||agents[0];
    if(p)f.planner=p.name;
  }
  if(f.planner){
    for(const k of ['backend','frontend','review']){
      r[k]=r[k].filter(n=>n.toLowerCase()!==f.planner.toLowerCase());
    }
  }
  if(!r.backend.length&&!r.frontend.length&&!r.review.length){
    for(const t of agents){
      if(t.name.toLowerCase()===(f.planner||'').toLowerCase())continue;
      if(/review|qa|test|kiểm/i.test(t.name))r.review.push(t.name);
      else if(/backend|\bbe\b|api|server/i.test(t.name))r.backend.push(t.name);
      else if(/\bui\b|frontend|\bfe\b|design/i.test(t.name))r.frontend.push(t.name);
    }
  }
}
const directDrafts=new Map();
const ROLE_LABELS={plan:'Plan',backend:'Backend',frontend:'Frontend',review:'Review'};
function setFlowTab(tab){
  const isDirect=tab!=='plan';
  flow().tab=isDirect?'direct':'plan';
  $('#wtab-direct').classList.toggle('active',isDirect);
  $('#wtab-plan').classList.toggle('active',!isDirect);
  $('#wpane-direct').hidden=!isDirect;
  $('#wpane-plan').hidden=isDirect;
  $('#wfoot-direct').hidden=!isDirect;
  $('#wfoot-plan').hidden=isDirect;
  save();
}
function updateDirectSummary(){
  const agents=here().filter(isAgent);
  const filled=agents.filter(t=>(directDrafts.get(t.id)||'').trim()).length;
  $('#wdirect-summary').textContent=`Đã nhập ${filled}/${agents.length} agent`;
}
async function buildDirectPayload(text){
  let payload=text.trim();
  if($('#wreport-plan').checked){
    const r=rootOf(tabOf(cfg.active));
    if(r){
      const outbox=await api.outbox(r);
      payload+=`\n(Xong tạo báo cáo .md gửi @plan trong "${outbox}")`;
    }
  }
  return payload;
}
async function sendDirectOne(t){
  const raw=(directDrafts.get(t.id)||'').trim();
  if(!raw){toast('Chưa nhập việc cho '+t.name);return false}
  if(!ui[t.id]){toast('Cửa sổ '+t.name+' chưa sẵn sàng');return false}
  const payload=await buildDirectPayload(raw);
  if(isCoder(t))markCoderDispatched(t);
  else if(isReviewer(t))getCodingState(t.tab).reviewDispatched=true;
  deliver(t,payload);
  directDrafts.delete(t.id);
  const ta=$('#wdirect-list')?.querySelector('textarea[data-tid="'+t.id+'"]');
  if(ta)ta.value='';
  updateDirectSummary();
  return true;
}
function renderDirectCards(){
  const host=$('#wdirect-list'),agents=here().filter(isAgent);
  if(!agents.length){
    host.replaceChildren(el('span',{className:'role-empty',textContent:'Chưa có khung chat CLI phù hợp. Bấm "+ Thêm agent" ở góc trên.'}));
    updateDirectSummary();
    return;
  }
  host.replaceChildren(...agents.map(t=>{
    const role=roleOfAgent(t.name);
    const dot=el('span',{className:'dot'});dot.style.background=t.color;
    const nameEl=el('span',{className:'dcard-name',textContent:'@'+t.name});
    let badge=null;
    if(role){badge=el('span',{className:'dcard-role',textContent:ROLE_LABELS[role]||role});badge.dataset.role=role}
    const sendBtn=el('button',{type:'button',className:'dcard-send',title:'Gửi riêng cho '+t.name+' (Ctrl+Enter)',onclick:async()=>{
      if(await sendDirectOne(t))toast('Đã giao việc cho '+t.name);
    }},ico('fa-solid fa-paper-plane'),'Gửi');
    const head=el('div',{className:'dcard-head'},dot,nameEl,...(badge?[badge]:[]),sendBtn);
    const ta=el('textarea',{rows:4,value:directDrafts.get(t.id)||'',placeholder:'Nhập việc riêng cho @'+t.name+' (Ctrl+Enter để gửi ngay)...'});
    ta.dataset.tid=t.id;
    ta.oninput=()=>{
      if(ta.value.trim())directDrafts.set(t.id,ta.value);
      else directDrafts.delete(t.id);
      updateDirectSummary();
    };
    ta.onkeydown=async e=>{
      if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){
        e.preventDefault();
        if(await sendDirectOne(t))toast('Đã giao việc cho '+t.name);
      }
    };
    return el('div',{className:'dcard'},head,ta);
  }));
  updateDirectSummary();
}
function renderFlowDialog(){
  const f=flow(),r=flowRoles(),agents=here().filter(isAgent);
  seedRolesIfEmpty();
  const makeChip=(t,active,onClick)=>{
    const dot=el('span',{className:'dot'});dot.style.background=t.color;
    return el('button',{type:'button',className:'rchip'+(active?' on':''),onclick:onClick},
      dot,'@'+t.name,...(active?[ico('fa-solid fa-check rcheck')]:[]));
  };
  const fillBox=(sel,roleKey,single)=>{
    const host=$(sel);
    const list=single?agents:agents.filter(t=>t.name.toLowerCase()!==(f.planner||'').toLowerCase());
    if(!list.length){
      host.replaceChildren(el('span',{className:'role-empty',textContent:'Chưa có khung chat CLI phù hợp. Bấm "+ Thêm agent" ở góc trên.'}));
      return;
    }
    host.replaceChildren(...list.map(t=>{
      const active=single?(f.planner&&f.planner.toLowerCase()===t.name.toLowerCase()):r[roleKey].some(n=>n.toLowerCase()===t.name.toLowerCase());
      return makeChip(t,active,()=>{
        if(single){
          f.planner=t.name;
          for(const k of ['backend','frontend','review'])r[k]=r[k].filter(n=>n.toLowerCase()!==t.name.toLowerCase());
        }else{
          if(active)r[roleKey]=r[roleKey].filter(n=>n.toLowerCase()!==t.name.toLowerCase());
          else r[roleKey].push(t.name);
        }
        renderFlowDialog();
        syncFlowInputs(false);
        side();
      });
    }));
  };
  fillBox('#wplan-chips','plan',true);
  fillBox('#wbe-chips','backend',false);
  fillBox('#wfe-chips','frontend',false);
  fillBox('#wrev-chips','review',false);
  $('#wsummary').textContent=`Plan: ${f.planner||'chưa chọn'} · Backend: ${r.backend.length} · Frontend: ${r.frontend.length} · Review: ${r.review.length}`;
  renderDirectCards();
}
function openFlow(){
  const f=flow();
  seedRolesIfEmpty();
  $('#wrule').value=f.rule||buildRuleTemplate(flowRoles());
  $('#wreply').value=f.reply||buildReplyTemplate(flowRoles());
  $('#wsync').checked=f.autoSync!==false;
  $('#wrule-once').checked=f.ruleOnce!==false;
  $('#wreport-plan').checked=!!f.reportPlan;
  const ar=f.autoReview!==false;
  $('#wauto-review').checked=ar;
  $('#wdirect-auto-review').checked=ar;
  setFlowTab(f.tab||'direct');
  renderFlowDialog();
  $('#wdlg').showModal();syncWebLayout();
}
function saveFlow(){
  const f=flow();
  Object.assign(f,{rule:$('#wrule').value,reply:$('#wreply').value,autoSync:$('#wsync').checked,ruleOnce:$('#wrule-once').checked,reportPlan:$('#wreport-plan').checked,autoReview:$('#wauto-review').checked});
  save();side();
}
const syncAutoReview=v=>{
  flow().autoReview=v;
  $('#wauto-review').checked=v;
  $('#wdirect-auto-review').checked=v;
  save();
};
$('#wtab-direct').onclick=()=>setFlowTab('direct');
$('#wtab-plan').onclick=()=>setFlowTab('plan');
$('#wreport-plan').onchange=()=>{flow().reportPlan=$('#wreport-plan').checked;save()};
$('#wrule-once').onchange=()=>{flow().ruleOnce=$('#wrule-once').checked;save()};
$('#wauto-review').onchange=e=>syncAutoReview(e.target.checked);
$('#wdirect-auto-review').onchange=e=>syncAutoReview(e.target.checked);
$('#wsend-all').onclick=async()=>{
  const targets=here().filter(t=>isAgent(t)&&(directDrafts.get(t.id)||'').trim());
  if(!targets.length)return toast('Hãy nhập việc vào ít nhất 1 ô agent trước khi gửi');
  const sent=[];
  for(const t of targets){if(await sendDirectOne(t))sent.push(t.name)}
  if(sent.length){toast('Đã giao việc cho '+sent.join(', '));$('#wdlg').close()}
};
$('#wsave').onclick=()=>{saveFlow();toast('Đã lưu phân công & Rule');$('#wdlg').close()};
$('#wclose').onclick=()=>$('#wdlg').close();
$('#wx').onclick=()=>$('#wdlg').close();
$('#wregen').onclick=()=>{syncFlowInputs(true);toast('Đã tạo lại mẫu Rule theo đúng phân công hiện tại')};
$('#wadd-agent').onclick=()=>edit(null);
async function runPlan(job,plannerName){
  seedRolesIfEmpty();
  const tab=tabOf(cfg.active),r=rootOf(tab),f=flow(),roles=flowRoles();
  const planner=(plannerName&&findWin(tab,plannerName))||findWin(tab,'plan');
  const selectedNames=new Set([...roles.backend,...roles.frontend,...roles.review].map(n=>n.toLowerCase()));
  const allOthers=here().filter(t=>isAgent(t)&&t!==planner);
  const pickedOthers=allOthers.filter(t=>selectedNames.has(t.name.toLowerCase()));
  const others=pickedOthers.length?pickedOthers:allOthers;
  if(!r){const msg='Hãy đặt thư mục dự án cho tab trước (bấm vào tên tab).';toast(msg);$('#to').textContent=msg;return false}
  if(!job||!planner||!others.length){const msg='Cần có nội dung việc, cửa sổ lên kế hoạch ('+(plannerName||f.planner||'chưa chọn')+') và ít nhất một cửa sổ CLI khác.';toast(msg);$('#to').textContent=msg;return false}
  const outbox='"'+await api.outbox(r)+'"';
  hops[cfg.active]=0;
  resetCodingState(cfg.active);
  const fullRule=fill(f.rule,{
    agents:others.map(t=>'@'+t.name).join(', '),
    planner:'@'+planner.name,
    backend:formatMentions(roles.backend,'@Backend'),
    frontend:formatMentions(roles.frontend,'@Frontend'),
    review:formatMentions(roles.review,'@Review'),
    outbox
  });
  const u=ui[planner.id];
  if(f.ruleOnce!==false&&u&&u.sentRule===fullRule&&u.sentRuleGen===u.gen){
    deliver(planner,'Công việc mới (áp dụng đúng rule & outbox đã nhận ở trên):\n'+job);
    toast('Đã giao nhanh cho '+planner.name+' (tiết kiệm token — dùng lại rule phiên này)');
  }else{
    deliver(planner,fullRule+'\n\nCông việc: '+job);
    if(u){u.sentRule=fullRule;u.sentRuleGen=u.gen}
    toast('Đã giao lên kế hoạch cho '+planner.name);
  }
  return true;
}
$('#wgo').onclick=async()=>{
  saveFlow();
  const job=$('#wjob').value.trim();
  if(await runPlan(job,flow().planner)){$('#wdlg').close();$('#wjob').value=''}
};
function ensureWebTabs(x){
  if(!x)return null;
  if(!Array.isArray(x.webTabs)||!x.webTabs.length){
    const id=uid();
    x.webTabs=[{id,url:x.url||'',title:''}];
    x.activeWebTab=id;
  }
  if(!x.webTabs.some(bt=>bt.id===x.activeWebTab))x.activeWebTab=x.webTabs[0].id;
  return x.webTabs;
}
function curWebTab(x){
  ensureWebTabs(x);
  return x.webTabs.find(bt=>bt.id===x.activeWebTab)||x.webTabs[0];
}
const webKey=(x,bt)=>x.id+':'+bt.id;
const curWebKey=()=>{const x=tabOf(cfg.active);return webKey(x,curWebTab(x))};
function renderWebTabs(){
  if(!cfg?.tabs)return;
  const x=tabOf(cfg.active);
  if(!x)return;
  ensureWebTabs(x);
  const canClose=x.webTabs.length>1;
  $('#web-tabs').replaceChildren(...x.webTabs.map((bt,i)=>{
    const active=bt.id===x.activeWebTab;
    const label=(bt.url||'').replace(/^https?:\/\//i,'').replace(/\/$/,'')||'Tab mới';
    const titleEl=el('span',{className:'wbtab-title',textContent:label,title:bt.url||'Tab mới'});
    const kids=[ico('fa-solid fa-globe'),titleEl];
    if(canClose){
      kids.push(el('span',{className:'wbtab-x',title:'Đóng tab trình duyệt',onclick:e=>{
        e.stopPropagation();
        api.web_go(webKey(x,bt),'close').catch(()=>{});
        x.webTabs.splice(i,1);
        if(x.activeWebTab===bt.id){
          const next=x.webTabs[Math.min(i,x.webTabs.length-1)];
          x.activeWebTab=next.id;
          $('#url').value=next.url||'';
        }
        renderWebTabs();save();syncWebLayout();
      }},ico('fa-solid fa-xmark')));
    }
    return el('button',{type:'button',className:'wbtab'+(active?' active':''),onclick:()=>{
      if(x.activeWebTab===bt.id)return;
      x.activeWebTab=bt.id;
      $('#url').value=bt.url||'';
      renderWebTabs();save();syncWebLayout();
    }},...kids);
  }));
}
$('#wtab-add').onclick=()=>{
  const x=tabOf(cfg.active);
  if(!x)return;
  ensureWebTabs(x);
  const bt={id:uid(),url:'',title:''};
  x.webTabs.push(bt);
  x.activeWebTab=bt.id;
  renderWebTabs();
  $('#url').value='';$('#url').focus();
  save();syncWebLayout();
};
function showWeb(on){
  cfg.web=on;
  $('#web').hidden=!on;$('#web-resizer').hidden=!on;
  if(on){cfg.files=false;$('#files').hidden=true;$('#files-resizer').hidden=true;renderWebTabs()}
  side();save();syncWebLayout();
}
function findUrl(id,data){
  const hit=data.replace(/\x1b\[[0-9;]*m/g,'').match(/https?:\/\/(localhost|127\.0\.0\.1):\d+/),t=cfg.terms.find(t=>t.id===id);
  if(!hit||!t)return;
  const x=tabOf(t.tab),bt=curWebTab(x);
  if(bt&&!bt.url){bt.url=hit[0];x.url=hit[0];save();if(x.id===cfg.active)renderWebTabs()}
}
let placed='';
async function syncWebLayout(){
  if(!cfg?.tabs||!api)return;
  const tab=tabOf(cfg.active),bt=curWebTab(tab),wk=webKey(tab,bt);
  const b=$('#view').getBoundingClientRect(),k=devicePixelRatio;
  const rect=$('#web').hidden||document.querySelector('dialog[open]')?null:[b.x*k,b.y*k,b.width*k,b.height*k].map(Math.round);
  const key=JSON.stringify([wk,rect]);
  if(key!==placed){placed=key;try{await api.web_layout(wk,rect,bt.url||'')}catch(e){toast('Lỗi trình duyệt: '+e)}}
  if(rect&&document.activeElement!==$('#url')){
    const now=await api.web_go(wk,'get');
    if(now&&now!=='about:blank'){
      $('#url').value=now;
      if(bt.url!==now){bt.url=now;tab.url=now;save();renderWebTabs()}
    }else $('#url').value=bt.url||'';
  }
}
setInterval(syncWebLayout,300);
window.addEventListener('resize',syncWebLayout);
for(const id of ['#dlg','#tdlg','#wdlg','#rdlg'])$(id)?.addEventListener('close',syncWebLayout);
const web=(action,value)=>api.web_go(curWebKey(),action,value).catch(e=>toast('Lỗi trình duyệt: '+e));
$('#url').onkeydown=e=>{
  let v=e.target.value.trim();if(e.key!=='Enter'||!v)return;
  if(!/^[a-z]+:\/\//i.test(v))v=(/^(localhost|127\.|\d+\.)/.test(v)?'http://':'https://')+v;
  const x=tabOf(cfg.active),bt=curWebTab(x);
  bt.url=v;x.url=v;save();renderWebTabs();web('url',v);e.target.blur();
};
$('#wback').onclick=()=>web('back');$('#wfwd').onclick=()=>web('forward');$('#wre').onclick=()=>web('reload');$('#wdev').onclick=()=>web('devtools');
$('#wshot').onclick=async()=>{
  try{const data=await api.web_capture(curWebKey());if(!data)return toast('Chưa chụp được');
    const p=await api.save_image(data,'png',rootOf(tabOf(cfg.active)));attach(p)}catch(e){toast('Không chụp được: '+e)}
};
const PICKER=`(()=>{window.__adPick='';let old;const mark=e=>{if(old)old.style.outline='';old=e.target;old.style.outline='2px solid #3b82f6'};
const take=e=>{e.preventDefault();e.stopPropagation();const t=e.target;t.style.outline='';removeEventListener('mouseover',mark,true);removeEventListener('click',take,true);
window.__adPick=('Phần tử <'+t.tagName.toLowerCase()+'> class="'+(t.getAttribute('class')||'')+'" chữ "'+(t.innerText||'').slice(0,80)+'" tại '+location.href).replace(/\\s+/g,' ')};
addEventListener('mouseover',mark,true);addEventListener('click',take,true)})()`;
$('#wel').onclick=async()=>{
  const id=curWebKey();
  try{
    await api.web_script(id,PICKER);toast('Bấm vào phần tử trên trang');
    for(let i=0;i<120;i++){
      await new Promise(r=>setTimeout(r,500));
      const found=await api.web_script(id,'window.__adPick');
      if(found){$('#msg').value+=($('#msg').value?'\n':'')+found+' — ';$('#msg').focus();return}
    }
  }catch(e){toast('Không chọn được: '+e)}
};
let seq=Date.now()%100000;
const tell=(text,buttons)=>api?.remote_send?.(text,buttons||null);
function screen(t){
  const b=ui[t.id].term.buffer.active,out=[];
  for(let i=Math.max(0,b.length-80);i<b.length;i++)out.push(b.getLine(i)?.translateToString(true)||'');
  return out.join('\n').replace(/\n{3,}/g,'\n\n').trim().split('\n').slice(-30).join('\n').slice(-3500);
}
const HELP=`/ds: xem các tab và phòng ban
/tab Tên: đổi tab
/plan Nội dung: giao lên kế hoạch
@Tên nội dung: giao việc trực tiếp
/xem Tên: xem màn hình
/phim Tên enter|esc|len|xuong|tab|ctrlc|y|n|0-9
/reset Tên: mở lại
/auto hoặc /duyet: tự gửi hoặc chờ duyệt`;
const KEYS={enter:'\r',esc:'\x1b',len:'\x1b[A',xuong:'\x1b[B',tab:'\t',ctrlc:'\x03'};
async function onRemote(text){
  const x=tabOf(cfg.rtab)||tabOf(cfg.active),[,cmd='',arg='']=text.trim().match(/^(\/\w+|@)?\s*([\s\S]*)$/);
  const flat=(arg+' ').replace(/\s/g,' ').toLowerCase();
  const win=cfg.terms.filter(t=>t.tab===x.id&&isAgent(t)&&flat.startsWith(t.name.toLowerCase()+' ')).sort((a,b)=>b.name.length-a.name.length)[0];
  const rest=win?arg.slice(win.name.length).trim():'';
  if(cmd==='/ds')return tell(cfg.tabs.map(tab=>(tab.id===x.id?'▶ ':'')+tab.name+': '+cfg.terms.filter(t=>t.tab===tab.id&&isAgent(t)).map(t=>t.name+(ui[t.id]?.armed?' ⏳':' ✅')).join(', ')).join('\n')+'\nChế độ: '+(flow().auto?'tự gửi':'chờ duyệt'));
  if(cmd==='/tab'){const found=cfg.tabs.find(t=>t.name.toLowerCase()===arg.toLowerCase());if(!found)return tell('Không có tab này. Gõ /ds');cfg.rtab=found.id;save();return tell('Đang điều khiển tab '+found.name)}
  if(cmd==='/auto'||cmd==='/duyet'){flow().auto=cmd==='/auto';side();save();return tell('Chế độ: '+(flow().auto?'tự gửi':'chờ duyệt'))}
  if(cmd==='/ok'||cmd==='/no'){const card=[...cards.values()].find(c=>c.n==arg);if(!card)return tell('Việc này không còn chờ');await(cmd==='/ok'?card.ok():card.no());return tell(cmd==='/ok'?'Đã duyệt':'Đã bỏ')}
  if(cmd==='/plan'){
    const r=rootOf(x),f=flow(),roles=flowRoles(),planner=findWin(x,'plan');
    const allOthers=cfg.terms.filter(t=>t.tab===x.id&&isAgent(t)&&t!==planner);
    const selectedNames=new Set([...roles.backend,...roles.frontend,...roles.review].map(n=>n.toLowerCase()));
    const pickedOthers=allOthers.filter(t=>selectedNames.has(t.name.toLowerCase()));
    const others=pickedOthers.length?pickedOthers:allOthers;
    if(!arg||!r||!planner||!others.length)return tell('Cần nội dung, thư mục dự án cho tab, cửa sổ '+(f.planner||'Plan')+' và một cửa sổ CLI khác');
    hops[x.id]=0;resetCodingState(x.id);ui[planner.id].remote=true;
    const outbox='"'+await api.outbox(r)+'"';
    const fullRule=fill(f.rule,{agents:others.map(t=>'@'+t.name).join(', '),planner:'@'+planner.name,backend:formatMentions(roles.backend,'@Backend'),frontend:formatMentions(roles.frontend,'@Frontend'),review:formatMentions(roles.review,'@Review'),outbox});
    const u=ui[planner.id];
    if(f.ruleOnce!==false&&u&&u.sentRule===fullRule&&u.sentRuleGen===u.gen){
      deliver(planner,'Công việc mới (áp dụng đúng rule & outbox đã nhận ở trên):\n'+arg);
    }else{
      deliver(planner,fullRule+'\n\nCông việc: '+arg);
      if(u){u.sentRule=fullRule;u.sentRuleGen=u.gen}
    }
    return tell('Đã giao '+planner.name+' lên kế hoạch');
  }
  if(!['@','/xem','/phim','/reset'].includes(cmd))return tell(HELP);
  if(!win)return tell('Không thấy cửa sổ CLI đó. Gõ /ds');
  if(cmd==='/xem')return tell(screen(win));
  if(cmd==='/reset'){await start(win);return tell('Đã mở lại '+win.name)}
  const data=cmd==='@'?rest:KEYS[rest]||(/^[0-9yn]$/.test(rest)?rest:'');
  if(!data)return tell(HELP);
  ui[win.id].remote=true;
  if(cmd==='@'){if(isCoder(win))markCoderDispatched(win);else if(isReviewer(win))getCodingState(win.tab).reviewDispatched=true;deliver(win,data)}
  else{ui[win.id].armed=Date.now();type(win.id,data)}
  tell('Đã gửi cho '+win.name);
}
async function openRemote(){
  $('#rinfo').textContent=await api.remote_status()?'Đang bật và đã ghép nối.':'Chưa ghép nối.';
  $('#rdlg').showModal();syncWebLayout();
}
$('#ron').onclick=async()=>{
  try{const r=await api.remote_setup($('#rtoken').value);$('#rtoken').value='';$('#rinfo').textContent='Mở @'+r.bot+' trên điện thoại và gửi: /pair '+r.code}
  catch(e){$('#rinfo').textContent='Token không đúng hoặc không có mạng.'}
};
$('#roff').onclick=async()=>{await api.remote_off();$('#rinfo').textContent='Đã tắt.'};
$('#rclose').onclick=()=>$('#rdlg').close();
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>e.preventDefault());
document.addEventListener('paste',e=>{
  const data=e.clipboardData,images=[...data.files].filter(f=>f.type.startsWith('image/'));
  if(!images.length||/[\t\n]/.test(data.getData('text/plain').trim()))return;
  e.preventDefault();e.stopPropagation();
  const inTerm=e.target.closest?.('section')&&ui[last];
  for(const image of images){
    const reader=new FileReader();
    reader.onload=async()=>{
      try{
        const p=await api.save_image(reader.result.split(',')[1],image.type.split('/')[1],root());
        if(inTerm)return inTerm.term.paste('"'+p+'" ');
        thumbs[p]=reader.result;attach(p);$('#msg').focus();
      }catch(err){toast('Không dán được ảnh: '+err)}
    };
    reader.readAsDataURL(image);
  }
},true);
async function pasteFromClipboardTo(target){
  const applyText=txt=>{
    if(!txt)return false;
    if(target.kind==='term'){target.term.paste(txt);return true}
    const m=$('#msg');
    const s=m.selectionStart??m.value.length,en=m.selectionEnd??m.value.length;
    m.setRangeText(txt,s,en,'end');
    cur=0;suggest();updateTo();m.focus();
    return true;
  };
  if(navigator.clipboard?.read){
    try{
      const items=await navigator.clipboard.read();
      for(const item of items){
        const imgType=item.types.find(t=>t.startsWith('image/'));
        if(imgType){
          const blob=await item.getType(imgType);
          const dataUrl=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(blob)});
          const p=await api.save_image(dataUrl.split(',')[1],imgType.split('/')[1],root());
          if(target.kind==='term')target.term.paste('"'+p+'" ');
          else{thumbs[p]=dataUrl;attach(p);$('#msg').focus()}
          return;
        }
      }
    }catch{}
  }
  let txt='';
  try{if(navigator.clipboard?.readText)txt=await navigator.clipboard.readText()}catch{}
  if(!txt&&api?.read_clipboard){try{txt=await api.read_clipboard()}catch{}}
  if(!applyText(txt))toast('Clipboard đang trống');
}
$('#msg').addEventListener('contextmenu',e=>{if(e.shiftKey)return;e.preventDefault();$('#msg').focus();pasteFromClipboardTo({kind:'chat'})});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey&&e.code==='KeyS')&&e.target===$('#code')){e.preventDefault();saveFile()}
  if(e.key==='/'&&!e.ctrlKey&&!e.target.closest('input,textarea,select,dialog')){e.preventDefault();$('#msg').focus()}
});
$('#new').onclick=()=>edit(null);
$('#rail-agents').onclick=()=>{cfg.hideSide=!cfg.hideSide;side();save();syncWebLayout()};
$('#rail-files').onclick=()=>showFiles(!cfg.files);
$('#rail-web').onclick=()=>showWeb(!cfg.web);
$('#rail-remote').onclick=openRemote;
$('#rail-new').onclick=()=>edit(null);
$('#rail-flow').onclick=openFlow;
const pick=v=>{here().forEach(t=>t.sel=v);side();save()};
$('#all').onclick=()=>pick(true);$('#none').onclick=()=>pick(false);

setupSplitter($('#side-resizer'),$('aside'),{side:'left',key:'sideW',min:170,max:480,def:220});
setupSplitter($('#files-resizer'),$('#files'),{side:'right',key:'filesW',min:260,max:()=>Math.floor(window.innerWidth*0.75),def:380});
setupSplitter($('#web-resizer'),$('#web'),{side:'right',key:'webW',min:280,max:()=>Math.floor(window.innerWidth*0.75),def:520});

addEventListener('pywebviewready',async()=>{
  api=pywebview.api;
  cfg=await api.load()||{terms:[make('Claude Code','claude','#3b82f6'),make('Codex','codex','#0ea5e9'),make('Antigravity','agy','#8b5cf6')]};
  if(!cfg.tabs){cfg.tabs=[{id:'p1',name:'Dự án 1',cwd:''}];cfg.active='p1';cfg.terms.forEach(t=>t.tab='p1')}
  if(cfg.web&&cfg.files)cfg.files=false;
  seedRolesIfEmpty();
  applyPanelWidths();
  (async function loop(){
    for(const[id,g,d]of await api.poll()){
      if(ui[id]?.gen===g){
        const u=ui[id];
        u.out=Date.now();u.term.write(d);findUrl(id,d);
        if(u.watch&&!u.watch.warned&&Date.now()-u.watch.at>2500){
          const clean=d.replace(ANSI_RE,'').trim();
          if(clean){
            u.watch.postBytes+=clean.length;
            if(u.watch.postBytes>=40)u.watch=null;
          }
        }
      }
    }
    setTimeout(loop,10);
  })();
  (async function listen(){const m=await api.remote_poll();if(m)try{await onRemote(m)}catch(e){tell('Lỗi: '+e)}listen()})();
  side();$('#files').hidden=!cfg.files;$('#files-resizer').hidden=!cfg.files;$('#web').hidden=!cfg.web;$('#web-resizer').hidden=!cfg.web;for(const t of cfg.terms)await build(t);
  side();
  updateCodeView();
  syncWebLayout();
});
