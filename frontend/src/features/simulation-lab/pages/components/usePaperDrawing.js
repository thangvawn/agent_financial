import { useEffect, useState } from 'react'
import { drawingTools, readDrawings } from '../../utils/paperDrawings'

function history(state, action) {
  const {past,shapes,future}=state
  if (action.type==='undo') return past.length ? {past:past.slice(0,-1),shapes:past.at(-1),future:[shapes,...future]} : state
  if (action.type==='redo') return future.length ? {past:[...past,shapes],shapes:future[0],future:future.slice(1)} : state
  const next = action.type==='add' ? [...shapes,action.shape] : shapes.filter(s=>s.id!==action.id)
  return {past:[...past.slice(-39),shapes],shapes:next,future:[]}
}

export function usePaperDrawing(storageKey, onPickLimit) {
  const [state,setState] = useState(()=>({past:[],shapes:storageKey ? readDrawings(storageKey) : [],future:[]}))
  const {past,shapes,future} = state
  const [tool,setTool] = useState('cross')
  const [start,setStart] = useState(null)
  const [note,setNote] = useState('')
  const [saveFailed,setSaveFailed] = useState(false)
  const current = drawingTools.find(t=>t.id===tool)

  function dispatch(action) {
    const next = history(state,action)
    setState(next)
    if (!storageKey) return
    try { localStorage.setItem(storageKey,JSON.stringify(next.shapes)); setSaveFailed(false) }
    catch { setSaveFailed(true) }
  }
  useEffect(()=>{
    function cancel(e) { if(e.key==='Escape'){setTool('cross');setStart(null);setNote('')} }
    window.addEventListener('keydown',cancel)
    return ()=>window.removeEventListener('keydown',cancel)
  },[])
  function choose(id) { setTool(id);setStart(null);setNote('') }
  function add(data) {
    dispatch({type:'add',shape:{id:crypto.randomUUID(),kind:tool,...data}})
    choose('cross')
  }
  function click(point) {
    if (tool==='limit') { onPickLimit(Math.round(point.price)); choose('cross'); return }
    if (!current || (tool==='text' && start)) return
    if ((current.pair || tool==='text') && !start) { setStart(point); return }
    if (current.pair && start.time===point.time && start.price===point.price) return
    add(current.pair ? {start,end:point} : {start:point})
  }
  function submitNote(e) { e.preventDefault(); if (note.trim() && start) add({start,text:note.trim()}) }
  const hint = tool==='limit' ? 'Chạm vào biểu đồ để chọn giá LO' : current && (start && current.pair
    ? current.label+' · Chọn điểm cuối' : current.label+(current.pair?' · Chọn điểm đầu':' · Chọn vị trí'))
  return {tool,choose,shapes,start,note,setNote,submitNote,click,hint,saveFailed,
    pair:current?.pair, segment:(first,end)=>add({start:first,end}),
    remove:id=>dispatch({type:'remove',id}), undo:()=>{choose('cross');dispatch({type:'undo'})}, redo:()=>{choose('cross');dispatch({type:'redo'})},
    canUndo:!!past.length,canRedo:!!future.length}
}
