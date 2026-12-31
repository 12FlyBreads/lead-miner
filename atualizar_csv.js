const fs = require('fs');
const path = require('path');

const CAMINHO_CSV_CRM = path.join(__dirname, 'leads_prontos_crm.csv');
const CABECALHO_CSV_NOVO = [
    'Cliente / Oportunidade',
    'Estágio',
    'Nicho',
    'Proprietário',
    'E-mail',
    'Telefone',
    'Valor Estimado',
    'Data de Fechamento',
    'Notas',
    'Fonte'
];

function escaparCsv(valor) {
    return `"${String(valor ?? '').replace(/"/g, '""')}"`;
}

function analisarCsv(conteudo) {
    const linhas = [];
    let linha = [];
    let valor = '';
    let dentroDeAspas = false;

    for (let indice = 0; indice < conteudo.length; indice++) {
        const caractere = conteudo[indice];

        if (caractere === '"') {
            if (dentroDeAspas && conteudo[indice + 1] === '"') {
                valor += '"';
                indice++;
            } else {
                dentroDeAspas = !dentroDeAspas;
            }
        } else if (caractere === ',' && !dentroDeAspas) {
            linha.push(valor);
            valor = '';
        } else if ((caractere === '\n' || caractere === '\r') && !dentroDeAspas) {
            if (caractere === '\r' && conteudo[indice + 1] === '\n') indice++;
            linha.push(valor);
            valor = '';
            if (linha.some(campo => campo !== '')) linhas.push(linha);
            linha = [];
        } else {
            valor += caractere;
        }
    }

    if (dentroDeAspas) {
        throw new Error('CSV inválido: há aspas não fechadas.');
    }

    if (valor !== '' || linha.length > 0) {
        linha.push(valor);
        if (linha.some(campo => campo !== '')) linhas.push(linha);
    }

    return linhas;
}

function converterCsv(conteudo) {
    const linhas = analisarCsv(conteudo);
    if (linhas.length === 0) {
        throw new Error('O CSV de origem está vazio ou não contém cabeçalho.');
    }

    const cabecalhoOriginal = linhas[0].map((coluna, indice) =>
        (indice === 0 ? coluna.replace(/^\uFEFF/, '') : coluna).trim().toLowerCase()
    );
    const indices = {
        oportunidade: cabecalhoOriginal.indexOf('opportunity name'),
        estagio: cabecalhoOriginal.indexOf('stage'),
        telefone: cabecalhoOriginal.indexOf('phone'),
        notas: cabecalhoOriginal.indexOf('notes'),
        fonte: cabecalhoOriginal.indexOf('source')
    };

    const camposObrigatorios = Object.entries(indices)
        .filter(([, indice]) => indice === -1)
        .map(([campo]) => campo);
    if (camposObrigatorios.length > 0) {
        throw new Error(`Não encontrei no CSV as colunas necessárias: ${camposObrigatorios.join(', ')}.`);
    }

    const resultado = [CABECALHO_CSV_NOVO];
    for (const linha of linhas.slice(1)) {
        if (linha.length !== cabecalhoOriginal.length) {
            throw new Error(
                `CSV inválido: uma linha tem ${linha.length} colunas; o cabeçalho tem ${cabecalhoOriginal.length}.`
            );
        }

        const notas = linha[indices.notas];
        const correspondenciaNicho = notas.match(/(?:^|\r?\n)Nicho:\s*(.*?)(?:\r?\n|$)/i);

        resultado.push([
            linha[indices.oportunidade],
            linha[indices.estagio],
            correspondenciaNicho ? correspondenciaNicho[1].trim() : '',
            '',
            '',
            linha[indices.telefone],
            '0',
            '',
            notas,
            linha[indices.fonte]
        ]);
    }

    return `${resultado.map(linha => linha.map(escaparCsv).join(',')).join('\r\n')}\r\n`;
}

if (require.main === module) {
    const conteudoOriginal = fs.readFileSync(CAMINHO_CSV_CRM, 'utf8');
    const conteudoConvertido = converterCsv(conteudoOriginal);
    fs.writeFileSync(CAMINHO_CSV_CRM, conteudoConvertido, 'utf8');
    console.log(`CSV atualizado com sucesso: ${CAMINHO_CSV_CRM}`);
}

module.exports = { converterCsv };
