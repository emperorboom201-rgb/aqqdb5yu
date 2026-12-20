const tableVariables = {
 posts:'APPWRITE_POSTS_TABLE_ID',
 comments:'APPWRITE_COMMENTS_TABLE_ID',
 members:'APPWRITE_MEMBERS_TABLE_ID'
};

function createAppwriteClient(env=process.env, request=fetch){
 const names=['APPWRITE_ENDPOINT','APPWRITE_PROJECT_ID','APPWRITE_DATABASE_ID','APPWRITE_API_KEY',...Object.values(tableVariables)];
 const missing=names.filter(name=>!env[name]?.trim());
 if(missing.length)throw Error('Thiếu biến: '+missing.join(', '));
 const endpoint=new URL(env.APPWRITE_ENDPOINT.trim());
 if(endpoint.protocol!=='https:'||!/(^|\.)cloud\.appwrite\.io$/.test(endpoint.hostname)||!/^\/v1\/?$/.test(endpoint.pathname)||endpoint.username||endpoint.password||endpoint.search||endpoint.hash){
  throw Error('APPWRITE_ENDPOINT phải là URL Appwrite Cloud HTTPS kết thúc bằng /v1.');
 }
 const database=encodeURIComponent(env.APPWRITE_DATABASE_ID.trim());
 const headers={'X-Appwrite-Project':env.APPWRITE_PROJECT_ID.trim(),'X-Appwrite-Key':env.APPWRITE_API_KEY.trim()};
 return {
  async listRows(table,queries=[]){
   if(!Object.hasOwn(tableVariables,table))throw Error('Bảng Appwrite không được hỗ trợ.');
   const id=encodeURIComponent(env[tableVariables[table]].trim());
   const url=new URL(endpoint.origin+'/v1/tablesdb/'+database+'/tables/'+id+'/rows');
   for(const query of queries)url.searchParams.append('queries[]',JSON.stringify(query));
   const response=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
   const result=await response.json().catch(()=>null);
   if(!response.ok){
    const type=typeof result?.type==='string'&&/^[a-z0-9_]{1,80}$/.test(result.type)?' ('+result.type+')':'';
    throw Error(table.toUpperCase()+' → HTTP '+response.status+type);
   }
   if(!Array.isArray(result?.rows))throw Error(table.toUpperCase()+' → phản hồi không phải danh sách hàng.');
   return result.rows;
  }
 };
}

module.exports={createAppwriteClient};
