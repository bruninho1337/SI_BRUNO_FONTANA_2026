# Revisão de validações dos cadastros — 14/11/2026

Revisados os formulários e as Server Actions de clientes, fornecedores, funcionários, localidades, produtos/serviços/categorias, marcas, unidades, funções, formas e condições de pagamento, contas a pagar e compras. As alterações desta revisão não modificam registros existentes no banco.

## Falhas corrigidas

| Área | Falha encontrada | Correção |
| --- | --- | --- |
| Fornecedores | CPF de pessoa física era conferido apenas pelo tamanho | Dígitos verificadores no formulário e servidor |
| Clientes e funcionários | CNPJ restrito ao formato numérico; clientes rejeitavam a barra da máscara | Mesma validação e máscara de CNPJ numérico/alfanumérico usada em fornecedores |
| Clientes, fornecedores e funcionários | E-mail conferido somente pelo tamanho no servidor | Formato de e-mail e limites de tamanho; mantém a opcionalidade existente |
| Clientes e funcionários | Datas como 30/02 podiam ser normalizadas pelo JavaScript | Validação estrita do calendário; nascimento anterior à admissão |
| Contas a pagar | Datas inválidas e vencimento/pagamento anteriores à emissão | Validação do calendário e da sequência das datas |
| Contas a pagar e funcionários | Remoção do ponto podia transformar `12.34` em `1234` | Leitura de ponto ou vírgula decimal sem multiplicar o valor |
| Campos numéricos dos cadastros | Notação científica, infinito ou precisão indevida podiam passar | Conversão estrita, finitude e limites de precisão |
| Serviços | Duração fracionada podia chegar ao banco | Minutos inteiros positivos dentro do limite da coluna |
| Condições de pagamento | Soma próxima de 100% era aceita, mas rejeitada nas compras | Soma exata de 100%, preservando até quatro casas nos percentuais |
| Edição, exclusão e seleções | Código vazio virava zero; códigos negativos ou fracionados eram aceitos | Identificadores inteiros positivos e seguros; edição sem ID não vira inclusão |
| Clientes, fornecedores, produtos, serviços, categorias, localidades e condições | Status ativo sem conferência no servidor | Valores permitidos S/N |
| Clientes | Estado civil sem conferência no servidor | Mesmas opções utilizadas no formulário |
| Fornecedores e funcionários | Letras no número do endereço eram removidas silenciosamente | Rejeição do valor inválido, conforme a regra numérica já usada no formulário |
| Localidades | UF numérica e DDI textual eram aceitos | UF com duas letras e DDI numérico com prefixo + opcional |

Compras já possuem validações de documentos da nota, quantidades, valores, descontos, datas, produtos duplicados e total das parcelas. Os testes existentes foram mantidos e executados junto com os novos.

## Verificação e limites

- `scripts/test-cadastros-validacao.mjs`: entradas válidas e inválidas nas ações de 11 módulos, com banco simulado, incluindo prova de que entradas rejeitadas não chegam à gravação.
- Testes existentes de compras e fornecedores, verificação de tipos e lint.
- A revisão não equivale a testar manualmente cada interação no navegador.
- CPF/CNPJ são conferidos matematicamente, sem consulta de existência ou situação cadastral na Receita. E-mail, CEP e telefone não têm confirmação externa de existência.
- RG e inscrição estadual continuam com validações de formato/tamanho; dígitos verificadores por UF exigem regras específicas e não foram implementados nesta revisão.
- Não foi alterada a regra de obrigatoriedade dos documentos opcionais nem a política de pagamentos parciais/status das contas.
