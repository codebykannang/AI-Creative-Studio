import { useEffect, useState } from 'react'

const art = n => '/api/art/' + n
const api = async (url, opt = {}) => {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opt })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error || 'Request failed')
  return d
}
const STYLES = {
  text: ['Friendly', 'Professional', 'Poetic', 'Funny', 'Short and punchy'],
  image: ['Cinematic', 'Watercolor', '3D render', 'Anime', 'Soft pastel', 'Minimal vector'],
}
const IDEAS = {
  text: ['A warm welcome email for new customers', 'Instagram caption for a rainy-day coffee', 'A 30-second ad script for a bike shop'],
  image: ['A lighthouse on a cliff at sunrise', 'A cozy reading nook full of plants', 'A tiny robot gardening on Mars'],
}
const FEATURES = [
  ['Write text', 'Captions, stories, product copy and scripts in the tone you choose.', 'f-text'],
  ['Generate images', 'Turn a sentence into artwork in square, wide or tall formats.', 'f-image'],
  ['Improve prompts', 'Rewrite a rough idea into a detailed prompt before you generate.', 'f-magic'],
  ['Keep everything', 'Every result is saved so you can search, copy and reuse it.', 'f-keep'],
]
const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'Just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(ts).toLocaleDateString() }

const Img = ({ s, className = '', children }) => <div className={'imgbg ' + className} style={{ '--img': `url(${art(s)})` }}>{children}</div>

function Result({ item, say, extra }) {
  const copy = async () => { try { await navigator.clipboard.writeText(item.type === 'image' ? location.origin + item.result : item.result); say(item.type === 'image' ? 'Image link copied' : 'Text copied') } catch { say('Copy blocked by browser') } }
  const download = () => {
    const a = document.createElement('a')
    a.href = item.type === 'image' ? item.result : URL.createObjectURL(new Blob([item.result], { type: 'text/plain' }))
    a.download = `ai-creative-studio-${item.id}.${item.type === 'image' ? 'jpg' : 'txt'}`
    a.click(); say('Download started')
  }
  return (
    <article className="result">
      {item.type === 'image' ? <img src={item.result} alt={item.prompt} /> : <div className="paper">{item.result}</div>}
      <div className="row">
        <button className="btn sm" onClick={copy}>Copy</button>
        <button className="btn ghost sm" onClick={download}>Download</button>
        {extra}
      </div>
    </article>
  )
}

function Landing({ go }) {
  return (
    <>
      <Img s="hero" className="hero">
        <span className="eyebrow">✦ AI Creative Studio</span>
        <h1>Describe it. <em>AI</em> creates it.</h1>
        <p>Write a few words and get finished copy or a new image. Sharpen rough ideas with one click, then copy, download or revisit everything from your history.</p>
        <div className="row"><button className="btn big" onClick={() => go('studio')}>Open the studio</button><button className="btn ghost big" onClick={() => go('history')}>View history</button></div>
      </Img>
      <h2 className="sec">What you can do</h2>
      <div className="grid">{FEATURES.map(([t, d, s]) => <Img key={t} s={s} className="feat"><h3>{t}</h3><p>{d}</p></Img>)}</div>
    </>
  )
}

function Studio({ hist, reload, say, seed }) {
  const [mode, setMode] = useState(seed?.type || 'text')
  const [prompt, setPrompt] = useState(seed?.prompt || '')
  const [style, setStyle] = useState(''), [size, setSize] = useState('1024x1024')
  const [busy, setBusy] = useState(''), [out, setOut] = useState(null), [err, setErr] = useState('')
  const run = async (kind, fn) => { setBusy(kind); setErr(''); try { await fn() } catch (e) { setErr(e.message + '. Check your connection and try again.') } setBusy('') }
  const generate = () => { if (prompt.trim() && !busy) run('gen', async () => { const it = await api('/api/' + mode, { method: 'POST', body: JSON.stringify({ prompt, style, size }) }); setOut(it); reload() }) }
  const improve = () => { if (prompt.trim() && !busy) run('imp', async () => { const d = await api('/api/improve', { method: 'POST', body: JSON.stringify({ prompt, type: mode }) }); setPrompt(d.prompt); say('Prompt improved') }) }
  const n = t => hist.filter(h => h.type === t).length
  const ratio = { '1024x1024': '1/1', '1280x720': '16/9', '720x1280': '9/16' }[size]

  return (
    <>
      <div className="stats">
        {[['Creations', hist.length], ['Texts', n('text')], ['Images', n('image')]].map(([l, v], i) => <div key={l} className={'stat s' + (i + 1)}><b>{v}</b><span>{l}</span></div>)}
      </div>
      <div className="studio">
        <section className="panel composer">
          <div className="row between">
            <div className="seg">{['text', 'image'].map(m => <button key={m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setStyle('') }}>{m === 'text' ? 'Write text' : 'Make image'}</button>)}</div>
            {mode === 'image' && <select aria-label="Image size" value={size} onChange={e => setSize(e.target.value)}><option value="1024x1024">Square</option><option value="1280x720">Wide</option><option value="720x1280">Tall</option></select>}
          </div>
          <div className="field">
            <textarea maxLength={600} value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => (e.ctrlKey || e.metaKey) && e.key === 'Enter' && generate()} placeholder={mode === 'text' ? 'What should I write?' : 'What should I draw?'} />
            <div className="fbar"><span className="muted">{prompt.length}/600</span><button className="magic" disabled={!prompt.trim() || !!busy} onClick={improve}>{busy === 'imp' ? 'Improving…' : '✨ Improve prompt'}</button></div>
          </div>
          <div><p className="lbl">Need a spark? Try one</p><div className="row">{IDEAS[mode].map(i => <button key={i} className="chip" onClick={() => setPrompt(i)}>{i}</button>)}</div></div>
          <div><p className="lbl">{mode === 'text' ? 'Tone' : 'Style'}</p><div className="row">{STYLES[mode].map(s => <button key={s} className={'chip' + (style === s ? ' on' : '')} onClick={() => setStyle(style === s ? '' : s)}>{s}</button>)}</div></div>
          <button className="btn big wide" disabled={!prompt.trim() || !!busy} onClick={generate}>{busy === 'gen' ? 'Creating…' : 'Generate'} <kbd>Ctrl + Enter</kbd></button>
        </section>
        <section className="canvas">
          {err && <p className="err" role="alert">{err}</p>}
          {busy === 'gen' ? <div className="skel" style={{ aspectRatio: mode === 'image' ? ratio : '4/3' }}><span>Creating your {mode}…</span></div>
            : out ? <Result item={out} say={say} extra={<button className="btn ghost sm" onClick={generate}>Regenerate</button>} />
            : <Img s="empty" className="empty"><h3>Your creation appears here</h3><p>Write a prompt, pick a {mode === 'text' ? 'tone' : 'style'} and press Generate.</p></Img>}
          {hist.length > 0 && <div><p className="lbl">Recent</p><div className="recent">{hist.slice(0, 5).map(h => <button key={h.id} className="thumb" onClick={() => setOut(h)} title={h.prompt}>{h.type === 'image' ? <img src={h.result} alt="" /> : <span>{h.result.slice(0, 60)}</span>}</button>)}</div></div>}
        </section>
      </div>
    </>
  )
}

function History({ hist, reload, say, reuse }) {
  const [q, setQ] = useState(''), [f, setF] = useState('all'), [sure, setSure] = useState(false)
  const list = hist.filter(h => (f === 'all' || h.type === f) && h.prompt.toLowerCase().includes(q.toLowerCase()))
  const del = async id => { await api('/api/history/' + id, { method: 'DELETE' }); reload(); say('Deleted') }
  const wipe = async () => { if (!sure) { setSure(true); return setTimeout(() => setSure(false), 3000) } await api('/api/history', { method: 'DELETE' }); setSure(false); reload() }
  return (
    <>
      <div className="row between"><h2>History <span className="muted">{list.length}</span></h2>
        <div className="row"><input className="search" placeholder="Search prompts" value={q} onChange={e => setQ(e.target.value)} />
          <div className="seg">{[['all', 'All'], ['text', 'Text'], ['image', 'Images']].map(([v, l]) => <button key={v} className={f === v ? 'on' : ''} onClick={() => setF(v)}>{l}</button>)}</div>
          <button className="btn ghost sm" onClick={wipe}>{sure ? 'Click again to confirm' : 'Delete all'}</button></div></div>
      {!list.length ? <Img s="empty2" className="empty"><h3>Nothing here yet</h3><p>Create something in the studio and it will show up here.</p></Img> :
        <div className="grid hist">{list.map(h => (
          <div key={h.id} className="hcard">
            <div className="meta"><span className={'badge ' + h.type}>{h.type === 'image' ? 'Image' : 'Text'}</span><small className="muted">{ago(h.ts)}</small></div>
            <Result item={h} say={say} />
            <p className="muted clamp">“{h.prompt}”</p>
            <div className="row"><button className="btn ghost sm" onClick={() => reuse(h)}>Reuse prompt</button><button className="btn ghost sm" onClick={() => del(h.id)}>Delete</button></div>
          </div>))}</div>}
    </>
  )
}

export default function App() {
  const [page, setPage] = useState('home'), [hist, setHist] = useState([]), [toast, setToast] = useState(''), [seed, setSeed] = useState(null)
  const say = m => { setToast(m); setTimeout(() => setToast(''), 1800) }
  const reload = () => api('/api/history').then(setHist).catch(() => {})
  useEffect(() => { reload() }, [])
  const go = p => { setPage(p); window.scrollTo(0, 0) }
  const reuse = h => { setSeed({ ...h, k: Date.now() }); go('studio') }
    const links = [['home', 'Home'], ['studio', 'Studio'], ['history', 'History']]
  return (
    <>
      <div className="bg" key={page}><img src={art(page)} alt="" onLoad={e => e.target.classList.add('ok')} onError={e => e.target.remove()} /></div>
      <nav>
        <b className="logo" onClick={() => go('home')}><i>✦</i> AI Creative Studio</b>
        <div className="links">{links.map(([p, l]) => <a key={p} className={page === p ? 'on' : ''} onClick={() => go(p)}>{l}</a>)}</div>
        <button className="btn sm" onClick={() => go('studio')}>Start creating</button>
      </nav>
      <main>
        {page === 'home' && <Landing go={go} />}
        {page === 'studio' && <Studio key={seed?.k} hist={hist} reload={reload} say={say} seed={seed} />}
        {page === 'history' && <History hist={hist} reload={reload} say={say} reuse={reuse} />}
      </main>
      <div className="tabbar">{links.map(([p, l]) => <a key={p} className={page === p ? 'on' : ''} onClick={() => go(p)}>{l}</a>)}</div>
      <div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div>
    </>
  )
}
