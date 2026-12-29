import {readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {imageKey} from '../docs/core/art-match.js'

// Read only recognized local image filenames. Do not expose unrelated files from the folder.
export async function localImages(root='img') {
  const paths=[]
  for(const sub of ['','lg','sm']) {
    const entries=await readdir(join(root,sub),{withFileTypes:true}).catch(e=>{
      if(e.code==='ENOENT')return []
      throw e
    })
    for(const entry of entries){
      const path=sub?sub+'/'+entry.name:entry.name
      if(entry.isFile()&&imageKey(path))paths.push(path)
    }
  }
  return paths.sort()
}
