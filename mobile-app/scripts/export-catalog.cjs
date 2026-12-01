const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const appRoot = path.resolve(__dirname, '..');
const catalogSource = fs.readFileSync(path.join(appRoot, 'src/data/products.ts'), 'utf8');
const output = ts.transpileModule(catalogSource, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const moduleRecord = { exports: {} };
new Function('exports', 'require', 'module', output)(moduleRecord.exports, require, moduleRecord);
const products = moduleRecord.exports.products;
if (!Array.isArray(products) || products.length < 50) throw new Error('Refusing to export an incomplete product catalogue.');
const outputFile = path.join(appRoot, 'functions/src/catalog.json');
fs.writeFileSync(outputFile, `${JSON.stringify(products, null, 2)}\n`);
console.log(`Exported ${products.length} catalogue records to functions/src/catalog.json`);
