document.addEventListener("DOMContentLoaded", () => {

const path = window.location.pathname;

function active(url){
    return path.includes(url) ? "active" : "";
}

document.body.insertAdjacentHTML("afterbegin",`

<header class="site-header">
    <div class="container">

        <a href="/" class="logo">
            <img src="/assets/img/logo.png" alt="Espaço Saúde">
        </a>

        <nav>

            <a class="${active('/')}"
               href="/">Home</a>

            <a class="${active('/institucional')}"
               href="/institucional">Institucional</a>

            <a class="${active('/servicos')}"
               href="/servicos">Serviços</a>

            <a class="${active('/artigos')}"
               href="/artigos">Artigos</a>

            <a class="${active('/revistas')}"
               href="/revistas">Revistas</a>

            <a class="${active('/escolinha')}"
               href="/escolinha">Escolinha</a>

            <a class="${active('/rota-28')}"
               href="/rota-28">Rota 28</a>

        </nav>

    </div>
</header>

`);

});