const conteudoResultados = document.querySelector('#conteudo-resultados');
const cabecalhoResultados = document.querySelector('.cabecalho-resultados');
const tituloResultados = document.querySelector('#titulo-resultados');
const seletorTipoResultados = document.querySelector('.seletor-tipo-resultados');
const seletorOrdenacaoResultados = document.querySelector('#ordenacao-resultados');
const botoesTipoResultados = Array.from(document.querySelectorAll('[data-tipo]'));
const parametrosBusca = new URLSearchParams(window.location.search);
const termo = parametrosBusca.get('busca')?.trim() || '';
const tipoInicial = parametrosBusca.get('tipo') === 'atores' ? 'atores' : 'filmes';
const ordenacaoInicial = parametrosBusca.get('ordenar') || 'popularity';
const itensPorPagina = 20;
let tipoAtual = tipoInicial;
let paginaAtual = 1;
let totalPaginas = 1;
let carregando = false;

if (pesquisa) pesquisa.value = termo;

function atualizarSeletorTipo() {
  botoesTipoResultados.forEach(botao => {
    const selecionado = botao.dataset.tipo === tipoAtual;
    botao.classList.toggle('selecionado', selecionado);
    botao.setAttribute('aria-pressed', String(selecionado));
  });
}

function atualizarUrlTipo() {
  const parametros = new URLSearchParams(window.location.search);
  parametros.set('tipo', tipoAtual);
  parametros.set('ordenar', seletorOrdenacaoResultados.value);
  window.history.replaceState(null, '', `${window.location.pathname}?${parametros.toString()}`);
}

function atualizarOpcoesOrdenacao() {
  const opcoes = tipoAtual === 'atores'
    ? [
        { valor: 'popularity', rotulo: 'Mais populares' },
        { valor: 'name', rotulo: 'Nome (A-Z)' }
      ]
    : [
        { valor: 'popularity', rotulo: 'Mais populares' },
        { valor: 'release_date', rotulo: 'Lançamento mais recente' },
        { valor: 'vote_average', rotulo: 'Melhor avaliados' },
        { valor: 'title', rotulo: 'Título (A-Z)' }
      ];
  const valorAtual = seletorOrdenacaoResultados.value || ordenacaoInicial;

  seletorOrdenacaoResultados.innerHTML = opcoes.map(opcao =>
    `<option value="${opcao.valor}">${opcao.rotulo}</option>`
  ).join('');
  seletorOrdenacaoResultados.value = opcoes.some(opcao => opcao.valor === valorAtual)
    ? valorAtual
    : 'popularity';
}

function ordenarResultados(resultados) {
  const ordem = seletorOrdenacaoResultados.value;
  return [...resultados].sort((itemA, itemB) => {
    if (ordem === 'name' || ordem === 'title') {
      return (itemA.name || itemA.title || '').localeCompare(itemB.name || itemB.title || '', 'pt-BR', { sensitivity: 'base' });
    }
    if (ordem === 'release_date') {
      return (itemB.release_date || '').localeCompare(itemA.release_date || '')
        || Number(itemB.popularity || 0) - Number(itemA.popularity || 0);
    }
    if (ordem === 'vote_average') {
      return Number(itemB.vote_average || 0) - Number(itemA.vote_average || 0)
        || Number(itemB.popularity || 0) - Number(itemA.popularity || 0);
    }
    return Number(itemB.popularity || 0) - Number(itemA.popularity || 0);
  });
}

function traduzirDepartamentoPessoa(departamento) {
  const traducoes = {
    Acting: 'Atuação',
    Directing: 'Direção',
    Writing: 'Roteiro',
    Production: 'Produção'
  };
  return traducoes[departamento] || departamento || 'Cinema';
}

function criarCartaoAtor(ator) {
  const nome = escaparTextoCartao(ator.name || 'Ator não identificado');
  const imagem = ator.profile_path
    ? `https://image.tmdb.org/t/p/w342${ator.profile_path}`
    : '../Imagens/Geral_1.png';
  const conhecidos = (ator.known_for || [])
    .map(obra => obra.title || obra.name)
    .filter(Boolean)
    .slice(0, 3)
    .map(escaparTextoCartao)
    .join(', ');

  return `
    <a class="resultado-ator" href="ator.html?id=${encodeURIComponent(ator.id)}" aria-label="Ver perfil de ${nome}">
      <img src="${imagem}" alt="Foto de ${nome}" loading="lazy">
      <div class="resultado-ator-info">
        <h2>${nome}</h2>
        <p>${escaparTextoCartao(traduzirDepartamentoPessoa(ator.known_for_department))}</p>
        ${conhecidos ? `<small>Conhecido por ${conhecidos}</small>` : ''}
      </div>
    </a>
  `;
}

async function carregarResultados(pagina = 1) {
  if (!termo) {
    cabecalhoResultados.hidden = true;
    conteudoResultados.innerHTML = '<p class="mensagem-resultados">Digite o nome de um filme ou ator para pesquisar.</p>';
    return;
  }

  const rotuloTipo = tipoAtual === 'atores' ? 'atores' : 'filmes';
  tituloResultados.innerHTML = `<h1>Resultados de ${rotuloTipo} para “${escaparTextoCartao(termo)}”</h1>`;
  cabecalhoResultados.hidden = false;
  carregando = true;
  conteudoResultados.innerHTML = '<p class="mensagem-resultados">Carregando resultados...</p>';

  try {
    const tipoEndpoint = tipoAtual === 'atores' ? 'person' : 'movie';
    const resposta = await fetch(`${TMDB_API_URL}/search/${tipoEndpoint}?language=pt-BR&query=${encodeURIComponent(termo)}&page=${pagina}&api_key=${TMDB_API_KEY}`);
    if (!resposta.ok) throw new Error('Não foi possível carregar os resultados.');

    const dados = await resposta.json();
    paginaAtual = dados.page;
    totalPaginas = Math.min(dados.total_pages, 500);
    const itens = tipoAtual === 'atores'
      ? dados.results.filter(pessoa => pessoa.known_for_department === 'Acting')
      : dados.results;
    const resultados = ordenarResultados(itens).slice(0, itensPorPagina);
    const cartoes = tipoAtual === 'atores'
      ? resultados.map(criarCartaoAtor).join('')
      : resultados.map(filme => criarCartaoFilme(filme)).join('');
    const botaoAnteriorDesabilitado = paginaAtual === 1 ? 'disabled' : '';
    const botaoProximoDesabilitado = paginaAtual >= totalPaginas ? 'disabled' : '';

    conteudoResultados.innerHTML = `
      <div class="grade-resultados">
        ${cartoes || `<p class="mensagem-resultados">Nenhum ${tipoAtual === 'atores' ? 'ator' : 'filme'} encontrado.</p>`}
      </div>
      ${resultados.length ? `
        <nav class="paginacao-resultados" aria-label="Paginação dos resultados">
          <button type="button" data-pagina="${paginaAtual - 1}" ${botaoAnteriorDesabilitado}>Anterior</button>
          <form class="form-ir-pagina" aria-label="Ir para uma página dos resultados">
            <span>Página</span>
            <input id="numero-pagina-resultados" name="pagina" type="number" min="1" max="${totalPaginas}" value="${paginaAtual}" aria-label="Número da página" required>
            <span>de ${totalPaginas}</span>
          </form>
          <button type="button" data-pagina="${paginaAtual + 1}" ${botaoProximoDesabilitado}>Próxima</button>
        </nav>
      ` : ''}
    `;
  } catch (error_) {
    conteudoResultados.innerHTML = `<p class="mensagem-resultados">${escaparTextoCartao(error_.message)}</p>`;
  } finally {
    carregando = false;
  }
}

seletorTipoResultados.addEventListener('click', evento => {
  const botao = evento.target.closest('[data-tipo]');
  if (!botao || botao.dataset.tipo === tipoAtual) return;

  tipoAtual = botao.dataset.tipo;
  paginaAtual = 1;
  atualizarSeletorTipo();
  atualizarOpcoesOrdenacao();
  atualizarUrlTipo();
  void carregarResultados(1);
});

seletorOrdenacaoResultados.addEventListener('change', () => {
  paginaAtual = 1;
  atualizarUrlTipo();
  void carregarResultados(1);
});

conteudoResultados.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-pagina]');
  if (!botao || carregando || botao.disabled) return;

  void carregarResultados(Number(botao.dataset.pagina));
});

conteudoResultados.addEventListener('submit', evento => {
  const formulario = evento.target.closest('.form-ir-pagina');
  if (!formulario || carregando) return;
  evento.preventDefault();

  const entrada = formulario.elements.pagina;
  const destino = Math.max(1, Math.min(totalPaginas, Number(entrada.value)));
  if (Number.isInteger(destino)) void carregarResultados(destino);
});

conteudoResultados.addEventListener('keydown', evento => {
  if (evento.key !== 'Enter' || !evento.target.matches('.form-ir-pagina input')) return;
  evento.preventDefault();
  if (!evento.target.reportValidity()) return;
  const destino = Math.max(1, Math.min(totalPaginas, Number(evento.target.value)));
  if (Number.isInteger(destino)) void carregarResultados(destino);
});

atualizarSeletorTipo();
seletorOrdenacaoResultados.value = ordenacaoInicial;
atualizarOpcoesOrdenacao();
document.addEventListener('DOMContentLoaded', () => {
  void carregarResultados(1);
}, { once: true });