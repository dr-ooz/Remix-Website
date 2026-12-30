// node tools/quick_dist.js js/one_file.js ...   copies these src files to dist and refreshes the pages' file hashes (no full build)
const fs = require('fs'), path = require('path');
process.chdir(path.join(__dirname, '..'));
for (const f of process.argv.slice(2)) fs.copyFileSync('src/' + f, 'dist/' + f);
const build = fs.readFileSync('build', 'utf8'), pages = ['honkalculate', 'index', 'randoms', 'moveguide', 'pokedex', 'gallery'], tmp = 'dist-quick.' + process.pid + '.js';
fs.writeFileSync(tmp, build.slice(0, build.search(/^function cpdir/m)) + pages.map((p) => `\nmakeCachebuster('dist/${p}.template.html','dist/${p}.html');`).join(''));
try { require('../' + tmp); } finally { fs.unlinkSync(tmp); }
require('./pack_calc.js');
