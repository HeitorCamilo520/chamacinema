const pesquisa = document.querySelector('#pesquisa');
const formularioPesquisa = pesquisa?.closest('form');
const resultadosPesquisa = document.querySelector('#resultados-pesquisa');
const dropdown = document.getElementById('dropdown_menu');
const usuario = document.getElementById('usuario-login');
let temporizadorPesquisa;

function obterPlanoUsuario(usuarioAtual) {
  if (!usuarioAtual) return '';

  let usuarios = [];
  try {
    usuarios = JSON.parse(localStorage.getItem('usuarios') || '[]');
  } catch {
    usuarios = [];
  }

  const registro = usuarios.find(conta =>
    (usuarioAtual.email && conta.email === usuarioAtual.email)
    || (usuarioAtual.usuario && conta.usuario === usuarioAtual.usuario)
  );
  const planoSalvo = registro?.plano || usuarioAtual.plano || '';
  const identificadorPlano = String(planoSalvo).trim().toLocaleLowerCase('pt-BR')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const planos = {
    faisca: 'Faísca',
    produtor: 'Produtor',
    administrador: 'Administrador'
  };
  const plano = planos[identificadorPlano] || '';

  if (plano && usuarioAtual.plano !== plano) {
    usuarioAtual.plano = plano;
    const sessao = JSON.parse(localStorage.getItem('usuarioLogado') || 'null');
    if (sessao && ((usuarioAtual.email && sessao.email === usuarioAtual.email)
      || (usuarioAtual.usuario && sessao.usuario === usuarioAtual.usuario))) {
      localStorage.setItem('usuarioLogado', JSON.stringify({ ...sessao, plano }));
    }
  }

  return plano;
}

function redirecionarParaResultados() {
  const termo = pesquisa?.value.trim();
  if (termo) window.location.href = `resultados.html?busca=${encodeURIComponent(termo)}`;
}

formularioPesquisa?.addEventListener('submit', (evento) => {
  evento.preventDefault();
  redirecionarParaResultados();
});

document.querySelector('#lupa')?.addEventListener('click', redirecionarParaResultados);

pesquisa?.addEventListener('input', () => {
  clearTimeout(temporizadorPesquisa);
  const termo = pesquisa.value.trim();

  if (termo.length < 2 || !resultadosPesquisa) {
    if (resultadosPesquisa) {
      resultadosPesquisa.innerHTML = '';
      resultadosPesquisa.hidden = true;
    }
    return;
  }

  temporizadorPesquisa = setTimeout(async () => {
    resultadosPesquisa.hidden = false;
    resultadosPesquisa.innerHTML = '<p class="mensagem-pesquisa">Procurando...</p>';

    try {
      const resposta = await fetch(`${TMDB_API_URL}/search/movie?language=pt-BR&query=${encodeURIComponent(termo)}&page=1&api_key=${TMDB_API_KEY}`);
      if (!resposta.ok) throw new Error('Não foi possível carregar as sugestões.');

      const dados = await resposta.json();
      const filmes = dados.results.slice(0, 5);
      resultadosPesquisa.innerHTML = filmes.length
        ? filmes.map((filme) => {
          const titulo = escaparTextoCartao(filme.title);
          const genero = escaparTextoCartao(obterGeneroPrincipal(filme));
          const ano = (filme.release_date || '').slice(0, 4) || 'Ano não informado';
          const nota = obterNotaCartao(filme);
          return `
            <a class="sugestao-filme" href="resultados.html?busca=${encodeURIComponent(filme.title)}">
              <img src="${filme.poster_path ? `${TMDB_IMAGE_URL}${filme.poster_path}` : '../Imagens/Geral_1.png'}" alt="">
              <span>${titulo}<small>${genero} · ${ano} · Nota ${nota}/5</small></span>
            </a>
          `;
        }).join('')
        : '<p class="mensagem-pesquisa">Nenhum filme encontrado.</p>';
    } catch (error_) {
      resultadosPesquisa.innerHTML = `<p class="mensagem-pesquisa">${error_.message}</p>`;
    }
  }, 350);
});

document.addEventListener('click', (evento) => {
  if (resultadosPesquisa && !formularioPesquisa?.contains(evento.target)) {
    resultadosPesquisa.hidden = true;
  }
});

function dropdownMenu() {
  if (!dropdown || !usuario?.parentNode?.classList.contains('drop')) return;

  const aberto = dropdown.style.display === 'block';
  dropdown.style.display = aberto ? 'none' : 'block';
  document.getElementById('dropdown_icon')?.setAttribute('aria-expanded', String(!aberto));
}

document.addEventListener('click', (evento) => {
  if (!dropdown) return;
  const botaoDropdown = document.getElementById('dropdown_icon');
  if (dropdown.style.display === 'block'
      && !dropdown.contains(evento.target)
      && !botaoDropdown?.contains(evento.target)) {
    dropdown.style.display = 'none';
    botaoDropdown?.setAttribute('aria-expanded', 'false');
  }
});

document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape' && dropdown?.style.display === 'block') {
    dropdown.style.display = 'none';
    document.getElementById('dropdown_icon')?.setAttribute('aria-expanded', 'false');
  }
});

function adicionarAcaoPerfilDropdown(tabela, plano) {
  if (!tabela || !['Produtor', 'Administrador'].includes(plano)) return;

  const produtor = plano === 'Produtor';
  const linhaAcao = document.createElement('tr');
  linhaAcao.id = 'acao-perfil';
  linhaAcao.innerHTML = `
    <td>
      <a class="dropdown-menu-link" href="index.html${produtor ? '#container-catalogo' : '#container-administrador'}">
        <i class="fa-solid ${produtor ? 'fa-video' : 'fa-user-shield'}" aria-hidden="true"></i>
        <span>${produtor ? 'Produções' : 'Administrar'}</span>
      </a>
    </td>`;
  const linhaPerfil = tabela.querySelector('tr');
  if (linhaPerfil) linhaPerfil.after(linhaAcao);
  else tabela.appendChild(linhaAcao);
}

function adicionarSaidaDropdown(tabela) {
  if (!tabela) return;

  const linhaSair = document.createElement('tr');
  linhaSair.id = 'sair-conta';
  linhaSair.innerHTML = `
    <td>
      <button class="dropdown-menu-action" type="button" onclick="sairDaConta()">
        <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
        <span>Sair da conta</span>
      </button>
    </td>`;
  tabela.appendChild(linhaSair);
}

function atualizarOpcaoSairConta() {
  const tabela = document.querySelector('#dropdown_menu table');
  const usuarioAtual = getmemoria('usuarioLogado');
  const plano = obterPlanoUsuario(usuarioAtual);

  document.getElementById('acao-perfil')?.remove();
  document.getElementById('sair-conta')?.remove();

  if (!usuario) return;
  if (!usuarioAtual) {
    usuario.classList.remove('opcoes_header');
    usuario.parentNode.classList.remove('drop');
    usuario.innerHTML = '<a href="login.html" class="opcoes_header"><i class="fa-solid fa-user icone-header" id="pessoa_login"></i><p>Login</p></a>';
    return;
  }

  usuario.classList.add('opcoes_header');
  usuario.parentNode.classList.add('drop');
  usuario.innerHTML = `
    <div id="foto">
      <img src="${usuarioAtual.linkFoto || '../Imagens/Geral_1.png'}" alt="">
    </div>
    <p>${usuarioAtual.usuario || 'Minha conta'}</p>`;
  adicionarAcaoPerfilDropdown(tabela, plano);
  adicionarSaidaDropdown(tabela);
}

function sairDaConta() {
  const usuarios = getmemoria("usuarios").map(u => ({ ...u, logado: false }));
  setmemoria("usuarios", usuarios);
  setmemoria("usuarioLogado", '');
  window.location.reload();
}

function Redirecionador() {
  let fundo =  document.getElementById('estampa');
  /* let planos =  document.getElementById('dire_plano'); */

  if (getmemoria("usuarioLogado")) {
    let infos = getmemoria("usuarioLogado");
    const plano = obterPlanoUsuario(infos);
    $("#dire_plano").attr("href", "planos.html");

    if (plano === "Faísca") {
      fundo.href = "../css/components/fundo_base.css";
    }

    else if (plano === "Produtor") {
      fundo.href = "../css/components/produtor.css?v=20261114-3";
    }

    else if (plano === "Administrador") {
      fundo.href = "../css/components/administrador.css";
    }

  }
    else if (!getmemoria("usuarioLogado")) {
      fundo.href = "../css/components/fundo_base.css";
  }
}

function padronizarOpcaoPerfilDropdown() {
  const primeiraLinha = document.querySelector('#dropdown_menu table tr');
  const botaoDropdown = document.getElementById('dropdown_icon');
  botaoDropdown?.setAttribute('aria-haspopup', 'menu');
  botaoDropdown?.setAttribute('aria-expanded', 'false');
  if (!primeiraLinha) return;

  primeiraLinha.innerHTML = `
    <td>
      <p>
        <a class="dropdown-menu-link" href="usuario.html">
          <i class="fa-solid fa-user" aria-hidden="true"></i>
          <span>Perfil</span>
        </a>
      </p>
    </td>`;
}

document.addEventListener('DOMContentLoaded', atualizarOpcaoSairConta);
document.addEventListener('DOMContentLoaded', Redirecionador);
document.addEventListener('DOMContentLoaded', padronizarOpcaoPerfilDropdown);
