const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClient}=require('@supabase/supabase-js');
const {createSecureStorage}=require('../src/cloudCore.cjs');
test('real Supabase SDK uses secure per-key PKCE storage and recovery callback without sending actual email',async()=>{
 const raw=new Map(),storage=createSecureStorage({getItemAsync:async k=>raw.get(k)||null,setItemAsync:async(k,v)=>raw.set(k,v),deleteItemAsync:async k=>raw.delete(k)}),requests=[],events=[];
 const id='00000000-0000-4000-8000-000000000001',user={id,email:'a@example.com',aud:'authenticated',role:'authenticated'},payload=Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),token='eyJhbGciOiJIUzI1NiJ9.'+payload+'.test';
 const client=createClient('https://test-project.supabase.co','sb_publishable_test',{auth:{storage,storageKey:'test-session',autoRefreshToken:false,persistSession:true,detectSessionInUrl:false,flowType:'pkce'},global:{fetch:async(url,options)=>{requests.push({url:String(url),body:options.body?JSON.parse(options.body):null});return new Response(JSON.stringify(String(url).includes('/token')?{access_token:token,refresh_token:'refresh-test',token_type:'bearer',expires_in:3600,user}:String(url).includes('/signup')?user:{}),{status:200,headers:{'Content-Type':'application/json'}});}}});
 const callback='com.semidan.animelist://auth/callback';client.auth.onAuthStateChange(event=>events.push(event));
 try{let result=await client.auth.signUp({email:'a@example.com',password:'only-a-test-password',options:{emailRedirectTo:callback}});assert.equal(result.error,null);assert.equal(result.data.session,null);assert.equal(requests[0].body.code_challenge_method,'s256');assert.ok(requests[0].body.code_challenge.length>20);
 result=await client.auth.resetPasswordForEmail('a@example.com',{redirectTo:callback});assert.equal(result.error,null);assert.ok(await storage.getItem('test-session-code-verifier'));
 result=await client.auth.exchangeCodeForSession('only-a-test-code');assert.equal(result.error,null);assert.equal(result.data.session.user.id,id);assert.ok(events.includes('PASSWORD_RECOVERY'));assert.equal(await storage.getItem('test-session-code-verifier'),null);assert.ok(await storage.getItem('test-session'));assert.equal((await client.auth.getSession()).data.session.user.id,id);
 }finally{client.auth.stopAutoRefresh();}
});
