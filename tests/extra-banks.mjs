// Offline contract test. No installed SDK, real environment or browser required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = path => readFileSync(new URL('../bank-extension/extra-banks/' + path, import.meta.url), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const tools = {}, env = {}, companies = {};
const ids = 'leumi mizrahi discount mercantile max visaCal beinleumi otsarHahayal massad yahav'.split(' ');
for (const id of ids) companies[id] = id;
let calls = 0, current, fail = false;
const context = {
  process: { env, platform: 'darwin' }, fs: { existsSync: () => true },
  McpServer: class { registerTool(name, config, fn) { tools[name] = fn } connect() {} },
  StdioServerTransport: class {}, CompanyTypes: companies,
  z: { enum(keys) { assert.deepEqual([...keys], ids); return this }, string(){return this},
    regex(){return this}, optional(){return this}, describe(){} },
  createScraper(opts) {
    calls++;
    assert.equal(opts.companyId, current);
    return { scrape(login) {
      const keys = ['discount','mercantile'].includes(current) ? ['id','password','num']
        : current === 'yahav' ? ['username','nationalID','password'] : ['username','password'];
      assert.deepEqual(Object.keys(login), keys);
      for (const key of keys) assert.equal(login[key], 'fake-' + (current+'_'+key).toLowerCase());
      if (fail) throw Error('private login detail');
      return {success:true, accounts:[{accountNumber:'123456789',balance:0,
        txns:[{description:login.password+' 123456789',chargedAmount:-10}]}]};
    }};
  }
};
await vm.runInNewContext('(async()=>{\n'+read('server/index.js').replace(/^import .*$/gm,'')+'\n})()', context);
assert.deepEqual(Object.keys(tools), manifest.tools.map(t=>t.name));
const call = async (key, args) => JSON.parse((await tools[key](args)).content[0].text);
const fetch = () => call('fetch-extra-transactions',{account:current});
for (current of ids) {
  assert.equal((await fetch()).error,'NOT_SET_UP');
  const before = calls;
  for (const [key, value] of Object.entries(manifest.server.mcp_config.env)) {
    if (!key.startsWith('EXTRA_'+current.toUpperCase()+'_')) continue;
    const field = value.match(/^\$\{user_config\.(\w+)\}$/)[1];
    assert.equal(manifest.user_config[field].sensitive,true);
    if (!key.endsWith('_PASSWORD')) env[key] = 'fake-'+field;
  }
  assert.equal((await fetch()).error,'NOT_SET_UP');
  assert.equal(calls,before);
  env['EXTRA_'+current.toUpperCase()+'_PASSWORD']='fake-'+current.toLowerCase()+'_password';
  const list = await call('list-extra-accounts');
  assert.equal(list[current].ready,true);
  assert.doesNotMatch(JSON.stringify(list),/fake-/);
  const result = await fetch();
  assert.equal(result.accounts[0].balance,0);
  assert.equal(result.accounts[0].account,'••6789');
  assert.doesNotMatch(JSON.stringify(result),/fake-|123456789/);
}
assert.equal(calls,10);
current='max'; fail=true;
const error = await fetch();
assert.equal(error.error,'SCRAPER_ERROR');
assert.doesNotMatch(JSON.stringify(error),/private login detail/);
console.log('Passed 10 offline provider contracts');
