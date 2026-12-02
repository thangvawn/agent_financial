/** Preserve focus when a read-only poll replaces an interactive region. */
export function focusSnapshot(root:HTMLElement){
  const active=root.contains(document.activeElement)?document.activeElement as HTMLElement:null;
  if(!active)return ()=>{};
  const id=active.id;
  const keys=['data-pt-action','data-pt-tab','data-pt-interval','data-workbench','data-paper-trader','data-journal-trader','data-research-session','data-delete-session','data-research-report','data-library-id'];
  const key=keys.find(k=>active.hasAttribute(k));const value=key?active.getAttribute(key):null;
  const summary=active.tagName==='SUMMARY'?active.parentElement?.id:'';
  const row=active.tagName==='SUMMARY'?active.parentElement?.dataset.row:'';
  const library=active.dataset.libraryId?`[data-library-scope="${CSS.escape(active.dataset.libraryScope||'')}"][data-library-saved="${CSS.escape(active.dataset.librarySaved||'')}"]`:'';
  return ()=>{if(active.isConnected)return;const selector=id?'#'+CSS.escape(id):summary?'#'+CSS.escape(summary)+' > summary':row?`[data-row="${CSS.escape(row)}"] > summary`:key?`[${key}="${CSS.escape(value||'')}"]${library}`:'';if(selector)root.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});};
}

/** Delegated so lazily mounted tablists share the same keyboard behavior. */
export function installTabKeyboard(root:Document|HTMLElement){
  root.addEventListener('keydown',event=>{
    const key=(event as KeyboardEvent).key;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(key))return;
    const current=(event.target as Element).closest<HTMLElement>('[role="tab"]');
    const list=current?.closest('[role="tablist"]');if(!list||!current)return;
    const tabs=Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]')).filter(t=>!t.disabled&&t.getClientRects().length>0);
    const index=tabs.indexOf(current as HTMLButtonElement);if(index<0)return;
    const next=key==='Home'?0:key==='End'?tabs.length-1:(index+(key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
    event.preventDefault();tabs[next].click();tabs.forEach((t,i)=>t.tabIndex=i===next?0:-1);tabs[next].focus();
  });
}
