# AUTO VALE — Apresentação de resultados

Aplicação estática para transformar relatórios Excel em uma apresentação mensal de resultados. A leitura das planilhas, os cálculos e a exportação em PDF acontecem no navegador; os arquivos não são enviados a um servidor nem fazem parte do repositório.

## Executar localmente

Requer Node.js 22.12 ou superior.

```bash
npm install
npm run dev
```

Para validar a versão de publicação:

```bash
npm test
npm run build
npm run preview
```

## Uso

1. Selecione o mês e o ano de referência.
2. Importe o relatório de entregas. Relatórios de acordos e de perda total são opcionais e podem ser importados separadamente.
3. Revise as associações em **Configurar**. O campo de responsável por entregas e por acordos é independente; o sistema não escolhe ATENDENTE ou ORÇAMENTISTA por conta própria.
4. Confira as regras propostas para valores de status. Elas são editáveis e só classificam registros quando a coluna e os valores estão definidos.
5. Inicie a apresentação, navegue com as setas ou use tela cheia. **Exportar PDF** gera um arquivo com os nove slides.

As configurações de período e de mapeamento são salvas em `localStorage`. O conteúdo dos arquivos importados permanece apenas na memória durante a sessão. Para comparação, o relatório anterior é opcional e também só permanece na memória.

Datas de entrega inválidas ou ausentes não entram no total do período. Linhas exatamente duplicadas são removidas na leitura. Contagens de PT e acordos sem critério configurado aparecem como não identificadas; o percentual de PT fica indisponível quando não há uma base total comparável.

O mapa regional usa os limites geográficos oficiais dos 27 estados, empacotados localmente a partir das malhas do IBGE. As UFs são coloridas pelo volume importado e exibem a contagem ao passar o cursor; nenhuma API de mapa é chamada durante o uso.

## Publicação no GitHub Pages

O workflow `.github/workflows/deploy.yml` compila e publica a branch `main` em GitHub Pages. Em **Settings → Pages**, selecione **GitHub Actions** como origem. O caminho base é definido pelo nome do repositório durante o build.

Planilhas de operação são arquivos privados e estão incluídas no `.gitignore` (`*.xlsx` e `*.xls`). Não as adicione a commits ou assets públicos.
