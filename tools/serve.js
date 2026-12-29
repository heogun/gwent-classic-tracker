import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {localImages} from './art-files.js'

const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json',
  '.mp3':'audio/mpeg','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg',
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
    const headers={'Content-Type':mime[extname(path).toLowerCase()]||'text/plain',
      'Cache-Control':path==='/img/catalog.json'?'no-store':'no-cache'}
    // Safari can request short byte ranges to probe an audio file.
    if(path.endsWith('.mp3')){
      headers['Accept-Ranges']='bytes'
      const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
      if(range){
        const from=Number(range[1]),to=Math.min(Number(range[2]||data.length-1),data.length-1)
        if(from>to)return res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end()
        headers['Content-Range']=`bytes ${from}-${to}/${data.length}`
        headers['Content-Length']=to-from+1
        return res.writeHead(206,headers).end(data.subarray(from,to+1))
      }
      headers['Content-Length']=data.length
    }
    res.writeHead(200,headers).end(data)
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
