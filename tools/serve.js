import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp'}
const port = Number(process.argv[2] || 4173)
http.createServer(async (req,res) => {
  try {
    let path = new URL(req.url,'http://localhost').pathname.replace(/^\/gwent-classic-tracker\//,'/')
    if (path === '/') path = '/index.html'
    if (!/^\/[a-zA-Z0-9/._-]+$/.test(path) || path.includes('..')) throw Error()
    const data = await readFile('docs'+path)
    res.writeHead(200, {'Content-Type':mime[extname(path)] || 'text/plain'})
    res.end(data)
  } catch { res.writeHead(404).end() }
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))
