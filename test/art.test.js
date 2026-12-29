import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {localImages} from '../tools/art-files.js'
import aliases from '../docs/data/art-names.js'
import cards from '../docs/data/cards.js'
import names from '../docs/lang/cards.ko.js'
import {imageFor,imageKey,coverage} from '../docs/core/art-match.js'

const indexOf=files=>new Map(files.map(path=>[imageKey(path),path]))
const originals=Object.keys(aliases)

test('Pages ships both resolutions for every Korean card without local imports',async()=>{
  const catalog=JSON.parse(await readFile(new URL('../docs/img/catalog.json',import.meta.url),'utf8'))
  const expected=['lg','sm'].flatMap(size=>originals.map(stem=>`${size}/${stem}.jpg`)).sort()
  assert.deepEqual(catalog,expected)
  const index=indexOf(catalog)
  for(const path of catalog) {
    const jpg=await readFile(new URL('../docs/img/'+path,import.meta.url))
    assert.equal(jpg.readUInt16BE(0),0xffd8,path)
    assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9,path)
  }
  for(const {id} of cards) {
    assert.match(imageFor(index,id),/^sm\//,id)
    assert.match(imageFor(index,id,true),/^lg\//,id)
  }
})

test('original filenames cover all Korean board game printings at either resolution',()=>{
  assert.equal(originals.length,219)
  for(const size of ['lg','sm']){
    const images=indexOf(originals.map(stem=>`img/${size}/${stem}.jpg`))
    assert.deepEqual(coverage(images),{count:436,groupsCovered:285})
    for(const card of cards) {
      const stem=imageKey(imageFor(images,card.id)).split('/')[1]
      assert.ok(aliases[stem].includes(card.group),card.id)
    }
  }
})

test('asundr set leaves only three Skellige leaders on built-in art',()=>{
  const extras=['skellige_arnjolf','skellige_eist_tuirseach','skellige_harald_an_craite']
  const images=indexOf(originals.filter(stem=>!extras.includes(stem)).map(stem=>stem+'.jpg'))
  assert.equal(coverage(images).count,433)
  assert.deepEqual(cards.filter(c=>!imageFor(images,c.id)).map(c=>c.id),['SKE001','SKE003','SKE004'])
})

test('shared neutrals and numbered artwork follow the Korean cards',()=>{
  const images=indexOf(originals.map(stem=>stem+'.jpg'))
  assert.equal(coverage(indexOf(['neutral_ciri.jpg'])).count,5)
  assert.equal(coverage(indexOf(['weather_frost.jpg'])).count,15)
  assert.equal(names.NOR006.name,'아발라크')
  assert.equal(imageFor(images,'NOR006'),'neutral_mysterious_elf.jpg')
  assert.equal(imageFor(images,'NIL006'),'neutral_mysterious_elf.jpg')
  assert.equal(imageFor(images,'MON016'),'monsters_arachas_1.jpg')
  assert.equal(imageFor(images,'SCO046'),'scoiatael_mahakam_4.jpg')
  assert.equal(imageFor(images,'MON025'),'monsters_witch_velen_1.jpg')
  assert.equal(imageFor(indexOf(['monsters_witch_velen.jpg']),'MON025'),undefined)
  assert.equal(imageFor(indexOf(['monsters_arachas.jpg']),'MON017'),'monsters_arachas.jpg')
  assert.equal(imageFor(images,'NOR022'),'realms_catapult_1.jpg')
})

test('paths, sizes, extensions, and older custom IDs remain supported',()=>{
  const images=indexOf(['img/lg/neutral_ciri.jpg','SM/NEUTRAL_CIRI.JPEG','NOR007.webp',
    'lg/monsters_arachas.jpg','sm/monsters_arachas_2.png','MON038-3_3.avif'])
  assert.equal(imageFor(images,'MON007',true),'img/lg/neutral_ciri.jpg')
  assert.equal(imageFor(images,'MON007'),'SM/NEUTRAL_CIRI.JPEG')
  assert.equal(imageFor(images,'NOR007'),'NOR007.webp')
  assert.equal(imageFor(images,'MON017',true),'sm/monsters_arachas_2.png')
  assert.equal(imageFor(images,'MON038-3/3'),'MON038-3_3.avif')
  assert.equal(imageKey('local\\img\\lg\\MON038-3-3.PNG'),'lg/mon038-3_3')
  for(const path of ['faction_realms.jpg','board.jpg','other.png','neutral_ciri.svg','NOR999.jpg','neutral_ciri.jpg.exe'])
    assert.equal(imageKey(path),null)
})

test('folder scan detects new files and ignores unrelated folders and names',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'gwent-art-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  await mkdir(join(dir,'lg'))
  await mkdir(join(dir,'icons'))
  assert.deepEqual(await localImages(dir),[])
  for(const path of ['board.jpg','lg/neutral_ciri.jpg','lg/faction_realms.jpg','icons/NOR009.jpg','NOR021.png'])
    await writeFile(join(dir,path),'')
  assert.deepEqual(await localImages(dir),['NOR021.png','lg/neutral_ciri.jpg'])
})
