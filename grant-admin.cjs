const fs=require('node:fs');
const path=require('node:path');
const file=process.env.BOOM_DATA||path.join(__dirname,'boom-data.json');
const db=JSON.parse(fs.readFileSync(file,'utf8'));
const name=process.argv.slice(2).join(' ').trim().toLowerCase();
if(!name||!Object.hasOwn(db.users,name)){
 console.error('Hãy đăng ký tài khoản trước, sau đó chạy: node outputs/grant-admin.cjs "Tên thành viên"');
 process.exitCode=1;
}else{
 db.users[name].admin=true;
 fs.writeFileSync(file+'.tmp',JSON.stringify(db));
 fs.renameSync(file+'.tmp',file);
 console.log('Đã cấp quyền quản trị. Hãy khởi động lại máy chủ.');
}

