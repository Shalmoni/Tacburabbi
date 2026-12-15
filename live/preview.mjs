// Serve the public app files and the Open Bus relay on the same origin.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {brotliDecompressSync,gzipSync} from 'node:zlib';
import {extname} from 'node:path';
import relay from './relay.mjs';

const types = {'.js':'text/javascript','.html':'text/html','.json':'application/json',
  '.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf',
  '.gz':'application/gzip','.zip':'application/zip','.webmanifest':'application/manifest+json'};
let cached;
let expires = 0;
async function load() {
  const response = await relay.fetch(new Request('http://localhost/snapshot'));
  if (!response.ok) throw Error('Snapshot unavailable');
  // Phones may omit Brotli on local HTTP connections.
  return gzipSync(brotliDecompressSync(Buffer.from(await response.arrayBuffer())));
}

createServer(async (req,res) => {
  const path=req.url.split('?')[0];
  if (req.method!=='GET') return res.writeHead(405).end();
  if (path==='/snapshot') {
    try {
      if (Date.now()>=expires) {
        expires=Date.now()+20000;
        cached=load();
      }
      const data=await cached;
      res.writeHead(200,{'Content-Type':'application/json','Content-Encoding':'gzip',
        'Cache-Control':'public,max-age=15'}).end(data);
    } catch {
      res.writeHead(503).end();
    }
    return;
  }
  const file=path==='/' ? '/index.html' : path;
  if (!/^\/(?:[\w-]+\/)*[\w.-]+$/.test(file) || !types[extname(file)]) {
    return res.writeHead(404).end();
  }
  try {
    let data=await readFile(new URL('../docs'+file,import.meta.url));
    if (file==='/index.html') {
      data=data.toString().replace(/name="open-bus-snapshot" content="[^"]*"/,
        'name="open-bus-snapshot" content="/snapshot"');
    }
    res.writeHead(200,{'Content-Type':types[extname(file)]}).end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(8798,process.argv[2]||'127.0.0.1');
