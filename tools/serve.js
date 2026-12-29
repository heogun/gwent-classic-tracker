import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {localImages} from './art-files.js'

const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg',
  '.png':'image/png','.avif':'image/avif'}
const port=Number(process.argv[2] || 4173)
let images=new Map()

async function scan() {
  const files=new Map()
  for(const root of ['docs/img','img']) {
    for(const path of await localImages(root))files.set('/img/'+path,root+'/'+path)
  }
  images=files
  return JSON.stringify([...files.keys()].map(path=>path.slice(5)))
}

http.createServer(async (req,res) => {
  try {
    let path=new URL(req.url,'http://localhost').pathname.replace(/^\/gwent-classic-tracker\//,'/')
    if(path==='/')path='/index.html'
    if(!/^\/[a-zA-Z0-9/._-]+$/.test(path) || path.includes('..'))throw Error()
    let data
    if(path==='/img/catalog.json')data=await scan()
    else if(path.startsWith('/img/')) {
      if(!images.has(path))throw Error()
      data=await readFile(images.get(path))
    } else data=await readFile('docs'+path)
    res.writeHead(200,{'Content-Type':mime[extname(path).toLowerCase()]||'text/plain',
      'Cache-Control':path==='/img/catalog.json'?'no-store':'no-cache'})
    res.end(data)
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
