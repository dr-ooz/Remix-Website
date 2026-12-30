// The calc page opens faster: its ~90 program files are put into a few packed ones (dist/js/pack), still run one after the other as their own scripts.
//   node tools/pack_calc.js        packs again (build, quick_dist and quick_copy do this by themselves)
//   node tools/pack_calc.js off    WAY BACK: the page loads every file by itself again, until "on"
//   node tools/pack_calc.js on
//   node tools/pack_calc.js check  says if the packed files are older than the real ones
// Never just glue the files together: some have functions with the same name and the calc breaks.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), DIST = path.join(ROOT, 'dist'), OUT = process.env.PACK_OUT || DIST, OFF = path.join(__dirname, 'pack_calc.off');
// These stay their own files: Trainer teams and notes (hidden things must never get into a pack) and everything the site's editors save into.
const ALONE = /^js\/(data\/sets\/gen7|remix_guide_data|remix_trainer_art|remix_boss_notes|remix_type_colors|remix_type_colors_data|remix_stat_colors|remix_reveals|remix_ai_example_data|remix_item_reveal|remix_signature_items)\.js$/;
const TAG = /[ \t]*<script[^>]*\ssrc="\.\/([^"?]+)[^"]*"[^>]*><\/script>[ \t]*\r?\n/g;
const md5 = (t) => crypto.createHash('md5').update(t).digest('hex').slice(0, 8), read = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
function groups(html) { // runs of script tags at the end of the page with nothing between them
	const from = html.search(/<script[^>]*jquery/), out = []; let run = [], end = -1;
	for (const m of html.matchAll(TAG)) {
		if (m.index < from) continue;
		if (m.index !== end) { out.push(run); run = []; }
		end = m.index + m[0].length;
		if (ALONE.test(m[1])) { out.push(run); run = []; } else run.push({file: m[1], tag: m[0], at: m.index});
	}
	return out.concat([run]).filter((r) => r.length > 1);
}
const body = (run) => '// PACKED by tools/pack_calc.js, do not edit. The real files are next to it.\n[' + run.map((x) => JSON.stringify(read(x.file) + '\n//# sourceURL=./' + x.file)).join(',\n') +
	'].forEach(function (t) { var s = document.createElement("script"); s.text = t; document.body.appendChild(s); });\n';
const spot = (html, f) => Math.max(html.indexOf('src="./' + f + '?'), html.indexOf('src="./' + f + '"'));
function pack() {
	const list = groups(read('index.template.html')), dir = path.join(OUT, 'js/pack'); let html = read('index.html');
	fs.mkdirSync(dir, {recursive: true});
	list.forEach((run, i) => {
		const name = 'js/pack/calc' + (i + 1) + '.js', text = body(run), tag = '    <script src="./' + name + '?' + md5(text) + '"></script>\n';
		fs.writeFileSync(path.join(OUT, name), text);
		const first = spot(html, run[0].file), old = new RegExp('[ \\t]*<script src="\\./' + name.replace(/\./g, '\\.') + '\\?[^"]*"></script>\\n');
		if (first < 0) { if (!old.test(html)) throw new Error('index.html fits neither way: ' + name); html = html.replace(old, () => tag); return; }
		const a = html.lastIndexOf('\n', first) + 1, z = html.indexOf('\n', spot(html, run[run.length - 1].file)) + 1;
		if ((html.slice(a, z).match(/<script/g) || []).length !== run.length) throw new Error('unexpected order in index.html: ' + name);
		html = html.slice(0, a) + tag + html.slice(z);
	});
	fs.writeFileSync(path.join(OUT, 'index.html'), html);
	console.log('calc packed: ' + list.reduce((n, r) => n + r.length, 0) + ' files in ' + list.length);
}
function check() {
	const html = read('index.html'); if (!html.includes('./js/pack/')) return 'off';
	return groups(read('index.template.html')).every((run, i) => { const f = 'js/pack/calc' + (i + 1) + '.js'; return fs.existsSync(path.join(DIST, f)) && read(f) === body(run) && html.includes(f + '?' + md5(body(run))); }) ? 'fresh' : 'old';
}
const act = require.main === module ? process.argv[2] : '';
if (act === 'check') { const c = check(); console.log(c); process.exitCode = c === 'old' ? 1 : 0; }
else if (act === 'off') { fs.writeFileSync(OFF, 'The calc page loads its files one by one. Back on: node tools/pack_calc.js on\n'); fs.rmSync(path.join(DIST, 'js/pack'), {recursive: true, force: true}); process.argv.length = 2; require('./quick_dist.js'); }
else if (act === 'on') { fs.rmSync(OFF, {force: true}); process.argv.length = 2; require('./quick_dist.js'); pack(); }
else if (!fs.existsSync(OFF)) pack();
