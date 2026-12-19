
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const {randomUUID,randomBytes,randomInt,pbkdf2Sync,scryptSync,timingSafeEqual}=require('node:crypto');
const {cats,seeds,demoPosts}=require('./data.js');
const {isIP}=require('node:net');
const production=process.env.NODE_ENV==='production';
const demoOnly=process.env.BOOM_DEMO_ONLY==='1';
const bindHost=process.env.BOOM_HOST||'127.0.0.1';
const port=Number(process.env.PORT||process.env.BOOM_PORT||8787);
const productionSettings=['RESEND_API_KEY','BOOM_MAIL_FROM','BOOM_TURNSTILE_SITE_KEY','BOOM_TURNSTILE_SECRET','BOOM_PUBLIC_HOST','BOOM_DATA'];
if(production&&!demoOnly){
 const missing=productionSettings.filter(key=>!process.env[key]?.trim());
 if(missing.length)throw Error('Thiếu biến môi trường: '+missing.join(', '));
 if(!path.isAbsolute(process.env.BOOM_DATA))throw Error('BOOM_DATA phải là đường dẫn tuyệt đối.');
}
const secureCookie=production?'; Secure':'';
const dbPath=process.env.BOOM_DATA || path.join(__dirname,'boom-data.json');
const db=fs.existsSync(dbPath)?JSON.parse(fs.readFileSync(dbPath,'utf8')):{users:{},posts:seeds.map(([title,cat,author,tag,body],i)=>({id:String(i+1),title,cat,author,tag,body,replies:[],time:Date.now()-i*3600000})),reports:[]};
const sessions=new Map();
const signups=new Map(), challenges=new Map(), authLimits=new Map();
const authWindow=15*60000;
const localMail=!demoOnly&&!production&&!process.env.RESEND_API_KEY&&!process.env.BOOM_MAIL_FROM;
const turnstile=process.env.BOOM_TURNSTILE_SITE_KEY&&process.env.BOOM_TURNSTILE_SECRET;
const gmailKey=email=>email.split('@')[0].split('+')[0].replaceAll('.','')+'@gmail.com';
const findEmail=email=>Object.keys(db.users).find(key=>db.users[key].emailKey===gmailKey(email));
setInterval(()=>{
 const now=Date.now();
 for(const records of [signups,challenges,authLimits])for(const [key,record] of records)if(record.expires<=now)records.delete(key);
},60000).unref();
function limitAuth(key,max){
 const now=Date.now(),entry=authLimits.get(key);
 const count=entry&&entry.expires>now?entry.count+1:1;
 authLimits.set(key,{count,expires:count===1?now+authWindow:entry.expires});
 if(count>max)fail('Bạn đã thử quá nhiều lần. Hãy thử lại sau.',429);
}
function validBirthDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<'1900-01-01')return false;
 const date=new Date(value);
 return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value&&+date<=Date.now();
}
async function sendSignupCode(email,code){
 if(localMail){console.log('[Đăng ký thử trên máy] Mã xác minh: '+code);return}
 const key=process.env.RESEND_API_KEY,from=process.env.BOOM_MAIL_FROM;
 if(!key||!from)fail('Dịch vụ email chưa được cấu hình đầy đủ.',503);
 try{
  const res=await fetch('https://api.resend.com/emails',{
   method:'POST',signal:AbortSignal.timeout(12000),
   headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
   body:JSON.stringify({from,to:[email],subject:'Mã xác minh BOOMDIGITAL',text:'Mã xác minh của bạn là '+code+'. Mã hết hạn sau 10 phút.'})
  });
  if(res.ok)return;
 }catch{}
 fail('Chưa gửi được mã xác minh. Vui lòng thử lại.',502);
}
async function checkCaptcha(data){
 if(turnstile){
  const token=clean(data.captchaToken,2048);
  if(!token)fail('Hãy hoàn tất CAPTCHA.');
  let proof;
  try{
   const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',signal:AbortSignal.timeout(10000),
    body:new URLSearchParams({secret:process.env.BOOM_TURNSTILE_SECRET,response:token})
   });
   if(response.ok)proof=await response.json();
  }catch{}
  if(!proof?.success||proof.action!=='signup'||(process.env.BOOM_PUBLIC_HOST&&proof.hostname!==process.env.BOOM_PUBLIC_HOST))fail('CAPTCHA chưa hợp lệ. Vui lòng thử lại.');
  return;
 }
 if(!localMail)fail('Cần cấu hình Turnstile trước khi mở đăng ký qua email.',503);
 const challenge=challenges.get(data.challenge);
 challenges.delete(data.challenge);
 if(!challenge||challenge.expires<=Date.now()||String(challenge.answer)!==clean(data.answer,3))fail('Câu trả lời chưa đúng hoặc đã hết hạn.');
}
if(db.demoVersion!==1){
 for(const post of db.posts)if(/^[1-6]$/.test(post.id))post.demo=true;
 db.posts.push(...demoPosts(Date.now()).filter(post=>!db.posts.some(existing=>existing.id===post.id)));
 db.demoVersion=1;
 save();
}
if(db.automationVersion===1){
 db.posts=db.posts.filter(p=>!p.id.startsWith('automation-demo-')||p.replies.some(r=>!r.demo));
 for(const p of db.posts)if(p.cat===5)p.cat=0;
 db.automationVersion=2;
 save();
}
db.studio ||= {jobs:[],customers:[],ads:[]};
function executeJobs(){
 const now=Date.now();
 let changed=false;
 for(const job of db.studio.jobs){
  if(job.status!=='scheduled'||job.when>now)continue;
  if(job.channel==='forum'){
   if(!db.posts.some(p=>p.id===job.id)){
    db.posts.unshift({id:job.id,title:job.title,body:job.body,cat:job.cat,tag:'Chia sẻ',author:'BOOMDIGITAL',time:now,replies:[]});
   }
   job.status='published';
  }else job.status='ready';
  changed=true;
 }
 if(changed)save();
}
executeJobs();
setInterval(executeJobs,15000).unref();
function save(){fs.writeFileSync(dbPath+'.tmp',JSON.stringify(db));fs.renameSync(dbPath+'.tmp',dbPath)}
function vip(user){return !!user && user.until>Date.now()}
function fail(msg,status=400){throw Object.assign(new Error(msg),{status})}
function clean(value,max){return typeof value==='string'?value.trim().slice(0,max):''}
function display(id,fallback){const user=id&&db.users[id]&&!db.users[id].blocked?db.users[id]:null;return {author:user?.name||fallback,vip:vip(user),admin:!!user?.admin,signature:vip(user)?user.signature:''}}
function upsertCustomer(data){
   const email=clean(data.email,254).toLowerCase(),name=clean(data.name,120),note=clean(data.note,500);
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!name)fail('Cần tên và email hợp lệ.');
   const found=db.studio.customers.find(c=>c.email===email);
   if(found)Object.assign(found,{name,note,updated:Date.now()});
   else db.studio.customers.unshift({id:randomUUID(),email,name,note,updated:Date.now()});
}
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
http.createServer(async(req,res)=>{
try{
 const url=new URL(req.url,'http://127.0.0.1');
 const proxyIp=production&&process.env.BOOM_TRUST_PROXY==='1'&&req.socket.remoteAddress==='127.0.0.1'?
  req.headers['x-forwarded-for']?.split(',').at(-1).trim():null;
 const clientIp=isIP(proxyIp||'')?proxyIp:req.socket.remoteAddress;
 if(!url.pathname.startsWith('/api/')){
  const files={'/':['index.html','text/html'],'/admin':['admin.html','text/html'],'/admin.js':['admin.js','text/javascript'],'/studio.js':['studio.js','text/javascript'],'/admin/automation':['studio.html','text/html'],'/style.css':['style.css','text/css'],'/cyberpunk-city.png':['cyberpunk-city.png','image/png'],'/boom-logo.png':['boom-logo.png','image/png'],'/app.js':['app.js','text/javascript'],'/data.js':['data.js','text/javascript']};
  const forumRoute=/^\/(?:vip|ho-so|chuyen-muc\/(?:kiem-tien-online|nhat-ky-thuc-chien|kho-tai-nguyen|quan-nuoc-mmo|khu-vip)|chu-de\/[a-z0-9-]{1,80})\/?$/;
  const file=Object.hasOwn(files,url.pathname)?files[url.pathname]:forumRoute.test(url.pathname)?files['/']:null;
  if(!file)return send(res,404,{error:'Không tìm thấy trang.'});
  res.writeHead(200,{'Content-Type':file[1]+(file[1].startsWith('image/')?'':'; charset=utf-8'),'X-Content-Type-Options':'nosniff'});return res.end(fs.readFileSync(path.join(__dirname,file[0])));
 }
 if(demoOnly&&(req.method!=='GET'||url.pathname==='/api/signup-challenge'))fail('Bản xem thử công khai chỉ cho phép đọc diễn đàn.',403);
 const token=req.headers.cookie?.match(/(?:^|; )boom=([^;]+)/)?.[1];
 const id=sessions.get(token), user=id&&db.users[id]&&!db.users[id].blocked?db.users[id]:null;
 if(url.pathname==='/api/admin'&&req.method==='GET'){
  if(!user?.admin)fail('Cần tài khoản quản trị.',403);
  return send(res,200,{posts:db.posts.map(({id,title,hidden,locked})=>({id,title,hidden,locked})),reports:db.reports.map((r,index)=>({...r,index})),users:Object.entries(db.users).map(([key,{name,blocked,admin,until,history}])=>({key,name,blocked,admin,until,history}))});
 }
 if(url.pathname==='/api/studio'&&req.method==='GET'){
  if(!user?.admin)fail('Cần tài khoản quản trị.',403);
  return send(res,200,db.studio);
 }
 const profile=()=>user?{name:user.name,until:user.until,vip:vip(user),history:user.history,cover:user.cover,signature:user.signature,following:user.following,admin:!!user.admin}:null;
 if(req.method==='GET'&&url.pathname==='/api/state'){
  const posts=db.posts.filter(p=>!p.hidden&&(p.cat!==4||vip(user))).map(p=>({...p,...display(p.uid,p.author),replies:p.replies.map(r=>({...r,...display(r.uid,r.author)}))}));
  return send(res,200,{user:profile(),posts,ads:vip(user)?[]:db.studio.ads.filter(ad=>ad.active)});
 }
 if(req.method==='GET'&&url.pathname==='/api/signup-challenge'){
  limitAuth('challenge:'+clientIp,60);
  if(turnstile)return send(res,200,{siteKey:process.env.BOOM_TURNSTILE_SITE_KEY,localMail});
  if(!localMail)fail('Xác minh đăng ký chưa được cấu hình.',503);
  const a=randomInt(2,10),b=randomInt(2,10),challenge=randomUUID();
  challenges.set(challenge,{answer:a+b,expires:Date.now()+300000});
  return send(res,200,{challenge,question:a+' + '+b+' = ?',localMail});
 }
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return send(res,405,{error:'Yêu cầu không hợp lệ.'});
 let raw=''; for await(const chunk of req){raw+=chunk;if(raw.length>1600000)fail('Tệp quá lớn.',413)}
 const data=JSON.parse(raw||'{}'), action=url.pathname.slice(5);
 if(action==='customer-intake'){
  const expected=Buffer.from(process.env.BOOM_INTAKE_TOKEN||'');
  const given=Buffer.from(req.headers.authorization||'');
  const bearer=Buffer.concat([Buffer.from('Bearer '),expected]);
  if(!expected.length||given.length!==bearer.length||!timingSafeEqual(given,bearer))fail('Thiếu quyền nhập khách hàng.',403);
  upsertCustomer(data);save();return send(res,200,{ok:true});
 }
 if(action==='register'){
  limitAuth('register:'+clientIp,12);
  const name=clean(data.name,30),email=clean(data.email,254).toLowerCase(),birth=clean(data.birth,10),password=data.password;
  if(!/^[\p{L}\p{N}_ -]{3,30}$/u.test(name)||typeof password!=='string'||password.length<8||password.length>100)fail('Tên cần 3–30 ký tự và mật khẩu cần 8–100 ký tự.');
  if(!/^[a-z0-9]+(?:\.[a-z0-9]+)*(?:\+[a-z0-9._-]+)?@gmail\.com$/.test(email))fail('Hãy nhập địa chỉ Gmail hợp lệ.');
  if(!validBirthDate(birth)||data.agree!=='on')fail('Hãy nhập ngày sinh hợp lệ và đồng ý điều khoản.');
  const key=name.toLowerCase();
  await checkCaptcha(data);
  if(Object.hasOwn(db.users,key)||findEmail(email))fail('Không thể đăng ký bằng tên hoặc Gmail này.');
  const ticket=randomUUID(),code=String(randomInt(100000,1000000)),salt=randomBytes(16).toString('hex');
  const account={name,email,emailKey:gmailKey(email),birth,acceptedAt:Date.now(),salt,passwordScheme:'pbkdf2-sha256',hash:pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),until:0,history:[],following:[]};
  await sendSignupCode(email,code);
  signups.set(ticket,{key,account,code,attempts:0,expires:Date.now()+600000});
  return send(res,200,{ticket,localMail});
 }
 if(action==='verify-signup'){
  limitAuth('verify:'+clientIp,30);
  const pending=signups.get(data.ticket);
  if(!pending||pending.expires<=Date.now()||++pending.attempts>5){signups.delete(data.ticket);fail('Mã đã hết hạn. Hãy đăng ký lại.')}
  const input=clean(data.code,7);
  if(!/^\d{6}$/.test(input)||!timingSafeEqual(Buffer.from(input),Buffer.from(pending.code)))fail('Mã xác minh chưa đúng.');
  signups.delete(data.ticket);
  if(Object.hasOwn(db.users,pending.key)||findEmail(pending.account.email))fail('Không thể đăng ký bằng tên hoặc Gmail này.');
  pending.account.verifiedAt=Date.now();
  Object.defineProperty(db.users,pending.key,{enumerable:true,writable:true,configurable:true,value:pending.account});
  save();return send(res,200,{ok:true});
 }
 if(action==='login'){
  limitAuth('login-ip:'+clientIp,60);
  const login=clean(data.name,254).toLowerCase(),password=data.password;
  const key=login.includes('@')?(/^[^@]+@gmail\.com$/.test(login)?findEmail(login):undefined):login;
  const existing=key&&Object.hasOwn(db.users,key)?db.users[key]:null;
  const accountLimit='login-account:'+(key||login);
  limitAuth(accountLimit,10);
  if(typeof password!=='string'||password.length<8||password.length>100)fail('Tên đăng nhập hoặc mật khẩu chưa đúng.',401);
  const hashed=existing&&existing.passwordScheme!=='pbkdf2-sha256'
   ?scryptSync(password,existing.salt,64)
   :pbkdf2Sync(password,existing?.salt||'unused-login-salt',600000,32,'sha256');
  const match=timingSafeEqual(hashed,existing?Buffer.from(existing.hash,'hex'):Buffer.alloc(hashed.length));
  if(!existing||existing.blocked||!match)fail('Tên đăng nhập hoặc mật khẩu chưa đúng.',401);
  authLimits.delete(accountLimit);
  sessions.delete(token);const session=randomUUID();sessions.set(session,key);
  res.setHeader('Set-Cookie','boom='+session+'; HttpOnly; SameSite=Strict; Path=/'+secureCookie);
  return send(res,200,{ok:true});
 }
 if(action==='logout'){sessions.delete(token);res.setHeader('Set-Cookie','boom=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict'+secureCookie);return send(res,200,{ok:true})}
 if(!user)fail('Bạn cần đăng nhập.',401);
 if(action==='studio'){
  if(!user.admin)fail('Cần tài khoản quản trị.',403);
  const {kind}=data;
  if(kind==='draft'){
   const title=clean(data.title,150),brief=clean(data.brief,2000),audience=clean(data.audience,120),cta=clean(data.cta,300);
   const channel=data.channel==='social'?'social':'forum';
   if(!title||!brief)fail('Cần chủ đề và nội dung nguồn.');
   let body=channel==='forum'?
    [audience?'Dành cho '+audience+'.':'',brief,cta].filter(Boolean).join('\n\n'):
    [title,brief,cta].filter(Boolean).join('\n\n');
   if(data.useAi==='on'){
    const key=process.env.OPENAI_API_KEY,model=process.env.BOOM_AI_MODEL;
    if(!key||!model)fail('Chưa cấu hình OPENAI_API_KEY và BOOM_AI_MODEL.',503);
    let result;
    try{
     const response=await fetch('https://api.openai.com/v1/chat/completions',{
      method:'POST',signal:AbortSignal.timeout(25000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({model,store:false,messages:[
       {role:'developer',content:'Viết bản nháp tiếng Việt dựa trên nội dung nguồn. Không bịa số liệu hoặc cam kết thu nhập. Chỉ trả về nội dung bài.'},
       {role:'user',content:JSON.stringify({title,brief,audience,cta,channel})}
      ]})
     });
     if(response.ok)result=await response.json();
    }catch{}
    body=clean(result?.choices?.[0]?.message?.content,10000);
    if(!body)fail('AI chưa trả về bản nháp. Kiểm tra cấu hình hoặc thử lại.',502);
   }
   db.studio.jobs.unshift({id:randomUUID(),title,body,channel,cat:0,status:'draft'});
  }else if(kind==='schedule'||kind==='cancel'||kind==='sent'){
   const job=db.studio.jobs.find(j=>j.id===data.id);
   if(!job)fail('Không tìm thấy bài.',404);
   if(kind==='schedule'){
    if(job.status!=='draft')fail('Chỉ bản nháp mới có thể lên lịch.');
    const body=clean(data.body,10000),when=Number(data.when),cat=Number(data.cat);
    if(!body||!Number.isFinite(when)||![0,1,2,3,4].includes(cat))fail('Kiểm tra nội dung, thời gian và chuyên mục.');
    Object.assign(job,{body,when,cat,status:'scheduled'});
   }else if(kind==='cancel'&&job.status==='scheduled')job.status='draft';
   else if(kind==='sent'&&job.channel==='social'&&job.status==='ready')job.status='sent';
   else fail('Trạng thái bài không phù hợp.');
  }else if(kind==='customer'){
   upsertCustomer(data);
  }else if(kind==='ad'){
   const title=clean(data.title,100),url=clean(data.url,1000);
   let parsed;try{parsed=new URL(url)}catch{fail('Đường dẫn quảng cáo không hợp lệ.')}
   if(!title||!['http:','https:'].includes(parsed.protocol))fail('Cần tiêu đề và liên kết HTTP hoặc HTTPS.');
   db.studio.ads.unshift({id:randomUUID(),title,url:parsed.href,active:true});
  }else if(kind==='ad-toggle'){
   const ad=db.studio.ads.find(a=>a.id===data.id);if(!ad)fail('Không tìm thấy quảng cáo.',404);
   ad.active=!ad.active;
  }else fail('Tính năng không tồn tại.',404);
  executeJobs();save();return send(res,200,{ok:true});
 }
 if(action==='moderate'){
  if(!user.admin)fail('Cần tài khoản quản trị.',403);
  const {kind,value}=data;
  if(kind==='report'){
   if(!Number.isInteger(data.index)||!db.reports[data.index])fail('Không tìm thấy báo cáo.',404);
   db.reports[data.index].resolved=true;
  }else if(kind==='hidden'||kind==='locked'){
   const target=db.posts.find(p=>p.id===data.id);
   if(!target)fail('Không tìm thấy chủ đề.',404);
   target[kind]=value===true;
  }else{
   const target=Object.hasOwn(db.users,data.key)?db.users[data.key]:null;
   if(!target)fail('Không tìm thấy thành viên.',404);
   if(kind==='blocked'){
    if(target.admin)fail('Không thể khóa tài khoản quản trị.');
    target.blocked=value===true;
    if(target.blocked)for(const [session,key] of sessions)if(key===data.key)sessions.delete(session);
   }else if(kind==='vip'&&[0,30,365].includes(value)){
    target.until=value?Math.max(Date.now(),target.until)+value*86400000:0;
    target.history.unshift({days:value,time:Date.now(),until:target.until,source:'admin'});
   }else fail('Thao tác không hợp lệ.');
  }
  save();return send(res,200,{ok:true});
 }
 let post=db.posts.find(p=>p.id===data.id&&!p.hidden);
 if(post?.cat===4&&!vip(user))fail('Chủ đề này dành cho thành viên VIP.',403);
 if(action==='buy'){
  if(![30,365].includes(data.days))fail('Gói không hợp lệ.');
  user.until=Math.max(Date.now(),user.until)+data.days*86400000;
  user.history.unshift({days:data.days,amount:data.days===30?99000:799000,time:Date.now(),until:user.until});
 }else if(action==='profile'){
  if(!vip(user))fail('Tính năng dành cho VIP.',403);
  user.cover=['green','violet','blue'].includes(data.cover)?data.cover:'green';user.signature=clean(data.signature,100);
 }else if(action==='post'){
  const title=clean(data.title,150),body=clean(data.body,10000),cat=Number(data.cat);
  if(!title||!body||!Number.isInteger(cat)||!cats[cat])fail('Hãy điền đủ thông tin.');
  if(cat===4&&!vip(user))fail('Chuyên mục dành cho VIP.',403);
  const tag=['Hỏi đáp','Chia sẻ','Case study','Góp ý dự án'].includes(data.tag)?data.tag:'Thảo luận';
  if(tag==='Góp ý dự án'&&cat!==4)fail('Hãy đăng góp ý dự án trong Khu VIP.');
  let attachment;
  if(data.file){
   const bytes=Buffer.from(data.file,'base64');
   if(bytes.length>(vip(user)?1048576:102400))fail('Tệp vượt quá dung lượng cho phép.');
   attachment={name:clean(data.fileName,100)||'tai-lieu.txt',data:bytes.toString('base64')};
  }
  post={id:randomUUID(),uid:id,title,body,cat,tag,attachment,time:Date.now(),replies:[]};db.posts.unshift(post);
 }else if(['reply','follow','report'].includes(action)){
  if(!post)fail('Không tìm thấy chủ đề.',404);
  if(action==='reply'){ if(post.locked)fail('Chủ đề đã khóa bình luận.',403);
   const body=clean(data.body,6000);if(!body)fail('Hãy nhập bình luận.');
   post.replies.push({uid:id,body,time:Date.now()});post.time=Date.now();
  }
  if(action==='follow')user.following=user.following.includes(post.id)?user.following.filter(x=>x!==post.id):[...user.following,post.id];
  if(action==='report'){const reason=clean(data.reason,500);if(!reason)fail('Hãy nhập lý do.');db.reports.push({id:post.id,user:id,reason,time:Date.now()})}
 }else fail('Tính năng không tồn tại.',404);
 save();return send(res,200,{ok:true,id:post?.id});
}catch(err){if(!err.status)console.error(err.message);send(res,err.status||500,{error:err.status?err.message:'Không thể xử lý yêu cầu.'})}
}).listen(port,bindHost,()=>console.log('BOOMDIGITAL • http://'+bindHost+':'+port));














