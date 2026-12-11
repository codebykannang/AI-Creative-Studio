import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const dir = path.dirname(fileURLToPath(import.meta.url))
const DB = path.join(dir, 'data.json'), IMG = path.join(dir, 'images'), DIST = path.join(dir, '../client/dist')
fs.mkdirSync(IMG, { recursive: true })
const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')) } catch { return [] } }
const save = l => fs.writeFileSync(DB, JSON.stringify(l, null, 1))
const keep = item => { const rec = { id: Date.now().toString(36), ts: Date.now(), ...item }; save([rec, ...load()].slice(0, 200)); return rec }

const TEXT_API = process.env.TEXT_API || 'https://text.pollinations.ai'
const IMAGE_API = process.env.IMAGE_API || 'https://image.pollinations.ai'
const ask = async (prompt, system) => {
  const r = await fetch(`${TEXT_API}/${encodeURIComponent(prompt)}?system=${encodeURIComponent(system)}`)
  if (!r.ok) throw new Error('Text service returned ' + r.status)
  return (await r.text()).trim()
}
const h = fn => (req, res) => fn(req, res).catch(e => res.status(502).json({ error: e.message }))

const app = express()
app.use(cors(), express.json())
app.use('/images', express.static(IMG))

// ---- AI background art (generated once by Pollinations, then cached on disk) ----
const ART = {
  home:    ['vast glowing AI neural network shaped like a human brain made of light, purple and cyan nebula galaxy, ultra detailed digital art, cinematic, dark background', 1920, 1080, 11],
  studio:  ['futuristic AI creative studio with floating holographic canvases and paintbrushes made of light, magenta and electric blue neon, dreamy digital art, dark', 1920, 1080, 22],
  history: ['endless dark futuristic gallery of glowing floating artworks, purple and teal lights, depth of field, digital art', 1920, 1080, 33],
  hero:    ['astronaut painter creating a glowing galaxy on a giant holographic canvas, vibrant purple pink cyan colors, ultra detailed sci-fi digital art, cinematic lighting', 1600, 900, 44],
  'f-text':  ['glowing quill pen writing streams of luminous letters into the cosmos, violet and gold light, digital art, dark background', 900, 600, 55],
  'f-image': ['surreal floating islands with neon waterfalls under a colorful aurora sky, vibrant AI digital painting, dark', 900, 600, 66],
  'f-magic': ['magic wand releasing sparkling particles that turn a rough sketch into a masterpiece, pink and cyan neon, digital art, dark', 900, 600, 77],
  'f-keep':  ['glowing crystal vault holding floating luminous memory cubes, cyan and violet light, futuristic digital art, dark', 900, 600, 88],
  empty:   ['swirling glowing paint particles forming an empty magical canvas, neon purple and blue, dreamy digital art, dark', 1000, 600, 99],
  empty2:  ['quiet futuristic archive room with soft glowing frames, violet and teal ambient light, digital art, dark', 1000, 600, 111],
}
let artQ = Promise.resolve(); const pending = {}
const getArt = name => {
  const file = path.join(IMG, `art-${name}.jpg`)
  if (fs.existsSync(file)) return Promise.resolve(file)
  return pending[name] ??= (artQ = artQ.catch(() => {}).then(async () => {
    const [p, w, hh, seed] = ART[name]
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(`${IMAGE_API}/prompt/${encodeURIComponent(p)}?width=${w}&height=${hh}&seed=${seed}&nologo=true`, { signal: AbortSignal.timeout(90000) })
        if (r.ok && r.headers.get('content-type')?.startsWith('image')) { fs.writeFileSync(file + '.tmp', Buffer.from(await r.arrayBuffer())); fs.renameSync(file + '.tmp', file); return file }
      } catch {}
      await new Promise(ok => setTimeout(ok, 3000))
    }
    throw new Error('art unavailable')
  })).finally(() => delete pending[name])
}
app.get('/api/art/:name', async (req, res) => {
  if (!ART[req.params.name]) return res.sendStatus(404)
  try { const f = await getArt(req.params.name); res.set('Cache-Control', 'public, max-age=604800').sendFile(f) } catch { res.sendStatus(502) }
})
setTimeout(() => Object.keys(ART).forEach(n => getArt(n).catch(() => {})), 500)

app.get('/api/history', (_, res) => res.json(load()))
app.delete('/api/history/:id', (req, res) => { save(load().filter(x => x.id !== req.params.id)); res.json({ ok: true }) })
app.delete('/api/history', (_, res) => { save([]); res.json({ ok: true }) })

app.post('/api/improve', h(async (req, res) => {
  const { prompt, type } = req.body
  if (!prompt?.trim()) return res.status(400).json({ error: 'Prompt is empty' })
  const sys = type === 'image'
    ? 'Rewrite the idea as one detailed image prompt: subject, setting, lighting, mood, art style, colors. Max 70 words. Output only the prompt.'
    : 'Rewrite the idea as a clear, specific writing request with audience, tone, length and format. Max 60 words. Output only the request.'
  res.json({ prompt: await ask(prompt, sys) })
}))

app.post('/api/text', h(async (req, res) => {
  const { prompt, style } = req.body
  if (!prompt?.trim()) return res.status(400).json({ error: 'Prompt is empty' })
  const result = await ask(style ? `${prompt}\n\nTone: ${style}` : prompt, 'You are a skilled creative writer. Output only the finished piece.')
  res.json(keep({ type: 'text', prompt, result }))
}))

app.post('/api/image', h(async (req, res) => {
  const { prompt, style, size = '1024x1024' } = req.body
  if (!prompt?.trim()) return res.status(400).json({ error: 'Prompt is empty' })
  const [w, hh] = size.split('x').map(Number)
  const full = style ? `${prompt}, ${style} style` : prompt
  const r = await fetch(`${IMAGE_API}/prompt/${encodeURIComponent(full)}?width=${w}&height=${hh}&seed=${Math.floor(Math.random() * 1e6)}&nologo=true`)
  if (!r.ok) throw new Error('Image service returned ' + r.status)
  const name = Date.now().toString(36) + '.jpg'
  fs.writeFileSync(path.join(IMG, name), Buffer.from(await r.arrayBuffer()))
  res.json(keep({ type: 'image', prompt, result: '/images/' + name }))
}))

if (fs.existsSync(DIST)) { app.use(express.static(DIST)); app.get('*', (_, res) => res.sendFile(path.join(DIST, 'index.html'))) }
app.listen(process.env.PORT || 5000, () => console.log('AI Creative Studio API on http://localhost:' + (process.env.PORT || 5000)))
