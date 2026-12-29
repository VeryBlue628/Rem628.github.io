/* Question-scoped AI conversations. History lives in the current tab. */
window.createAIStudy = function ({modal, escape, typeset, session, endpoint, publishable, login}) {
  const errors = {
    LOGIN:'请先登录账号。',
    ACCOUNT_BLOCKED:'当前账号无法使用 AI 解答。',
    AI_DISABLED:'AI 解答暂未开通。',
    VISION_UNAVAILABLE:'当前模型不支持题图，请联系管理员。',
    QUESTION_NOT_FOUND:'暂未找到这道题，请更新题库后重试。',
    BANK_UNAVAILABLE:'题库暂时无法读取，请稍后重试。',
    QUESTION_IMAGE_UNAVAILABLE:'暂时无法读取这道题的图片，请稍后重试。',
    TOO_LONG:'这轮对话太长，请缩短追问。',
    USER_LIMIT:'今日个人额度已用完，明天可以继续。',
    QUESTION_LIMIT:'这道题今天的解答与追问额度已用完。',
    SITE_LIMIT:'今日全站额度已用完，明天可以继续。',
    MODEL_BUSY:'DeepSeek 当前繁忙，请稍后重试。',
    MODEL_UNAVAILABLE:'DeepSeek 暂时不可用，请稍后重试。',
    TIMEOUT:'解答超时，请稍后重试。',
  };
  const threads = new Map();
  let owner = '', current = null;
  const dialog = () => document.querySelector('#dialog');
  const isCurrent = thread => current === thread && dialog().open &&
    dialog().classList.contains('ai-dialog');

  function inline(line) {
    return escape(line).replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  }

  function renderAnswer(answer) {
    return answer.split('\x60\x60\x60').map((piece,i) => {
      if (i % 2) return '<pre><code>'+escape(piece.replace(/^[\w+-]*\n/,'').trimEnd())+'</code></pre>';
      return piece.split(/\n{2,}/).filter(p=>p.trim()).map(p=>{
        const heading = /^(#{1,6})\s+([^\n]+)$/.exec(p.trim());
        return heading ? '<h3>'+inline(heading[2])+'</h3>' : '<p>'+p.split('\n').map(inline).join('<br>')+'</p>';
      }).join('');
    }).join('');
  }

  function draw(thread) {
    if (!isCurrent(thread)) return;
    const log = dialog().querySelector('#ai-log');
    const status = dialog().querySelector('#ai-status');
    const form = dialog().querySelector('#ai-form');
    const shown = log.children.length;
    if (shown < thread.history.length) {
      log.insertAdjacentHTML('beforeend',thread.history.slice(shown).map(message => {
        const assistant = message.role === 'assistant';
        const content = assistant ? renderAnswer(message.content) : '<p>'+escape(message.content)+'</p>';
        return '<section class="ai-message'+(assistant?'':' ai-user')+'"><strong>'+
          (assistant?'AI 助教':'你的追问')+'</strong>'+content+'</section>';
      }).join(''));
      for (const message of Array.from(log.children).slice(shown)) if (!message.classList.contains('ai-user')) typeset(message);
      if (shown) log.scrollTop = log.scrollHeight;
    }
    let quota = '';
    if (Number.isInteger(thread.remaining)) quota = '今日剩余 '+thread.remaining+' 次，本题剩余 '+thread.remainingQuestion+' 次。';
    status.textContent = thread.busy ? '正在生成解答…' : [thread.error, thread.notice, quota].filter(Boolean).join(' ');
    form.hidden = !thread.history.length;
    form.querySelector('button').disabled = thread.busy || thread.remaining === 0 || thread.remainingQuestion === 0;
    const retry = dialog().querySelector('#ai-initial');
    retry.hidden = thread.busy || !!thread.history.length || thread.errorCode === 'LOGIN' || thread.errorCode === 'AI_DISABLED';
    dialog().querySelector('#ai-login').hidden = thread.errorCode !== 'LOGIN';
  }

  function fail(thread, code, message) {
    thread.errorCode = code;
    thread.error = message || errors[code] || '暂时无法获取解答，请稍后重试。';
  }

  async function send(thread, followup='') {
    if (thread.busy) return;
    thread.busy = true;
    thread.error = thread.notice = '';
    thread.errorCode = '';
    draw(thread);
    try {
      if (navigator.onLine === false) {
        fail(thread, 'OFFLINE', '当前离线，联网后可以使用 AI 解答。');
        return;
      }
      const auth = await session();
      if (!auth?.access_token || auth.user?.id !== thread.owner) {
        fail(thread,'LOGIN');
        return;
      }
      const context = followup ? thread.history.slice(-7)
        .map(m=>({role:m.role,content:m.content.slice(0,m.role==='assistant'?5500:800)})) : [];
      const response = await fetch(endpoint,{
        method:'POST',cache:'no-store',signal:AbortSignal.timeout(95000),
        headers:{Authorization:'Bearer '+auth.access_token,apikey:publishable,'Content-Type':'application/json'},
        body:JSON.stringify({id:thread.id,chapter:thread.chapter,history:context,followup}),
      });
      const body = await response.json().catch(()=>({}));
      if (Number.isInteger(body.remaining)) thread.remaining = body.remaining;
      if (Number.isInteger(body.remainingQuestion)) thread.remainingQuestion = body.remainingQuestion;
      if (!response.ok) {
        const code = response.status === 401 ? 'LOGIN' : response.status === 404 && !errors[body.code] ? 'AI_DISABLED' : body.code;
        fail(thread,code);
        return;
      }
      if (typeof body.answer !== 'string' || !body.answer.trim()) { fail(thread,'EMPTY_ANSWER'); return; }
      if (followup) thread.history.push({role:'user',content:followup});
      thread.history.push({role:'assistant',content:body.answer.trim()});
      if (body.truncated) thread.notice = '解答达到长度上限，可以针对未展开的步骤追问。';
      if (isCurrent(thread)) dialog().querySelector('#ai-followup').value = '';
    } catch (error) {
      fail(thread,error?.name==='TimeoutError'?'TIMEOUT':'NETWORK');
    } finally {
      thread.busy = false;
      draw(thread);
    }
  }

  async function open(q, account) {
    if (owner !== account) {
      threads.clear();
      owner = account;
    }
    const chapter = window.CY_ORIGINALS?.[q.q]?.et === q.et && q.et ? 'CY_99' : q._key;
    let thread = threads.get(q.q);
    if (!thread || thread.chapter !== chapter) {
      thread = {id:q.q, chapter, owner:account, history:[], error:'', errorCode:'',busy:false};
      if (threads.size >= 24) threads.delete(threads.keys().next().value);
      threads.set(q.q,thread);
    }
    current = thread;
    modal('AI 解答','<div class="ai-chat"><div id="ai-log" class="ai-log" role="log" aria-label="解答与追问"></div>'+
      '<p id="ai-status" role="status"></p><button type="button" class="btn primary" id="ai-initial">重新获取解答</button>'+
      '<button type="button" class="btn primary" id="ai-login" hidden>前往登录</button>'+
      '<form id="ai-form" hidden><label for="ai-followup">继续追问</label><div class="ai-compose">'+
      '<textarea id="ai-followup" rows="2" maxlength="800" required placeholder="例如，第二步为什么成立？"></textarea>'+
      '<button class="btn primary" type="submit">发送</button></div></form></div>');
    dialog().classList.add('ai-dialog');
    dialog().querySelector('#ai-login').onclick = login;
    dialog().querySelector('#ai-initial').onclick = () => void send(thread);
    dialog().querySelector('#ai-form').onsubmit = e => {
      e.preventDefault();
      const followup = dialog().querySelector('#ai-followup').value.trim();
      if (followup) void send(thread,followup);
    };
    draw(thread);
    if (!thread.history.length && !thread.busy) await send(thread);
  }

  return {open};
};
