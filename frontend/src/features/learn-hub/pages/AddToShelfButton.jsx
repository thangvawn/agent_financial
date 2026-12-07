import {useState} from 'react'
import {Bookmark,Check} from 'lucide-react'
import {resolveBookSource} from './bookSource'

export default function AddToShelfButton({book,library,compact=false}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  if(!library)return null
  const source=resolveBookSource(book)
  const saved=library.items.some(item=>item.source_url===source.sourceUrl || item.id===book.library_id)
  async function save() {
    setBusy(true);setError('')
    try{await library.add(book)}catch(cause){setError(cause.message)}finally{setBusy(false)}
  }
  const text=saved?'Đã có trên kệ':busy?'Đang thêm…':'Thêm vào kệ'
  return <>
    <button
      className={compact?`lh-save-pill ${saved?'is-saved':''}`:'lhc-btn lhc-btn--outline'}
      type="button" disabled={busy || saved || !source.sourceUrl} onClick={save}
      title={text} aria-label={text}
    >
      {compact?(saved?<Check size={14}/>:<Bookmark size={14}/>):null}
      {!compact && text}
    </button>
    {error && <span role="alert" className="pl-error">{error}</span>}
  </>
}
