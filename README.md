# Detetive de Sumiços Domésticos

API + interface web em Node.js para registrar objetos desaparecidos e exibir um mural temático de procurados.

## Como executar

```bash
npm install
npm start
```

Acesse: `http://localhost:3000`

## Endpoints

### `POST /ocorrencias`

Cria ocorrência com validação e idempotência por `objeto + ultimo_local` (ignorando caixa e espaços extras).

Exemplo:

```json
{
  "objeto": "Controle Remoto",
  "ultimo_local": "Sala",
  "reportado_por": "João"
}
```

Regras:
- `objeto` obrigatório
- `ultimo_local` obrigatório
- `reportado_por` opcional (default: `Anônimo`)
- se ocorrência já existir, retorna a existente com `duplicado: true`

### `GET /ocorrencias`

Retorna todas as ocorrências e tenta enriquecer cada uma com `pista_investigativa` usando a API:

`https://phrase-api.vercel.app/api/list/random`

Se a API externa falhar ou exceder timeout, as ocorrências continuam sendo retornadas com pista de contingência e campo `aviso`.

### `PUT /ocorrencias/:id`

Edita uma ocorrência existente.

Regras:
- `objeto` obrigatório
- `ultimo_local` obrigatório
- `reportado_por` opcional (default: `Anônimo`)
- retorna `404` se a ocorrência não existir
- retorna `409` se a edição gerar duplicidade com outra ocorrência (`objeto + ultimo_local`)

### `DELETE /ocorrencias/:id`

Exclui uma ocorrência existente.

Regras:
- retorna `404` se a ocorrência não existir
- retorna mensagem de sucesso quando removida

## UI

- mural em grid responsivo com visual de delegacia/cartaz de procurado
- formulário para registrar ocorrências
- edição e exclusão de cards diretamente no mural
- atualização dinâmica por **polling** a cada 5 segundos
# teste-nexcode
# teste-nexcode
# teste-nexcode
