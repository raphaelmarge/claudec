# Estúdio Torque

O lote preserva as fotos de origem. O catálogo público continua fornecendo os dados comerciais. O navegador substitui somente fotos reconhecidas. Uma nova URL segue visível sem o tratamento até ser incluída na próxima rodada.

## Reproduzir o lote

Use Linux, Node.js 20+, curl, g++, pkg-config e OpenCV com contrib (dnn_superres). A versão usada na primeira rodada foi OpenCV 4.10. A compilação verifica os hashes dos modelos FSRCNN do projeto Saafke/FSRCNN_Tensorflow. Nenhuma chave do Supabase é necessária.

    cd tools/studio
    bash build.sh
    node batch.cjs HY36 T15 K394
    JOBS=4 node batch.cjs
    node batch.cjs --apply
    cd ../..
    python3 tests/storefront/check_static.py
    node tests/storefront/check_sw.cjs
    python3 tests/storefront/check_catalog_images.py

A prévia vai para .work/render e inclui a área da máscara, a nitidez da fonte, o limite do objeto em pixels e alertas de borda. Confira principalmente peças brancas, fios, tubos finos, apoios e logotipos. Use --apply com os mesmos códigos após conferir. O processo só copia os WebP derivados e recompila js/fotos-estudio.js. Para recomeçar com outro modelo, remova apenas os PNG de trabalho em .work.

## Incluir uma foto

1. Compare modelo, nome, medidas e ficha do fabricante. Registre em sources.json o código exclusivo, a URL pública exata em url, o caminho de contingência em local, a melhor foto em file e o SHA-256 de seus bytes em sha256. Use sha256sum. Uma foto recuperada deve ficar em assets/studio/source com nome derivado do hash. Nunca inclua as tabelas de origem. Para uma vista adicional, use um identificador exclusivo como HY36-2 e a própria URL dessa vista, sem reutilizar local.
2. URLs públicas do diretório produtos/p e arquivos locais de produto são aceitos. O lote rejeita alterações de hash. O mesmo original pode ser reaproveitado quando documentado pelo fabricante. Em caso de um endereço incorreto compartilhado, associe o arquivo correto por código e URL em cada registro.
3. Se necessário, defina em settings.json um vetor com limiar de branco, ocupação, deslocamentos relativos X e Y e, opcionalmente, início X e Y de uma exclusão inferior direita. Para correções de contorno use masks/CODIGO.txt. Cada linha contém 0 para retirar fundo ou 1 para conservar o produto, seguido dos pares X Y de um polígono na foto nativa. Polígonos posteriores têm precedência.
4. Valide o produto com e sem transparência, compare a prévia e o original e faça o lote com --apply. Ao mudar o cenário ou máscara sem troca de fonte, avance a versão do cache em sw.js e dos scripts nas páginas. Verifique as propostas e o catálogo antes de publicar por Git. Para reverter, restaure o commit da apresentação anterior. O processo não escreve no banco.

A super-resolução atua na luminância com limite de variação. Fotos de lado maior inferior a 490 px passam por 4×, as demais abaixo de 2048 px por 2×. Fontes já grandes seguem sem ampliação neural. O arquivo de estúdio inclui fundo e margens. A dimensão do arquivo não garante detalhe fotográfico equivalente. As dimensões de entrega dependem da área ocupada pelo equipamento. Mantenha em revisão os casos de baixa definição e solicite originais com espaço nas extremidades.
