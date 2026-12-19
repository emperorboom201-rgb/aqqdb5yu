const env = process.env;
const names = ['APPWRITE_ENDPOINT','APPWRITE_PROJECT_ID','APPWRITE_DATABASE_ID','APPWRITE_POSTS_TABLE_ID','APPWRITE_COMMENTS_TABLE_ID','APPWRITE_API_KEY'];
async function main(){
 const missing = names.filter(name => !env[name]?.trim());
 if(missing.length) throw Error('Thiếu biến: '+missing.join(', '));
 const endpoint = new URL(env.APPWRITE_ENDPOINT.trim());
 if(endpoint.protocol!=='https:' || !/(^|\.)cloud\.appwrite\.io$/.test(endpoint.hostname) || !/^\/v1\/?$/.test(endpoint.pathname) || endpoint.username || endpoint.password || endpoint.search || endpoint.hash){
  throw Error('APPWRITE_ENDPOINT phải là URL Appwrite Cloud HTTPS kết thúc bằng /v1.');
 }
 const db = encodeURIComponent(env.APPWRITE_DATABASE_ID.trim());
 for(const label of ['POSTS','COMMENTS']){
  const table = encodeURIComponent(env['APPWRITE_'+label+'_TABLE_ID'].trim());
  const url = new URL(endpoint.origin+'/v1/tablesdb/'+db+'/tables/'+table+'/rows');
  url.searchParams.append('queries[]',JSON.stringify({method:'limit',values:[1]}));
  const response = await fetch(url,{headers:{'X-Appwrite-Project':env.APPWRITE_PROJECT_ID.trim(),'X-Appwrite-Key':env.APPWRITE_API_KEY.trim()},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok) throw Error(label+' → HTTP '+response.status+' (kiểm tra endpoint, ID hoặc quyền rows.read).');
  const body=await response.json();
  if(!Array.isArray(body.rows))throw Error(label+' → phản hồi không phải danh sách hàng.');
  console.log('[Appwrite] '+label+' OK');
 }
}
main().catch(error=>{console.error('[Appwrite] '+error.message);process.exitCode=1});
