// Regressões das Server Actions com banco simulado: não altera cadastros reais.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(file, dependencies = {}) {
	const exports = {};
	const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText;
	vm.runInNewContext(code, { exports, URLSearchParams, require(name) {
		assert.ok(name in dependencies, `Dependencia inesperada: ${name}`);
		return dependencies[name];
	} });
	return exports;
}
const validation = load('lib/cadastros-validacao.ts');
for (const value of ['', '0', '-1', '1.5', '1e2', '0x10', 'Infinity', '9007199254740992']) assert.ok(Number.isNaN(validation.parseCadastroId(value)), value);
assert.equal(validation.parseCadastroId('12'), 12);
for (const value of ['1e2', 'Infinity', '-1', '0x10', '1..00', '1,234', '1.234', '1000000000000']) assert.ok(Number.isNaN(validation.parseCadastroDecimal(value)), value);
assert.equal(validation.parseCadastroDecimal('1.234,56'), 1234.56);
assert.equal(validation.parseCadastroDecimal('12.34'), 12.34);
assert.equal(validation.parseCadastroDecimal('12,34'), 12.34);
assert.equal(validation.parseCadastroDecimal('33.3333', 4), 33.3333);
for (const value of ['2026-02-30', '2025-02-29', '2026-13-01', '0000-01-01', '2026-1-1']) assert.equal(validation.isValidCalendarDate(value), false, value);
assert.equal(validation.isValidCalendarDate('2024-02-29'), true);
for (const value of ['teste', 'a@@b.com', 'a@b', 'a b@c.com', 'a@b..com']) assert.equal(validation.isValidEmail(value), false, value);
assert.equal(validation.isValidEmail('teste+cadastro@example.com.br'), true);
assert.equal(validation.isValidCpf('529.982.247-25'), true);
for (const value of ['11111111111', '12345678901', '52998224724']) assert.equal(validation.isValidCpf(value), false);

let writes = [];
const db = {
	executeQuery: async (sql, values) => { writes.push({ sql, values }); return { error: null }; },
	queryMaybeSingle: async () => ({ data: null, error: null }),
	queryRows: async () => ({ data: [{ total: 0 }], error: null }),
	db: { connect: async () => ({
		query: async (sql, values) => { writes.push({ sql, values }); return { rows: [{ codcondicao_pagamento: 1 }] }; },
		release() {},
	}) },
};
const dependencies = {
	'@/lib/cadastros-validacao': validation,
	'@/lib/fornecedores-validacao': load('lib/fornecedores-validacao.ts'),
	'@/lib/compras-calculos': load('lib/compras-calculos.ts'),
	'@/lib/database/db': db,
	'next/cache': { revalidatePath() {} },
	'next/navigation': { redirect(url) { throw Object.assign(new Error('redirect'), { url }); } },
};
const modules = {};
for (const name of ['clientes', 'fornecedores', 'funcionarios', 'localidades', 'produtos-servicos', 'produtos-servicos/marcas', 'produtos-servicos/unidades-medida', 'formas-pagamento', 'funcoes-funcionarios', 'contas-pagar', 'condicoes-pagamento']) {
	modules[name] = load(`app/cadastro/${name}/actions.ts`, dependencies);
}
async function invoke(action, values) {
	writes = [];
	const form = new FormData();
	for (const [key, value] of Object.entries(values)) for (const item of Array.isArray(value) ? value : [value]) form.append(key, item);
	try { await action(form); assert.fail('Redirect esperado'); }
	catch (error) { if (!error.url) throw error; return new URL(error.url, 'http://localhost').searchParams; }
}
async function rejects(action, values, pattern) {
	const result = await invoke(action, values);
	assert.ok(result.has('error'), JSON.stringify(values));
	if (pattern) assert.match(result.get('error'), pattern);
	assert.equal(writes.length, 0, 'Dados invalidos nao devem chegar ao banco');
}
async function accepts(action, values) {
	const result = await invoke(action, values);
	assert.ok(result.has('success'), result.get('error'));
	assert.ok(writes.length > 0);
}
// Identificadores ausentes não podem fazer uma edição virar inclusão.
for (const actions of Object.values(modules)) for (const [name, action] of Object.entries(actions)) {
	if (/^(update|delete)/.test(name)) await rejects(action, {});
}
const person = { tipo: 'FISICA', cliente: 'Cliente teste', fornecedor: 'Fornecedor teste', funcionario: 'Funcionario teste', endereco: 'Rua de teste', numero: '12', bairro: 'Centro', cep: '12345678', codcidade: '1', telefone: '11999999999', email: 'teste@example.com', cpf: '52998224725', cpf_cnpj: '52998224725', codfuncao_funcionario: '1', data_admissao: '2026-01-01', data_nascimento: '1990-01-01' };
for (const [module, name] of [['clientes', 'createClienteAction'], ['fornecedores', 'createFornecedorAction'], ['funcionarios', 'createFuncionarioAction']]) {
	const action = modules[module][name];
	await accepts(action, person);
	await rejects(action, { ...person, email: 'abcde' }, /mail/);
	await rejects(action, { ...person, codcidade: '-1' }, /cidade/);
	await rejects(action, { ...person, ativo: 'X' }, /ativo|status/i);
}
await rejects(modules.fornecedores.createFornecedorAction, { ...person, cpf_cnpj: '12345678901' }, /CPF/);
for (const [module, name, field] of [['clientes', 'createClienteAction', 'cpf_cnpj'], ['funcionarios', 'createFuncionarioAction', 'cpf']]) {
	await accepts(modules[module][name], { ...person, tipo: 'JURIDICA', [field]: '12.ABC.345/01DE-35' });
	await rejects(modules[module][name], { ...person, tipo: 'JURIDICA', [field]: '12.ABC.345/01DE-36' }, /CNPJ/);
}
await rejects(modules.clientes.createClienteAction, { ...person, estado_civil: 'INVALIDO' }, /Estado civil/);
await rejects(modules.clientes.createClienteAction, { ...person, data_nascimento: '1990-02-30' }, /15|nascimento/i);
await rejects(modules.funcionarios.createFuncionarioAction, { ...person, data_admissao: '2026-02-30' }, /admissao/);
await rejects(modules.funcionarios.createFuncionarioAction, { ...person, data_nascimento: '2027-01-01' }, /Nascimento/);
await rejects(modules.funcionarios.createFuncionarioAction, { ...person, salario_base: 'Infinity' }, /Salario/);
await rejects(modules.fornecedores.createFornecedorAction, { ...person, numero: '12abc' }, /Numero/);
const product = { produto: 'Produto teste', valor: '12,34', quantidade_estoque: '1,25', preco_custo: '10,00', valor_desconto: '0,00' };
await accepts(modules['produtos-servicos'].createProdutoAction, product);
for (const override of [{ quantidade_estoque: '1.234' }, { quantidade_estoque: 'Infinity' }, { valor: '1e2' }, { codcategoria: '-1' }, { valor_desconto: '20' }]) await rejects(modules['produtos-servicos'].createProdutoAction, { ...product, ...override });
await accepts(modules['produtos-servicos'].createServicoAction, { servico: 'Servico teste', valor: '25', duracao_minutos: '30' });
await rejects(modules['produtos-servicos'].createServicoAction, { servico: 'Servico teste', valor: '25', duracao_minutos: '1.5' }, /duracao/);
const account = { conta_pagar: 'Conta teste', codfornecedor: '1', data_emissao: '2026-01-01', data_vencimento: '2026-02-01', valor: '12.34' };
await accepts(modules['contas-pagar'].createContaPagarAction, account);
assert.equal(writes[0].values[7], 12.34, 'Ponto decimal nao pode transformar 12.34 em 1234');
await rejects(modules['contas-pagar'].createContaPagarAction, { ...account, data_vencimento: '2026-02-30' }, /vencimento/);
await rejects(modules['contas-pagar'].createContaPagarAction, { ...account, data_vencimento: '2025-01-01' }, /anteriores/);
await rejects(modules['contas-pagar'].createContaPagarAction, { ...account, valor: 'Infinity' }, /Valor/);
const condition = { condicao_pagamento: 'Condicao teste', parcela_numero: ['1', '2', '3'], parcela_dias_vencimento: ['0', '30', '60'], parcela_codforma_pagamento: ['1', '1', '1'], parcela_percentual: ['33.3333', '33.3333', '33.3334'] };
await accepts(modules['condicoes-pagamento'].createCondicaoPagamentoAction, condition);
await rejects(modules['condicoes-pagamento'].createCondicaoPagamentoAction, { ...condition, parcela_percentual: ['33.33', '33.33', '33.33'] }, /100/);
await rejects(modules['condicoes-pagamento'].createCondicaoPagamentoAction, { ...condition, parcela_dias_vencimento: ['', '30', '60'] });
await rejects(modules['condicoes-pagamento'].createCondicaoPagamentoAction, { ...condition, juro: '1e2' });
await rejects(modules.localidades.createEstadoAction, { uf: '12', estado: 'Estado teste', codpais: '1' }, /UF/);
await rejects(modules.localidades.createPaisAction, { pais: 'Brasil', sigla: 'BR', ddi: 'abc', moeda: 'BRL' }, /DDI/);
await accepts(modules.localidades.createPaisAction, { pais: 'Brasil', sigla: 'BR', ddi: '+55', moeda: 'BRL' });
console.log('OK: revisao de validacoes em 11 modulos; documentos, e-mails, datas, IDs, decimais, percentuais e status.');
