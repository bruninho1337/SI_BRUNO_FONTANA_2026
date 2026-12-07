// Prévia: node scripts/recalcular-rateio-compras.mjs
// Aplicar no banco local: node scripts/recalcular-rateio-compras.mjs --apply
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd());
const url = new URL(process.env.DATABASE_URL);
assert.ok(['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname), 'Permitido somente no banco local.');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
	await client.query('begin');
	await client.query("set local lock_timeout = '5s'");
	await client.query('lock table public.compras, public.compras_itens in share row exclusive mode');
	await client.query(`create temp table rateio_recalculado on commit drop as
		with bases as (
			select ci.*, c.valor_frete + c.valor_seguro + c.outras_despesas as despesas,
				ci.quantidade * ci.valor_unitario - ci.valor_desconto as liquido,
				sum(ci.quantidade * ci.valor_unitario - ci.valor_desconto)
					over (partition by ci.modelo, ci.serie, ci.numero_nota, ci.codfornecedor) as total_liquido
			from public.compras_itens ci join public.compras c using (modelo, serie, numero_nota, codfornecedor)
		)
		select *, case when total_liquido > 0 then despesas * liquido / total_liquido
			when despesas = 0 then 0 else null end as novo_rateio from bases`);
	const invalid = await client.query('select count(*)::int as total from rateio_recalculado where novo_rateio is null or liquido < 0 or quantidade <= 0');
	assert.equal(invalid.rows[0].total, 0, 'Há compras sem base válida para o rateio. Nenhum registro foi alterado.');
	const changes = await client.query(`select modelo, serie, numero_nota, codfornecedor, num_item,
		valor_rateio as rateio_anterior, novo_rateio,
		valor_unitario - valor_desconto / quantidade + coalesce(valor_rateio, 0) / quantidade as custo_anterior,
		valor_unitario - valor_desconto / quantidade + novo_rateio / quantidade as custo_novo
		from rateio_recalculado where valor_rateio is distinct from novo_rateio
		order by modelo, serie, numero_nota, codfornecedor, num_item`);
	console.log(JSON.stringify({ itensRecalculados: changes.rowCount, previa: changes.rows }, null, 2));
	if (process.argv.includes('--apply')) {
		if (changes.rowCount) {
			const backupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'barbearia-rateio-'));
			const backupPath = path.join(backupDir, 'rateios-anteriores.json');
			fs.writeFileSync(backupPath, JSON.stringify(changes.rows, null, 2), { flag: 'wx' });
			console.log(`Copia dos valores anteriores: ${backupPath}`);
		}
		await client.query('alter table public.compras_itens alter column valor_rateio type numeric');
		const result = await client.query(`update public.compras_itens ci set valor_rateio = r.novo_rateio
			from rateio_recalculado r
			where (ci.modelo, ci.serie, ci.numero_nota, ci.codfornecedor, ci.num_item)
				= (r.modelo, r.serie, r.numero_nota, r.codfornecedor, r.num_item)
			and ci.valor_rateio is distinct from r.novo_rateio`);
		assert.equal(result.rowCount, changes.rowCount);
		const verified = await client.query(`select count(*)::int as divergencias from public.compras_itens ci
			join rateio_recalculado r using (modelo, serie, numero_nota, codfornecedor, num_item)
			where ci.valor_rateio is distinct from r.novo_rateio
				or (to_jsonb(ci) - 'valor_rateio') is distinct from
				(to_jsonb(r) - array['valor_rateio', 'novo_rateio', 'despesas', 'liquido', 'total_liquido'])`);
		assert.equal(verified.rows[0].divergencias, 0, 'Falha ao verificar os valores atualizados.');
		await client.query('commit');
		console.log(`Atualizacao confirmada: ${result.rowCount} itens. Somente o rateio foi alterado.`);
	} else {
		await client.query('rollback');
		console.log('Previa concluida; nenhum registro alterado.');
	}
} catch (error) {
	await client.query('rollback');
	throw error;
} finally {
	await client.end();
}
