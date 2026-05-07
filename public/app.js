const form = document.getElementById("ocorrencia-form");
const mural = document.getElementById("mural");
const statusText = document.getElementById("status");
const avisoApi = document.getElementById("aviso-api");
const submitButton = form.querySelector("button[type='submit']");
const cancelButton = document.getElementById("cancelar-edicao");
const tituloPainel = document.querySelector(".painel h2");

let editingId = null;

function formatarData(iso) {
  return new Date(iso).toLocaleString("pt-BR");
}

function montarCard(ocorrencia) {
  return `
    <article class="card" data-id="${ocorrencia.id}">
      <span class="carimbo">Procurado</span>
      <h3>${ocorrencia.objeto}</h3>
      <p><strong>Último local:</strong> ${ocorrencia.ultimo_local}</p>
      <p><strong>Reportado por:</strong> ${ocorrencia.reportado_por}</p>
      <p><strong>Registro:</strong> ${formatarData(ocorrencia.registrado_em)}</p>
      <p><strong>Pista:</strong> ${ocorrencia.pista_investigativa}</p>
      <div class="acoes-card">
        <button type="button" class="btn-card editar" data-action="editar" data-id="${ocorrencia.id}">Editar</button>
        <button type="button" class="btn-card excluir" data-action="excluir" data-id="${ocorrencia.id}">Excluir</button>
      </div>
    </article>
  `;
}

function resetarFormulario() {
  editingId = null;
  form.reset();
  tituloPainel.textContent = "Registrar ocorrência";
  submitButton.textContent = "Registrar no mural";
  cancelButton.hidden = true;
}

async function carregarOcorrencias() {
  const response = await fetch("/ocorrencias");
  const data = await response.json();

  const lista = Array.isArray(data.ocorrencias) ? data.ocorrencias : [];
  avisoApi.textContent = data.aviso || "";

  if (lista.length === 0) {
    mural.innerHTML = `<article class="card"><h3>Nenhum caso aberto</h3><p>Registre a primeira ocorrência para iniciar o mural.</p></article>`;
    return;
  }

  mural.innerHTML = lista.map(montarCard).join("");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusText.textContent = editingId ? "Atualizando ocorrência..." : "Registrando ocorrência...";

  const payload = {
    objeto: document.getElementById("objeto").value,
    ultimo_local: document.getElementById("ultimo_local").value,
    reportado_por: document.getElementById("reportado_por").value,
  };

  try {
    const isEdicao = Boolean(editingId);
    const endpoint = isEdicao ? `/ocorrencias/${editingId}` : "/ocorrencias";
    const metodo = isEdicao ? "PUT" : "POST";

    const response = await fetch(endpoint, {
      method: metodo,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const body = await response.json();

    if (!response.ok) {
      statusText.textContent = body.erro || "Falha ao registrar ocorrência.";
      return;
    }

    if (isEdicao) {
      statusText.textContent = "Ocorrência atualizada com sucesso.";
      resetarFormulario();
    } else {
      statusText.textContent = body.duplicado
        ? "Ocorrência já existia; retornamos o caso original."
        : "Ocorrência registrada com sucesso.";
      form.reset();
    }

    await carregarOcorrencias();
  } catch {
    statusText.textContent = "Erro de comunicação com a API.";
  }
});

mural.addEventListener("click", async (event) => {
  const alvo = event.target;
  if (!(alvo instanceof HTMLElement)) {
    return;
  }

  const action = alvo.dataset.action;
  const id = alvo.dataset.id;
  if (!action || !id) {
    return;
  }

  if (action === "editar") {
    const card = alvo.closest(".card");
    if (!card) {
      return;
    }

    const titulo = card.querySelector("h3")?.textContent || "";
    const ultimoLocal =
      card
        .querySelector("p:nth-of-type(1)")
        ?.textContent?.replace("Último local:", "")
        .trim() || "";
    const reportadoPor =
      card
        .querySelector("p:nth-of-type(2)")
        ?.textContent?.replace("Reportado por:", "")
        .trim() || "";

    document.getElementById("objeto").value = titulo;
    document.getElementById("ultimo_local").value = ultimoLocal;
    document.getElementById("reportado_por").value = reportadoPor === "Anônimo" ? "" : reportadoPor;
    editingId = id;
    tituloPainel.textContent = `Editar ocorrência (${id})`;
    submitButton.textContent = "Salvar edição";
    cancelButton.hidden = false;
    statusText.textContent = "Modo edição ativado.";
    return;
  }

  if (action === "excluir") {
    const confirmar = window.confirm("Deseja realmente excluir esta ocorrência?");
    if (!confirmar) {
      return;
    }

    try {
      const response = await fetch(`/ocorrencias/${id}`, { method: "DELETE" });
      const body = await response.json();

      if (!response.ok) {
        statusText.textContent = body.erro || "Falha ao excluir ocorrência.";
        return;
      }

      if (editingId === id) {
        resetarFormulario();
      }

      statusText.textContent = "Ocorrência excluída com sucesso.";
      await carregarOcorrencias();
    } catch {
      statusText.textContent = "Erro de comunicação com a API.";
    }
  }
});

cancelButton.addEventListener("click", () => {
  resetarFormulario();
  statusText.textContent = "Edição cancelada.";
});

carregarOcorrencias();
setInterval(carregarOcorrencias, 5000);
