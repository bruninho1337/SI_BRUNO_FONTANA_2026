"use server";

import { parseCadastroId, parseCadastroDecimal } from "@/lib/cadastros-validacao";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { executeQuery } from "@/lib/database/db";

const PRODUTOS_PATH = "/cadastro/produtos-servicos/produtos";
const SERVICOS_PATH = "/cadastro/produtos-servicos/servicos";
const CATEGORIAS_PATH = "/cadastro/produtos-servicos/categorias";

function buildRedirect(path: string, type: "success" | "error", message: string) {
	const params = new URLSearchParams({
		[type]: message,
	});

	const separator = path.includes("?") ? "&" : "?";

	return `${path}${separator}${params.toString()}`;
}

function getText(formData: FormData, name: string) {
	return String(formData.get(name) ?? "").trim();
}
function getErrorPath(formData: FormData, fallbackPath: string) {
	const path = getText(formData, "_form_error_url");

	return path === fallbackPath || path.startsWith(`${fallbackPath}?`) ? path : fallbackPath;
}

function isLengthBetween(value: string, min: number, max: number) {
	return value.length >= min && value.length <= max;
}

export async function createProdutoAction(formData: FormData) {
	return saveProduto(formData);
}

export async function updateProdutoAction(formData: FormData) {
	const codproduto = parseCadastroId(getText(formData, "codproduto"));

	if (Number.isNaN(codproduto)) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Produto invalido para edicao."));
	}

	return saveProduto(formData, codproduto);
}

export async function deleteProdutoAction(formData: FormData) {
	const codproduto = parseCadastroId(getText(formData, "codproduto"));

	if (Number.isNaN(codproduto)) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Produto invalido para exclusao."));
	}

	const { error } = await executeQuery("delete from public.produtos where codproduto = $1", [codproduto]);

	if (error) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", error.message));
	}

	revalidatePath(PRODUTOS_PATH);
	redirect(buildRedirect(PRODUTOS_PATH, "success", "Produto excluido com sucesso."));
}

async function saveProduto(formData: FormData, codproduto?: number) {
	const produto = getText(formData, "produto");
	const codcategoriaValue = getText(formData, "codcategoria");
	const codmarcaValue = getText(formData, "codmarca");
	const codunidadeMedidaValue = getText(formData, "codunidade_medida");
	if ([codcategoriaValue, codmarcaValue, codunidadeMedidaValue].some((value) => value && Number.isNaN(parseCadastroId(value)))) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Selecione categoria, marca e unidade de medida validas."));
	}
	const valor = parseCadastroDecimal(formData.get("valor"));
	const precoCusto = codproduto ? 0 : parseCadastroDecimal(formData.get("preco_custo"));
	const quantidadeEstoque = codproduto ? 0 : parseCadastroDecimal(formData.get("quantidade_estoque"));
	const valorDesconto = parseCadastroDecimal(formData.get("valor_desconto"));
	const ativo = getText(formData, "ativo").toUpperCase() || "S";

	if (!["S", "N"].includes(ativo)) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Status ativo invalido."));
	}

	if (!isLengthBetween(produto, 2, 80)) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Produto deve ter entre 2 e 80 caracteres."));
	}

	if (Number.isNaN(valor) || valor < 0) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Informe um valor valido para o produto."));
	}

	if (Number.isNaN(precoCusto) || precoCusto < 0) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Informe um preco de custo valido para o produto."));
	}

	if (Number.isNaN(quantidadeEstoque) || quantidadeEstoque < 0) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "Informe uma quantidade em estoque valida."));
	}

	if (Number.isNaN(valorDesconto) || valorDesconto < 0 || valorDesconto > valor) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", "O desconto do produto precisa estar entre 0 e o valor informado."));
	}

	const { error } = codproduto
		? await executeQuery(
				`update public.produtos
					set produto = $1, codcategoria = $2, codmarca = $3, codunidade_medida = $4,
						valor = $5, valor_desconto = $6, ativo = $7
					where codproduto = $8`,
				[
					produto,
					codcategoriaValue ? parseCadastroId(codcategoriaValue) : null,
					codmarcaValue ? parseCadastroId(codmarcaValue) : null,
					codunidadeMedidaValue ? parseCadastroId(codunidadeMedidaValue) : null,
					valor,
					valorDesconto,
					ativo,
					codproduto,
				]
			)
		: await executeQuery(
				`insert into public.produtos (
					produto, codcategoria, codmarca, codunidade_medida, valor, preco_custo, quantidade_estoque,
					valor_desconto, ativo
				) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
				[
					produto,
					codcategoriaValue ? parseCadastroId(codcategoriaValue) : null,
					codmarcaValue ? parseCadastroId(codmarcaValue) : null,
					codunidadeMedidaValue ? parseCadastroId(codunidadeMedidaValue) : null,
					valor,
					precoCusto,
					quantidadeEstoque,
					valorDesconto,
					ativo,
				]
			);

	if (error) {
		redirect(buildRedirect(getErrorPath(formData, PRODUTOS_PATH), "error", error.message));
	}

	revalidatePath(PRODUTOS_PATH);
	redirect(buildRedirect(PRODUTOS_PATH, "success", codproduto ? "Produto atualizado com sucesso." : "Produto salvo com sucesso."));
}

export async function createServicoAction(formData: FormData) {
	return saveServico(formData);
}

export async function updateServicoAction(formData: FormData) {
	const codservico = parseCadastroId(getText(formData, "codservico"));

	if (Number.isNaN(codservico)) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Servico invalido para edicao."));
	}

	return saveServico(formData, codservico);
}

export async function deleteServicoAction(formData: FormData) {
	const codservico = parseCadastroId(getText(formData, "codservico"));

	if (Number.isNaN(codservico)) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Servico invalido para exclusao."));
	}

	const { error } = await executeQuery("delete from public.servicos where codservico = $1", [codservico]);

	if (error) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", error.message));
	}

	revalidatePath(SERVICOS_PATH);
	redirect(buildRedirect(SERVICOS_PATH, "success", "Servico excluido com sucesso."));
}

async function saveServico(formData: FormData, codservico?: number) {
	const servico = getText(formData, "servico");
	if (getText(formData, "codcategoria") && Number.isNaN(parseCadastroId(getText(formData, "codcategoria")))) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Selecione uma categoria valida."));
	}
	const codcategoriaValue = getText(formData, "codcategoria");
	const duracaoMinutos = parseCadastroId(getText(formData, "duracao_minutos"));
	const valor = parseCadastroDecimal(formData.get("valor"));
	const valorDesconto = parseCadastroDecimal(formData.get("valor_desconto"));
	const ativo = getText(formData, "ativo").toUpperCase() || "S";

	if (!["S", "N"].includes(ativo)) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Status ativo invalido."));
	}

	if (!isLengthBetween(servico, 2, 80)) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Servico deve ter entre 2 e 80 caracteres."));
	}

	if (Number.isNaN(duracaoMinutos) || duracaoMinutos > 2147483647) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Informe uma duracao valida em minutos."));
	}

	if (Number.isNaN(valor) || valor < 0) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "Informe um valor valido para o servico."));
	}

	if (Number.isNaN(valorDesconto) || valorDesconto < 0 || valorDesconto > valor) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", "O desconto do servico precisa estar entre 0 e o valor informado."));
	}

	const { error } = codservico
		? await executeQuery(
					`update public.servicos
					set servico = $1, codcategoria = $2, duracao_minutos = $3, valor = $4,
						valor_desconto = $5, ativo = $6
					where codservico = $7`,
					[
						servico,
						codcategoriaValue ? parseCadastroId(codcategoriaValue) : null,
						duracaoMinutos,
						valor,
						valorDesconto,
						ativo,
						codservico,
					]
				)
		: await executeQuery(
					`insert into public.servicos (
						servico, codcategoria, duracao_minutos, valor, valor_desconto, ativo
					) values ($1, $2, $3, $4, $5, $6)`,
					[
						servico,
						codcategoriaValue ? parseCadastroId(codcategoriaValue) : null,
						duracaoMinutos,
						valor,
						valorDesconto,
						ativo,
					]
				);

	if (error) {
		redirect(buildRedirect(getErrorPath(formData, SERVICOS_PATH), "error", error.message));
	}

	revalidatePath(SERVICOS_PATH);
	redirect(buildRedirect(SERVICOS_PATH, "success", codservico ? "Servico atualizado com sucesso." : "Servico salvo com sucesso."));
}

export async function createCategoriaAction(formData: FormData) {
	return saveCategoria(formData);
}

export async function updateCategoriaAction(formData: FormData) {
	const codcategoria = parseCadastroId(getText(formData, "codcategoria"));

	if (Number.isNaN(codcategoria)) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", "Categoria invalida para edicao."));
	}

	return saveCategoria(formData, codcategoria);
}

export async function deleteCategoriaAction(formData: FormData) {
	const codcategoria = parseCadastroId(getText(formData, "codcategoria"));

	if (Number.isNaN(codcategoria)) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", "Categoria invalida para exclusao."));
	}

	const { error } = await executeQuery("delete from public.categorias where codcategoria = $1", [codcategoria]);

	if (error) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", error.message));
	}

	revalidatePath(CATEGORIAS_PATH);
	revalidatePath(PRODUTOS_PATH);
	revalidatePath(SERVICOS_PATH);
	redirect(buildRedirect(CATEGORIAS_PATH, "success", "Categoria excluida com sucesso."));
}

async function saveCategoria(formData: FormData, codcategoria?: number) {
	const categoria = getText(formData, "categoria");
	const descricao = getText(formData, "descricao");
	const tipo = getText(formData, "tipo").toUpperCase();
	const ativo = getText(formData, "ativo").toUpperCase() || "S";

	if (!["S", "N"].includes(ativo)) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", "Status ativo invalido."));
	}

	if (!isLengthBetween(categoria, 2, 50)) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", "Categoria deve ter entre 2 e 50 caracteres."));
	}

	if (!["PRODUTO", "SERVICO"].includes(tipo)) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", "Selecione um tipo valido para a categoria."));
	}

	if (descricao.length > 255) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", "Descricao deve ter no maximo 255 caracteres."));
	}

	const { error } = codcategoria
		? await executeQuery(
				"update public.categorias set categoria = $1, descricao = $2, tipo = $3, ativo = $4 where codcategoria = $5",
				[categoria, descricao || null, tipo, ativo, codcategoria]
			)
		: await executeQuery(
				"insert into public.categorias (categoria, descricao, tipo, ativo) values ($1, $2, $3, $4)",
				[categoria, descricao || null, tipo, ativo]
			);

	if (error) {
		redirect(buildRedirect(getErrorPath(formData, CATEGORIAS_PATH), "error", error.message));
	}

	revalidatePath(CATEGORIAS_PATH);
	revalidatePath(PRODUTOS_PATH);
	revalidatePath(SERVICOS_PATH);
	redirect(buildRedirect(CATEGORIAS_PATH, "success", codcategoria ? "Categoria atualizada com sucesso." : "Categoria salva com sucesso."));
}
