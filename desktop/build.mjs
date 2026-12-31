import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { homedir } from 'node:os';

if (process.platform !== 'win32') throw Error('Build this target on Windows x64.');
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const run = (program, args, extra = {}) => execFileSync(program, args, {stdio:'inherit', ...extra});
const version = '1.0.4443.33';
const checksum = 'a570cb0767db31c525040c4f889aa32cedbd71ff92d5fc2e0e98b85f9530d44b';
const pkg = 'microsoft.web.webview2.' + version + '.nupkg';
const output = 'desktop/out/windows';
const build = 'desktop/out/build';
mkdirSync(output,{recursive:true});
mkdirSync(build,{recursive:true});
const local = path.join(homedir(),'Downloads',pkg);
const sdk = process.env.WEBVIEW2_PACKAGE || (existsSync(local) ? local : path.resolve(build,pkg));
if (!existsSync(sdk)) {
  const url='https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/'+version+'/'+pkg;
  run('curl.exe',['--fail','--location','--output',sdk,url]);
}
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');
if(digest(sdk)!==checksum)throw Error('WebView2 SDK checksum mismatch. Restore the pinned package from NuGet.');
const tools = path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe');
run(tools,['-NoProfile','-NonInteractive','-Command',readFileSync('desktop/resources.ps1','utf8').replace(/^\uFEFF/,'')],{
  env:{...process.env,CR_SDK:sdk,CR_BUILD:path.resolve(build)}
});
const csc = path.join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
const args = ['/nologo','/target:winexe','/optimize+','/platform:x64','/out:'+output+'/CaspianRun.exe',
 '/win32icon:'+build+'/game.ico','/win32manifest:desktop/app.manifest','/r:System.Windows.Forms.dll','/r:System.Drawing.dll'];
for (const dll of ['Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll']){
  const file = build+'/'+dll;
  if(dll!=='WebView2Loader.dll')args.push('/r:'+file);
  args.push('/resource:'+file+','+dll);
}
for (const notice of ['LICENSE.txt','NOTICE.txt']) args.push('/resource:'+build+'/'+notice+','+notice);
const modules=readdirSync('src',{recursive:true}).map(f=>f.replaceAll('\\','/'))
  .filter(f=>/^(?:[a-z]+\/)*[a-z]+\.(js|css)$/.test(f)).map(f=>'src/'+f);
for(const file of ['index.html','assets/coupe.js','assets/nitro.mp3','Unity/Models/night.mesh.gz',...modules]){
  args.push('/resource:'+file+',game/'+file);
}
const versionInfo=JSON.parse(readFileSync('package.json','utf8')).version;
if(!/^\d+\.\d+\.\d+$/.test(versionInfo))throw Error('Expected a numeric version');
writeFileSync(build+'/Version.cs','[assembly:System.Reflection.AssemblyVersion("'+versionInfo+'.0")]');
// The inbox Framework compiler interprets forward slashes as additional switches.
const command = [...args,build+'/Version.cs','desktop/Program.cs','desktop/GameWindow.cs'];
run(csc,command.map(arg => {
  const [head, key] = arg.split(',');
  const corrected = head.replace(/(?!^)\//g, '\\');
  return key ? corrected + ',' + key : corrected;
}));
console.log('CaspianRun.exe SHA256',digest(output+'/CaspianRun.exe'));
