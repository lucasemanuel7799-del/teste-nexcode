const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const ocorrencias = [];
let nextId = 1;

function normalizeText(value) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function sanitizeText(value) {
  return value.trim().replace(/\s+/g, " ");
}

function buildId() {
  const id = String(nextId).padStart(3, "0");
  nextId += 1;
  return `oc_${id}`;
}

async function getRandomPhrase(timeoutMs = 2500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch("https://phrase-api.vercel.app/api/list/random", {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Erro HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!data?.text || typeof data.text !== "string") {
      throw new Error("Resposta da API externa sem campo text");
    }

    return data.text;
  } finally {
    clearTimeout(timeout);
  }
}

function fallbackClue(ocorrencia) {
  return `Sem pista externa no momento. Reabra o caso de "${ocorrencia.objeto}" no local "${ocorrencia.ultimo_local}".`;
}

function toPublicOccurrence(ocorrencia) {
  return {
    id: ocorrencia.id,
    objeto: ocorrencia.objeto,
    ultimo_local: ocorrencia.ultimo_local,
    reportado_por: ocorrencia.reportado_por,
    registrado_em: ocorrencia.registrado_em,
  };
}

function findOccurrenceIndexById(id) {
  return ocorrencias.findIndex((item) => item.id === id);
}

function hasDuplicateObjectAndLocation(objetoNormalizado, localNormalizado, ignoredId) {
  return ocorrencias.some(
    (item) =>
      item.id !== ignoredId &&
      item.objeto_normalizado === objetoNormalizado &&
      item.local_normalizado === localNormalizado
  );
}

app.post("/ocorrencias", (req, res) => {
  const objetoBruto = typeof req.body?.objeto === "string" ? req.body.objeto : "";
  const localBruto = typeof req.body?.ultimo_local === "string" ? req.body.ultimo_local : "";
  const reportadoBruto = typeof req.body?.reportado_por === "string" ? req.body.reportado_por : "";

  const objeto = sanitizeText(objetoBruto);
  const ultimoLocal = sanitizeText(localBruto);

  if (!objeto) {
    return res.status(400).json({ erro: "O campo 'objeto' é obrigatório." });
  }

  if (!ultimoLocal) {
    return res.status(400).json({ erro: "O campo 'ultimo_local' é obrigatório." });
  }

  const objetoNormalizado = normalizeText(objeto);
  const localNormalizado = normalizeText(ultimoLocal);

  const existente = ocorrencias.find(
    (item) => item.objeto_normalizado === objetoNormalizado && item.local_normalizado === localNormalizado
  );

  if (existente) {
    return res.status(200).json({
      ...toPublicOccurrence(existente),
      duplicado: true,
    });
  }

  const reportadoPor = sanitizeText(reportadoBruto) || "Anônimo";

  const novaOcorrencia = {
    id: buildId(),
    objeto,
    ultimo_local: ultimoLocal,
    reportado_por: reportadoPor,
    registrado_em: new Date().toISOString(),
    objeto_normalizado: objetoNormalizado,
    local_normalizado: localNormalizado,
  };

  ocorrencias.push(novaOcorrencia);

  return res.status(201).json({
    ...toPublicOccurrence(novaOcorrencia),
    duplicado: false,
  });
});

app.put("/ocorrencias/:id", (req, res) => {
  const { id } = req.params;
  const index = findOccurrenceIndexById(id);

  if (index < 0) {
    return res.status(404).json({ erro: "Ocorrência não encontrada." });
  }

  const objetoBruto = typeof req.body?.objeto === "string" ? req.body.objeto : "";
  const localBruto = typeof req.body?.ultimo_local === "string" ? req.body.ultimo_local : "";
  const reportadoBruto = typeof req.body?.reportado_por === "string" ? req.body.reportado_por : "";

  const objeto = sanitizeText(objetoBruto);
  const ultimoLocal = sanitizeText(localBruto);

  if (!objeto) {
    return res.status(400).json({ erro: "O campo 'objeto' é obrigatório." });
  }

  if (!ultimoLocal) {
    return res.status(400).json({ erro: "O campo 'ultimo_local' é obrigatório." });
  }

  const objetoNormalizado = normalizeText(objeto);
  const localNormalizado = normalizeText(ultimoLocal);

  if (hasDuplicateObjectAndLocation(objetoNormalizado, localNormalizado, id)) {
    return res.status(409).json({
      erro: "Já existe outra ocorrência com o mesmo objeto e último local.",
    });
  }

  const reportadoPor = sanitizeText(reportadoBruto) || "Anônimo";
  const atualizada = {
    ...ocorrencias[index],
    objeto,
    ultimo_local: ultimoLocal,
    reportado_por: reportadoPor,
    objeto_normalizado: objetoNormalizado,
    local_normalizado: localNormalizado,
  };

  ocorrencias[index] = atualizada;
  return res.status(200).json(toPublicOccurrence(atualizada));
});

app.delete("/ocorrencias/:id", (req, res) => {
  const { id } = req.params;
  const index = findOccurrenceIndexById(id);

  if (index < 0) {
    return res.status(404).json({ erro: "Ocorrência não encontrada." });
  }

  const [removida] = ocorrencias.splice(index, 1);
  return res.status(200).json({
    mensagem: "Ocorrência removida com sucesso.",
    ocorrencia: toPublicOccurrence(removida),
  });
});

app.get("/ocorrencias", async (_req, res) => {
  let pistasIndisponiveis = false;

  const ocorrenciasComPista = await Promise.all(
    ocorrencias.map(async (ocorrencia) => {
      try {
        const frase = await getRandomPhrase();
        return {
          ...toPublicOccurrence(ocorrencia),
          pista_investigativa: `Central de pistas: "${frase}" Suspeito principal: último local "${ocorrencia.ultimo_local}".`,
        };
      } catch (error) {
        pistasIndisponiveis = true;
        return {
          ...toPublicOccurrence(ocorrencia),
          pista_investigativa: fallbackClue(ocorrencia),
        };
      }
    })
  );

  const resposta = { ocorrencias: ocorrenciasComPista };

  if (pistasIndisponiveis) {
    resposta.aviso = "Pistas externas indisponíveis no momento. Exibindo pistas de contingência.";
  }

  return res.status(200).json(resposta);
});

app.listen(PORT, () => {
  console.log(`Servidor ativo em http://localhost:${PORT}`);
});
