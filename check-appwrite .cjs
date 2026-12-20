const {createAppwriteClient}=require('./appwrite-client.cjs');

async function main(){
 const client=createAppwriteClient();
 for(const table of ['posts','comments','members']){
  await client.listRows(table,[{method:'limit',values:[1]}]);
  console.log('[Appwrite] '+table.toUpperCase()+' OK');
 }
}

main().catch(error=>{console.error('[Appwrite] '+error.message);process.exitCode=1});
