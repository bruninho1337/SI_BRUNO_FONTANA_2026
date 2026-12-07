import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(path, dependencies = {}) {
	const exports = {};
	const code = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText;
	vm.runInNewContext(code, { exports, require: (name) => {
		assert.ok(name in dependencies, name);
		return dependencies[name];
	}, URLSearchParams });
	return exports;
}

const validation = load('lib/fornecedores-validacao.ts');
for (const value of ['11222333000181', '11.222.333/0001-81', '12.ABC.345/01DE-35', '12.abc.345/01de-35']) {
	assert.equal(validation.isValidCnpj(value), true, value);
}
for (const value of ['', '12345678901234', '11222333000180', '11222333000191', '00000000000000', '11111111111111', '12.ABC.345/01DE-36', '11!222333000181', '12345678901']) {
	assert.equal(validation.isValidCnpj(value), false, value);
}
for (const value of ['i', 'is', 'ise', 'isen', 'isent', 'isento']) {
	assert.equal(validation.formatSupplierRegistration(value), value.toUpperCase());
}
assert.equal(validation.formatSupplierRegistration('123.456.789'), '123456789');
assert.equal(validation.formatSupplierCnpj('12abc34501de35'), '12.ABC.345/01DE-35');

const writes = [];
const actions = load('app/cadastro/fornecedores/actions.ts', {
	'@/lib/cadastros-validacao': load('lib/cadastros-validacao.ts'),
	'@/lib/fornecedores-validacao': validation,
	'@/lib/database/db': { executeQuery: async (sql, values) => { writes.push({ sql, values }); return { error: null }; } },
	'next/cache': { revalidatePath() {} },
	'next/navigation': { redirect(url) { throw Object.assign(new Error('redirect'), { url }); } },
});
async function submit(overrides = {}, update = false) {
	const form = new FormData();
	const values = { tipo: 'JURIDICA', fornecedor: 'Fornecedor teste', endereco: 'Rua de teste', numero: '10', bairro: 'Centro', cep: '12345678', codcidade: '1', telefone: '11999999999', email: 'teste@example.com', cpf_cnpj: '11.222.333/0001-81', rg_inscricao_estadual: 'isento', codfornecedor: '1', ...overrides };
	for (const [key, value] of Object.entries(values)) form.set(key, value);
	try { await (update ? actions.updateFornecedorAction : actions.createFornecedorAction)(form); assert.fail('Expected redirect'); }
	catch (error) { if (!error.url) throw error; return new URL(error.url, 'http://localhost').searchParams; }
}
for (const update of [false, true]) {
	const before = writes.length;
	assert.ok((await submit({ cpf_cnpj: '12345678901234' }, update)).has('error'));
	assert.equal(writes.length, before);
	assert.ok((await submit({}, update)).has('success'));
	assert.ok(writes.at(-1).values.includes('ISENTO'));
	assert.ok(writes.at(-1).values.includes('11222333000181'));
}
assert.ok((await submit({ cpf_cnpj: '12.abc.345/01de-35' })).has('success'));
assert.ok(writes.at(-1).values.includes('12ABC34501DE35'));
assert.ok((await submit({ rg_inscricao_estadual: 'ISENT' })).has('error'));
assert.ok((await submit({ tipo: 'FISICA', cpf_cnpj: '12345678901', rg_inscricao_estadual: 'ISENTO' })).has('error'));
assert.ok((await submit({ cpf_cnpj: '', rg_inscricao_estadual: '' })).has('success'));
console.log('OK: CNPJ, ISENTO, criacao e edicao; nenhuma escrita em banco real.');
