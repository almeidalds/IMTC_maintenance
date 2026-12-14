# CTM Brasil — Gestão de Manutenção

Aplicação responsiva em React e TypeScript para acompanhamento e operação das solicitações de manutenção do CTM Brasil, integrada ao Microsoft Dataverse por meio dos serviços gerados para Power Apps Code Apps.

## Executar e validar

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

A identidade institucional e o acesso aos dados dependem do contexto oficial do Power Apps e das permissões do usuário no Dataverse. O aplicativo não usa dados fictícios nem `localStorage` como banco de dados.

## Integração

- `Maintenance Requests`: leitura e atualização operacional das solicitações.
- `Maintenance History`: registro imutável das atividades realizadas no aplicativo.
- `Maintenance Evidences`: consulta, upload, visualização e exclusão das fotografias.
- `systemuser`: validação do usuário conectado pelo `systemUserId` fornecido pelo host ou, quando ele estiver ausente, consulta exata de `azureactivedirectoryobjectid` com o `objectId` do contexto. Os lookups sempre usam o `systemuserid` validado.

Os campos Choice, nomes lógicos, lookups e Entity Set Names são obtidos dos modelos e serviços gerados em `src/generated`. Esses arquivos não devem ser editados manualmente.

## Operações disponíveis

- Iniciar, pendenciar, retomar e concluir um atendimento.
- Atribuir a solicitação ao próprio usuário conectado.
- Adicionar observações internas com autoria e data.
- Vincular solicitações abertas do mesmo quarto e categoria.
- Atualizar a interface e o histórico após cada operação.

## Controles pendentes antes da publicação definitiva

- Criar uma Custom API ou plug-in no Dataverse para executar a atualização da solicitação e a criação do histórico em uma única transação. Nesta versão, as gravações são separadas; uma falha parcial é apresentada como inconsistência, sem repetição automática da alteração original.
- Implementar concorrência otimista atômica no servidor. O cliente compara `versionnumber` após uma releitura imediatamente anterior à alteração, mas o método `update` gerado não expõe ETag/`If-Match`; portanto, ainda existe uma pequena janela entre a validação e a gravação.
- Definir no Dataverse uma fonte confiável de operadores autorizados. Até isso existir, a atribuição a terceiros permanece indisponível.
- Implementar autorização administrativa no servidor para reabertura e exportação. A presença de um botão ou função local não é tratada como autorização.
- Proteger os campos originais do formulário com funções de segurança, privilégios de coluna/tabela e validações no Dataverse. A interface envia somente os campos necessários, mas a proteção visual não substitui segurança no servidor.
- Homologar a captura e a seleção de fotografias em aparelhos Android e iOS reais no Power Apps Mobile; a validação local não reproduz os WebViews nem as permissões de câmera dos dispositivos.

O aplicativo não publica automaticamente. A validação local confirma apenas tipos e compilação; as operações devem ser homologadas no ambiente Dataverse com usuários e funções de segurança representativos.
