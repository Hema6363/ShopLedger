const fs = require('fs');
const path = require('path');
const modules = ['config', ...fs.readdirSync('src/lib').filter(f => f.endsWith('.js')).map(f => 'lib/' + f.slice(0, -3))];
const factories = modules.map(id => {
  const file = id === 'config' ? 'src/config.js' : 'src/' + id + '.js';
  return JSON.stringify(id) + ': function(module, exports, require) {\n' + fs.readFileSync(file, 'utf8') + '\n}';
}).join(',\n');
const assets = {};
for (const file of ['index.html', 'css/style.css', 'js/app.js']) {
  assets[file === 'index.html' ? '/' : '/' + file] = fs.readFileSync('public/' + file, 'utf8');
}
const bootstrap = `
const factories = {${factories}};
const cache = {};
function load(id) {
  if (cache[id]) return cache[id].exports;
  if (!factories[id]) throw new Error('Unknown module ' + id);
  const module = cache[id] = { exports: {} };
  const localRequire = spec => {
    const parts = id.split('/').slice(0, -1);
    for (const part of spec.split('/')) {
      if (part === '..') parts.pop();
      else if (part !== '.') parts.push(part);
    }
    return load(parts.join('/'));
  };
  factories[id](module, module.exports, localRequire);
  return module.exports;
}
const assets = ${JSON.stringify(assets)};
`;
fs.mkdirSync('dist/server', { recursive: true });
fs.writeFileSync('dist/server/index.js', bootstrap + fs.readFileSync('src/worker.js', 'utf8'));
console.log('Built Worker with ' + modules.length + ' modules and ' + Object.keys(assets).length + ' assets');
