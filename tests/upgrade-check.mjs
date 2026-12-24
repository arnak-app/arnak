import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assess } from '../tools/upgrade-check.mjs';

const root = mkdtempSync(join(tmpdir(), 'arnak-test-'));
function fixture(name, files) {
  const dir = join(root,name);
  mkdirSync(dir);
  for (const [file, value] of Object.entries(files)) writeFileSync(join(dir,file),value);
  return dir;
}
try {
  const old = {'index.html':'old','personal.example.js':'template','theme.css':'old','removed.js':'v1'};
  const base = fixture('base', old);
  const next = fixture('next', {'index.html':'new','personal.example.js':'template','theme.css':'old','settings.js':'new'});
  assert.deepEqual(assess(next), [['CREATE PRIVATE SETTINGS','personal.js']]);
  const clean = fixture('clean', {...old,'personal.js':'throw Error()'});
  assert.deepEqual(assess(next,clean,base).map(r=>r[0]),
    ['UPSTREAM','KEEP PRIVATE','UPSTREAM REMOVAL','UPSTREAM']);
  const custom = fixture('custom', {...old,'personal.js':'private','index.html':'edited','theme.css':'edited','extra.js':'mine'});
  assert.deepEqual(Object.fromEntries(assess(next,custom,base).map(([s,n])=>[n,s])), {
    'extra.js':'LOCAL CHANGE','index.html':'CONFLICT','personal.js':'KEEP PRIVATE',
    'removed.js':'UPSTREAM REMOVAL','settings.js':'UPSTREAM','theme.css':'LOCAL CHANGE'
  });
  assert(assess(next,custom).every(([s])=>['KEEP PRIVATE','UNKNOWN HISTORY','VERIFY ABSENCE'].includes(s)));
  // No map file in the customized installation, and Summary moved inside another page.
  const original = fixture('original', {...old,'globe.js':'old map'});
  const moved = fixture('moved', {...old,'index.html':'summary under another tab'});
  const release = fixture('release', {...old,'index.html':'stock navigation','globe.js':'new map'});
  assert(assess(release,moved,original).some(([s,n])=>s==='KEEP REMOVED' && n==='globe.js'));
  assert(assess(release,moved).some(([s,n])=>s==='VERIFY ABSENCE' && n==='globe.js'));
  assert(assess(release,moved,original).some(([s,n])=>s==='CONFLICT' && n==='index.html'));
  assert.equal(readFileSync(join(moved,'index.html'),'utf8'),'summary under another tab');
  assert.equal(readFileSync(join(custom,'personal.js'),'utf8'),'private');
  assert.throws(()=>assess(custom));
  assert.throws(()=>assess(next,next));
  assert.throws(()=>assess(root));
  console.log('Fresh, standard, customized, unknown and invalid inventories passed.');
} finally {
  rmSync(root,{recursive:true,force:true});
}
