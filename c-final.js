// Use stable IDs from the question index. No answer data or full chapters needed for filtering.
(function(root){
  'use strict';
  // q_CY_99 loads before any active bank. Keep its objects separate as
  // the regular chapter loaders subsequently replace their QDATA entries.
  if(typeof window!=='undefined')root.CY_ORIGINALS=Object.freeze({...root.QDATA});
  const sections=[
    ['基本知识',4],['顺序结构',7],['选择结构',5],['循环结构',6],['一维数组与字符串',6],
    ['函数',6],['指针',7],['结构体',5],['文件',4]
  ];
  // Includes mixed questions, array aliases, and multidimensional examples outside chapter 6.
  const excluded=new Set((
    'Q202 Q203 Q204 Q205 Q206 Q207 Q208 Q209 Q227 Q245 Q274 Q328 Q329 Q330 Q331 Q332 Q333 Q336 Q367 Q406 '+
    'Q526 Q527 Q528 Q529 Q530 Q536 Q543 Q550 Q557 Q579 J095 J097 J099 J100 J138 J159 J264 J265 '+
    'Q396 Q397 Q398 Q399 Q400 Q401 Q402 Q403 Q404 Q405 Q408 Q566 Q567 Q568 J180 J186 J187 J192 J197 J199 J200 J283 J284'
  ).split(' '));
  const mixed={
    Q461:5,Q462:7,Q463:8,Q464:7,Q465:7,Q466:6,Q467:9,Q468:10,Q469:3,Q470:8,
    Q471:3,Q472:5,Q473:5,Q474:6,Q475:6,Q476:7,Q477:6,Q479:6,Q480:3,
    J231:8,J232:3,J233:8,J234:9,J235:8,J236:6,J237:6,J238:3,J239:7,J240:4,
    Q577:6,Q578:6,Q580:5,J289:8,J290:9
  };
  function chapter(q){
    if(!q||!/^CY-N[QJM]\d{3}$/.test(q.q))return 0;
    const id=q.q.slice(4),n=Number(q.kpid.split('KP')[1]);
    if(excluded.has(id))return 0;
    return n===12?mixed[id]||0:n>=1&&n<=10?n:0;
  }
  const section=q=>chapter(q)===1?1:Math.max(0,chapter(q)-1);
  const kind=q=>q.t==='multi'?1:q.tag==='判断'?2:0;
  // Record the new edition only when an unseen question is answered.
  const editionKey=id=>'cy20261229d_'+id;
  function priorAnswers(data){
    const old=new Set();
    function seen(id,time){
      if(!/^CY-N[QJM]\d{3}$/.test(id))return;
      const first=data.prefs?.[editionKey(id)];
      if(first?.value!==true||!time||time<first.t)old.add(id);
    }
    for(const [id,r] of Object.entries(data.rec||{}))seen(id,r?.t);
    for(const [id,t] of Object.entries(data.recdel||{}))seen(id,t);
    for(const e of Object.values(data.events||{}))if(e.kind==='answer')seen(e.qid,e.t);
    for(const e of [...(data.exams||[]),...Object.values(data.drafts||{})]){
      for(const [id,a] of Object.entries(e.ans||{}))if(a)seen(id,e.answerTimes?.[id]||e.endedAt||e.updatedAt||e.ts);
    }
    return old;
  }
  function supplement(q){
    const m=/^CY-N([QJM])(\d{3})$/.exec(q.q);
    return !!m && Number(m[2])>{Q:620,J:310,M:120}[m[1]] && Number(m[2])<={Q:660,J:330,M:140}[m[1]];
  }
  // Do not reuse ambiguous legacy wording in fresh mock papers.
  const risks=new Set('M060 Q494 M049 Q033 Q575 J292 Q163 Q297 M046 Q511 J252 J257 Q431 M040 Q509'.split(' ').map(id=>'CY-N'+id));
  const eligible=(q,old)=>chapter(q)>0&&!(old.has(q.q)&&risks.has(q.q));
  const families=new Map();
  for(const list of [
    'Q064 J026','Q501 Q586','Q145 J083 M038','Q164 M050','Q266 M070','Q525 Q597',
    'Q623 J313','Q624 M124','Q625 M123','Q626 J315','Q627 J314','Q628 J316',
    'Q630 M126','Q631 M125','Q632 J317','Q633 Q636 M127 J318','Q634 M128',
    'Q635 J319','Q637 Q641 M129','Q638 M130 J321','Q639 J320','Q640 M060',
    'Q642 M131 J322','Q644 J323','Q646 M132','Q648 M133','Q649 Q653 J325',
    'Q650 M134','Q651 M135 J326','Q652 M136','Q654 Q656 M137 J327',
    'Q655 M138 J328','Q658 M139 J329','Q659 M140 J330','Q621 M121 J311','Q622 J312 M122'
  ])for(const id of list.split(' '))families.set('CY-N'+id,list);
  const topic=q=>families.get(q.q)||q.sourceKnowledge;

  function shuffle(a){
    a=a.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  function draw(rows){
    const bins=Array.from({length:11},()=>[[],[],[]]);
    for(const q of rows)if(chapter(q))bins[chapter(q)][kind(q)].push(q);
    const groups=[[],[],[]];
    // Let all nine sections rotate through the seven multi slots and the seven extra judgments.
    const multi=new Set(shuffle(sections).slice(0,7)),extra=new Set(shuffle(sections).slice(0,7));
    sections.forEach((part,i)=>{
      const m=+multi.has(part),j=1+extra.has(part),n=part[1];
      const types=shuffle([...Array(n-m-j).fill(0),...Array(m).fill(1),...Array(j).fill(2)]);
      const plan=new Map();
      types.forEach((type,k)=>{
        const ch=i===0?(k<2?1:2):i+2;
        const bin=bins[ch][type];
        plan.set(bin,(plan.get(bin)||0)+1);
      });
      const topics=new Set();
      for(const [bin,count] of plan){
        if(bin.length<count)throw Error(part[0]+'可用题不足，请检查题库版本');
        const picks=shuffle(bin);
        for(let k=0;k<count;k++){
          const at=picks.findIndex(q=>!topics.has(topic(q)));
          const q=picks.splice(Math.max(0,at),1)[0];
          topics.add(topic(q));
          groups[kind(q)].push(q);
        }
      }
    });
    const paper=groups.flatMap(shuffle);
    if(groups.some((g,i)=>g.length!==[27,7,16][i])||new Set(paper.map(q=>q.q)).size!==50)
      throw Error('期末模拟题量校验失败');
    return paper;
  }
  // Related practice is separate from the original question and answer record.
  const variants=new Map();
  for(const line of `M001 Q001 Q002 J007
M002 Q005 Q006 Q007 J002 J010
M003 Q008 J003
M004 Q012 Q013 Q014 Q015 J009 J242
M005 Q016 Q017 J005 J006
M006 Q003
M007 J015 J016 J018 J019
M008 J017 J244
M009 J245
M010 J020
M011 Q036 Q037 J033
M012 Q038 Q040 Q042 Q044 Q492 J041 J046
M013 Q043 Q092 Q494
M014 Q048 Q049 Q493 J027 J238
M015 Q052 Q053 J049 J050
M016 Q054 Q055 Q057 J038
M017 Q059 Q060 J028 J248
M018 Q061 Q104 J048
M019 Q069 Q070 Q071 Q098 Q099 J035 J045
M020 Q076 Q077 Q078 J023
M021 Q079 Q082 Q083 Q090 Q101 Q498 J047
M022 Q080 Q081 Q085 Q102 Q502 J037 J040
M023 Q058 Q063 Q094 Q469 Q497 J042 J043 J232
M024 Q041 Q091 Q500 J031
M025 Q084 J039
M026 Q073
M027 J053 J063 J252
M028 Q461 J059 J067 J069 J240 J253
M029 J052 J054 J060
M030 Q117 J051
M031 Q126 Q138 J055 J062 J064
M032 J058 J068 J255
M033 J065 J070 J254
M034 J057 J061
M035 J066
M036 Q095
M037 J056
M038 Q144 J083 J084
M039 J075 J081 J257
M040 Q149 J079 J090
M042 Q154 Q155 J073 J260
M043 Q153 J072 J082 J085 J089
M044 J074
M045 J078 J086 J088 J261
M046 Q167 J011 J012 J076
M047 Q172
M048 Q034
M049 Q033 J014
M050 J087
M051 Q185 Q191 J104
M052 Q187 Q188 J107 J108 J262
M053 Q186 Q189
M054 Q197 Q243 J114
M055 Q199 Q200 Q524 J102
M056 Q201 J263
M057 Q194
M058 Q211 Q212 Q246 J105 J109 J112
M059 Q210 Q213 Q215 Q232 J094
M060 Q216 Q217 Q236 Q237 Q480 J093 J098 J237 J268
M061 Q222 Q221 Q240 J092 J110
M062 Q223 Q224 Q225 Q242 J103 J115 J236
M063 Q229 Q466 Q479
M064 Q231 Q247 J106
M065 Q249
M066 Q250 Q251
M067 Q253 Q254
M068 Q255
M069 Q261 Q262 Q294
M070 Q263 Q266 Q268
M071 Q265 Q464
M072 Q271 Q272
M073 Q270 Q273 Q275
M074 Q276 Q277 Q278 Q279
M075 Q269 Q281 Q282 Q283 Q465 J239
M076 Q284 Q285 Q286
M077 Q287
M078 Q291 Q292
M079 Q303 Q317
M080 Q306 Q307 Q308 Q309 Q327
M081 Q319 Q320
M082 Q326
M083 Q310 Q311 Q312 Q313 Q314
M084 Q322 Q323 Q325
M085 Q462 J231
M086 Q337 Q338 Q339 Q340 Q341
M087 Q552 J289
M088 Q342 Q344 Q345 Q346
M089 Q343 Q347 Q348 Q470
M090 Q321 Q362
M091 Q352 Q353 Q354 Q355 Q358 Q359 Q360 J235
M092 Q356 Q357
M093 Q349 Q350
M094 Q334 Q335 J172 J277
M095 Q368 Q369 Q370 J178 J183
M096 Q373 Q560 J177
M097 Q374 Q375 J190
M098 Q382 Q407 Q467 J193 J234
M099 Q377 Q378 Q409 J179
M100 Q561 J290
M101 Q379 Q393 J280
M102 Q371 Q372 J182
M103 Q395 Q562
M104 Q380 Q381 J188 J196 J281
M105 Q384 Q385 J184 J185
M106 Q386 Q387 Q388 Q389 Q390 Q565 J181 J189 J198
M107 Q416 Q428 J216 J217 J285
M108 Q410 Q411 J206 J215
M109 Q412 Q413 J214 J219
M110 Q414 Q415 Q435 J204 J220
M111 Q417 Q440 Q441 J205
M112 Q418 Q419 Q420 Q439 Q443 J208 J210
M113 Q422 Q572 J211
M114 Q421 Q444 J201 J287
M115 Q424 Q573
M116 Q425 Q426 Q427 Q574 J207
M117 Q430 Q431 Q432 Q433 Q434 Q468 J203
M118 Q429 Q437 Q438 Q442 Q576 J202 J209 J212 J218 J288
M119 Q436 Q575 J213 J286
M120 Q499
Q597 Q525
Q596 Q198
Q599 Q535
Q602 J116 J134
Q603 J119 J121 J127 Q544
Q604 Q539 J269
Q605 J122 J270
M089 Q289 J123
M067 J126 J128 J137
M066 J129 J130
M077 J120 J273 Q546
M076 J131 J136 Q545
M069 J132 J135
M078 J133 Q301
Q606 Q548
Q609 J145
Q610 J163
Q616 Q571`.split('\n')){
    const [target,...sources]=line.split(' ');
    for(const src of sources)variants.set('CY-N'+src,'CY-N'+target);
  }
  root.CFinal={sections,chapter,section,kind,draw,variants,priorAnswers,editionKey,eligible,supplement};
})(typeof window==='undefined'?module.exports:window);
