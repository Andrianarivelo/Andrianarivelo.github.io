// Bundle only entry assets. The templates and noscript links in each document
// remain independent section dependencies for reader.js and the static edition.
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { transformSync } from 'esbuild';
const source = path => read(path, 'utf8');
const minify = (text, loader) => transformSync(text, {
  loader, minify: true, charset: 'utf8', target: 'es2020', legalComments: 'none'
}).code;
mkdirSync('reading', {recursive:true});
for (const name of ['guide','index','company','alcohol','desire','empathy','smarter']) {
  const guide = name === 'guide';
  const page = guide ? 'guide.html' : 'blog/' + name + '.html';
  const themes = {index:'records',desire:'records',empathy:null};
  const theme = name in themes ? themes[name] : name;
  const styles = guide
    ? ['css/guide','css/guide-reels','css/night-line','css/guide-route']
    : ['blog/story', ...(theme ? ['blog/'+theme] : []), 'css/journey'];
  if (name === 'company') styles.push('blog/animals');
  if (name === 'desire' || name === 'company') styles.push('blog/plates');
  const css = minify(['css/main',...styles].map(s=>source(s+'.css')).join('\n'), 'css');
  const scripts = [];
  if (!guide) {
    scripts.push(source('blog/'+({index:'legacy',empathy:'story'}[name] || name)+'.js'));
    // Keep the notebook panoramas without shipping homepage-only scenes.
    scripts.push(source('js/journey.js').replace("if ($('#main > .chapter'))", 'if (false)'));
  }
  scripts.push(source('js/reader.js'),source('js/offline.js'));
  const js = minify(scripts.map(s=>'(()=>{\n'+s+'\n})();').join('\n'), 'js');
  write('reading/'+name+'.css',css);
  write('reading/'+name+'.js',js);
  const rev = createHash('sha256').update(css).digest('hex').slice(0,12);
  const prefix = guide ? './' : '../';
  for (const file of guide ? [page,'fr/guide.html'] : [page]) {
  const relative = file===page ? prefix : '../';
  write(file, source(file).replace(/<link rel="stylesheet" href="[^"]*reading\/[^"]+">/,
    '<link rel="stylesheet" href="'+relative+'reading/'+name+'.css?v='+rev+'">'));
  }
}
