// A complete Arnak with an invented household, in one folder that opens by itself: node demo/build.mjs us OUTPUT_FOLDER [--sheet] [--plain]
// This is never somebody's own Arnak: to set one up, docs/agent/install.md. The page says so at its top, but not with --sheet; --plain leaves that out, for our own pictures and films.
// Without --sheet: no Claude, no Google. Open index.html, or put the folder on any web page.   --sheet: the real Claude connector stays, for a test artifact that reads a Google Sheet; put its ID in personal/settings.js.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), APP = path.join(HERE, '..', 'app');
export function pack(name, out, { sheet = false, plain = false } = {}) {
  const from = path.join(HERE, name); if (!fs.existsSync(path.join(from, 'sheet.json'))) throw new Error('No demo called ' + name); if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Error('The output folder must be empty: ' + out);
  fs.cpSync(APP, out, { recursive: true, filter: (f) => !/^personal([\\/]|$)/.test(path.relative(APP, f)) && !/^personal\.example([\\/]|$)/.test(path.relative(APP, f)) });
  fs.cpSync(path.join(APP, 'personal.example'), path.join(out, 'personal'), { recursive: true, filter: (f) => !f.endsWith('.md') }); fs.cpSync(path.join(from, 'personal'), path.join(out, 'personal'), { recursive: true });
  if (!sheet) {
    fs.writeFileSync(path.join(out, 'demo-data.js'), 'window.ARNAK_DEMO=' + fs.readFileSync(path.join(from, 'sheet.json'), 'utf8').trim() + ';\n' + (plain ? 'window.ARNAK_DEMO.plain=true;\n' : '')); fs.copyFileSync(path.join(HERE, 'connector.js'), path.join(out, 'demo-connector.js')); fs.rmSync(path.join(out, 'platform'), { recursive: true });
    const f = path.join(out, 'index.html'), s = fs.readFileSync(f, 'utf8'), tag = '<script src="platform/claude/connector.js"></script>'; if (s.split(tag).length !== 2) throw new Error('index.html: the connector was not found'); fs.writeFileSync(f, s.replace(tag, '<script src="demo-data.js"></script>\n<script src="demo-connector.js"></script>'));
  }
  return path.join(out, 'index.html');
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) { const a = process.argv.slice(2).filter((x) => !x.startsWith('--')); if (a.length !== 2) { console.error('Usage: node demo/build.mjs us OUTPUT_FOLDER [--sheet] [--plain]'); process.exitCode = 1; } else console.log('Open ' + pack(a[0], path.resolve(a[1]), { sheet: process.argv.includes('--sheet'), plain: process.argv.includes('--plain') }) + '\nThis is a demo with an invented person, Riley Bennett. It is not an installation: to set up an Arnak for someone, follow docs/agent/install.md'); }
