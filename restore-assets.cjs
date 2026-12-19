const fs=require('node:fs');
for(const name of ["boom-logo.png","cyberpunk-city.png"])fs.writeFileSync(name,Buffer.from(fs.readFileSync(name+'.base64','utf8'),'base64'));
