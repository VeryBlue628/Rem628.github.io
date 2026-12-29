const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),crypto=require('crypto'),path=require('path')
const root=process.env.MATHBANK_TEST_ROOT||path.resolve(__dirname,'..')
function load(name){
 const c={window:{}}
 vm.runInNewContext(fs.readFileSync(path.join(root,name+'.js'),'utf8'),c)
 return c.window
}
const all=load('questions').QDATA,meta=load('meta').META.CY,index=load('question-index').QUESTION_INDEX,map=load('qmap').QMAP
const {CFinal}=load('c-final')
const rows=['CY_3','CY_4','CY_5'].flatMap(key=>{
 const questions=Object.values(load('q_'+key).QDATA)
 const ch=meta.chapters[+key.at(-1)]
 assert.equal(ch.total,questions.length)
 assert.equal(index[key].length,ch.total)
 for(const kp of ch.kps)assert.equal(kp.n,questions.filter(q=>q.kpid===kp.id).length)
 for(const [i,q] of questions.entries()){
  assert.equal(q.i,i)
  assert.equal(map[q.q],key)
  assert.equal(JSON.stringify(q),JSON.stringify(all[q.q]))
  assert.equal(JSON.stringify(index[key][i]),JSON.stringify([q.q,q.kpid,q.a,q.t,q.tag]))
  if(key==='CY_5'){
   assert.equal(q.t,'multi')
   assert.equal(q.sourceId,'M'+String(i+1).padStart(3,'0'))
   assert.equal(q.q,'CY-N'+q.sourceId)
   assert.match(q.a,/^[A-D]{2,4}$/)
   assert.equal(q.a,[...new Set(q.a)].sort().join(''))
   assert.equal(new Set(Object.values(q.o)).size,4)
   assert(q.eh.includes(q.sourceKnowledge)&&q.sh&&q.et&&q.s&&q.difficulty)
  }
 }
 return questions
})
const original=Object.fromEntries(Object.entries(all).filter(([id])=>!/^CY-NM/.test(id)&&!(id.startsWith('CY-NQ')&&+id.slice(5)>580)&&!(id.startsWith('CY-NJ')&&+id.slice(5)>290)))
assert.equal(Object.keys(original).length,8787)
assert.equal(crypto.createHash('sha256').update(JSON.stringify(original)).digest('hex'),'28e4ed01bade4414506abd140d5d83166dde44976dc8813ffe806ebfd89856b8')
const pool=rows.filter(CFinal.chapter)
assert.equal(pool.length,963)
for(const q of pool)assert(!/二维|多维|矩阵|对角线|\]\s*\[/.test([q.s,q.et,...Object.values(q.o)].join('|')),q.q)
const seen=new Set()
for(let n=0;n<1000;n++){
 const p=CFinal.draw(rows)
 assert.equal(p.length,50)
 assert.equal(new Set(p.map(q=>q.q)).size,50)
 assert.deepEqual(Array.from(p,CFinal.kind),[...Array(27).fill(0),...Array(7).fill(1),...Array(16).fill(2)])
 assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(ch=>p.filter(q=>CFinal.chapter(q)===ch).length),[2,2,7,5,6,6,6,7,5,4])
 for(const q of p)seen.add(q.q)
}
assert.equal(seen.size,pool.length)
console.log('C final: 8787 original questions unchanged, 180 additions, 1000 papers, '+pool.length+' eligible IDs drawn')


assert.equal(CFinal.variants.size,457)
for(const [id,target] of CFinal.variants){
 assert(CFinal.chapter(original[id]),id)
 assert(!original[target]&&CFinal.chapter(all[target]),target)
}
const m=JSON.parse(fs.readFileSync(path.join(root,'offline-manifest.json'),'utf8'))
assert(m.shared.files.includes('c-final.js')&&m.subjects.CY.files.includes('q_CY_5.js'))
