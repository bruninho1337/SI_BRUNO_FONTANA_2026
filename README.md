# Desenvolvimento de Sistemas

Projeto de Desenvolvimento de Sistemas para a gestão de uma barbearia (Barber Chaplin). A aplicação reúne os cadastros de clientes, funcionários, fornecedores, produtos e serviços. Ao confirmar uma compra, o sistema atualiza o estoque e gera as parcelas em contas a pagar.

## Como executar

Para o primeiro acesso, prepare o ambiente com Node.js (versão 24 recomendada), npm e PostgreSQL. Os comandos abaixo usam o cliente `psql` do PostgreSQL.

### 1. Baixe o projeto e instale as dependências

```sh
git clone https://github.com/bruninho1337/barbearia.git
cd barbearia
npm ci
```

Se você já tem o projeto, abra o terminal na pasta que contém o `package.json` e execute apenas `npm ci` nesta etapa.

### 2. Prepare o banco de dados

Com o PostgreSQL em execução, crie um banco vazio chamado `barbearia`. Na raiz do projeto, execute os comandos abaixo. O exemplo usa o usuário local `postgres`.

```sh
psql -h localhost -U postgres -d postgres -c "CREATE DATABASE barbearia"
psql -h localhost -U postgres -d barbearia -v ON_ERROR_STOP=1 -f database/00_schema_local_postgres.sql -f database/compras_financeiro.sql
```

O primeiro arquivo SQL cria as tabelas da aplicação. O segundo vincula as parcelas das compras às contas a pagar. Se preferir usar o pgAdmin, crie o banco pela interface e execute os dois arquivos nessa mesma ordem, conectado ao banco `barbearia`.

### 3. Configure a conexão

Crie o arquivo `.env.local` ao lado do `package.json` e substitua `SUA_SENHA` pela senha do seu usuário do PostgreSQL. Ajuste o usuário e a porta se forem diferentes na sua instalação.

```dotenv
DATABASE_URL="postgresql://postgres:SUA_SENHA@localhost:5432/barbearia"
```

### 4. Inicie a aplicação

```sh
npm run dev
```

Abra o painel da barbearia em [http://localhost:3000](http://localhost:3000). Se a porta 3000 estiver ocupada, use o endereço exibido no terminal. Nas próximas vezes, com o PostgreSQL em execução, basta rodar `npm run dev` na pasta do projeto.

## Funcionalidades

| Módulo | O que você pode fazer |
| --- | --- |
| Cadastros | Manter clientes, fornecedores, funcionários e suas funções, além de países, estados e cidades. |
| Produtos e serviços | Organizar o catálogo por categoria, cadastrar marcas e unidades de medida e consultar o saldo em estoque. |
| Compras | Registrar notas de fornecedores, distribuir frete e outras despesas entre os itens e cancelar compras. |
| Financeiro | Definir formas e condições de pagamento e acompanhar as contas a pagar. |
| Painel | Consultar compras recentes, produtos sem estoque e contas próximas do vencimento ou vencidas. |

## Tecnologias

A aplicação usa Next.js 16.4.5 com React e TypeScript, Tailwind CSS na interface e PostgreSQL para armazenar os dados.
