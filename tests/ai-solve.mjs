import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHandler } from '../supabase/functions/ai-solve/handler.mjs';

const origin = 'https://veryblue628.github.io';
const bank = origin + '/Rem628.github.io/';
const supabase = 'https://auth.example.test';
const endpoint = 'https://model.example.test/chat/completions';
const pictured = {chapter:'GS_3',id:'6fd3ff38b6664a9cb82eaafb0d80e754'};
const textOnly = {chapter:'CY_3',id:'CY-NQ092'};
const config = {supabase, endpoint, publishable:'test', service:'test', apiKey:'test', model:'test', vision:true};
let imageMode = 'ok';
let providerStatus = 200;
const imageRequests = [];
const prompts = [];
let reserved = 0;

const fetcher = async (url, options) => {
  if (url === supabase+'/auth/v1/user') return Response.json({id:'test-user'});
  if (url === supabase+'/rest/v1/rpc/mb_cloud_allowed') return Response.json(true);
  if (url === supabase+'/rest/v1/rpc/mb_ai_reserve') {
    reserved += 1;
    return Response.json({code:'OK', remaining:19, remainingQuestion:5});
  }
  if (url === endpoint) {
    prompts.push(JSON.parse(options.body).messages);
    return providerStatus === 200
      ? Response.json({choices:[{message:{content:'解答'}}]})
      : Response.json({error:{message:'provider failure'}},{status:providerStatus});
  }
  assert.ok(url.startsWith(bank), url);
  assert.equal(options.redirect,'error');
  const file = url.slice(bank.length);
  if (!file.startsWith('img/')) return new Response(await readFile(new URL('../'+file,import.meta.url)));
  imageRequests.push(file);
  if (imageMode === 'missing') return new Response(null,{status:404});
  if (imageMode === 'html') return new Response('<p>Unavailable</p>',{headers:{'Content-Type':'text/html'}});
  const bytes = imageMode === 'oversized' ? new Uint8Array(512*1024+1) : await readFile(new URL('../'+file,import.meta.url));
  return new Response(bytes,{headers:{'Content-Type':'image/png'}});
};
const handler = createHandler({config, fetcher});
const request = question => handler(new Request(supabase+'/functions/v1/ai-solve',{
  method:'POST',headers:{Origin:origin,Authorization:'Bearer session'},body:JSON.stringify(question),
}));

let response = await request(pictured);
assert.equal(response.status,200);
assert.equal((await response.json()).answer,'解答');
const images = prompts.at(-1)[1].content.filter(part => part.type === 'image_url');
assert.equal(images.length,6);
assert.equal(imageRequests.length,images.length);
for (const image of images) assert.match(image.image_url.url,/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/);
const optionA = imageRequests.find(file => file.endsWith('_1.png'));
const optionABytes = await readFile(new URL('../'+optionA,import.meta.url));
assert.equal(images[1].image_url.url,'data:image/png;base64,'+optionABytes.toString('base64'));

response = await request({...pictured,history:[{role:'assistant',content:'解答'}],followup:'为什么？'});
assert.equal(response.status,200);
assert.deepEqual(prompts.at(-1).slice(-2).map(message => message.role),['assistant','user']);
assert.equal(prompts.at(-1)[1].content.filter(part => part.type === 'image_url').length,6);

for (const mode of ['missing','html','oversized']) {
  imageMode = mode;
  response = await request(pictured);
  assert.equal(response.status,503);
  assert.equal((await response.json()).code,'QUESTION_IMAGE_UNAVAILABLE');
}
assert.equal(prompts.length,2);
assert.equal(reserved,2);

const imageCount = imageRequests.length;
response = await request(textOnly);
assert.equal(response.status,200);
assert.equal(typeof prompts.at(-1)[1].content,'string');
assert.equal(imageRequests.length,imageCount);

for (const [chapter,id,part] of [
  ['CY_99','CY-NM060','交给 puts'],
  ['CY_5','CY-NM060','abcd'],
  ['CY_3','CY-NQ660','fread'],
  ['CY_4','CY-NJ330','推进']
]) {
  const r=await request({chapter,id});
  assert.equal(r.status,200);
  assert(prompts.at(-1)[1].content.includes(part));
}
providerStatus = 503;
response = await request(textOnly);
assert.equal(response.status,502);
assert.equal((await response.json()).code,'MODEL_UNAVAILABLE');
console.log('AI image, follow-up, text and error regression checks passed');
