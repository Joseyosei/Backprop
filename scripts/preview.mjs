import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const accounts=new Set(['/login','/signup','/forgot-password','/reset-password','/auth/callback','/auth/action','/dashboard','/settings','/admin']);
createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/\/$/,'')||'/';
    const name=accounts.has(pathname)?'account.html':pathname==='/'?'index.html':pathname==='/courses'?'courses.html':pathname==='/privacy'?'privacy.html':pathname.slice(1);
    const file=resolve(root,name);if(!file.startsWith(resolve(root)+sep))throw new Error('Invalid path');
    const body=await readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'})[extname(file)]||'text/plain','Cache-Control':'no-store'});res.end(body);
  }catch{res.writeHead(404);res.end('Not found')}
}).listen(4173,'127.0.0.1',()=>console.log('Local: http://127.0.0.1:4173'));
