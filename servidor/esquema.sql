-- Base de datos D1 de la sincronización.
-- Cada fila es la agenda de una persona, CIFRADA en su navegador:
-- el servidor no puede leer nada.
--   id          huella (SHA-256) del código de sincronización, no el código
--   datos       las entradas cifradas con AES-GCM (texto en base64)
--   version     sube en cada guardado; evita que un dispositivo pise a otro
--   actualizada fecha del último guardado (milisegundos)
CREATE TABLE IF NOT EXISTS agendas (
  id          TEXT PRIMARY KEY,
  datos       TEXT NOT NULL,
  version     INTEGER NOT NULL,
  actualizada INTEGER NOT NULL
);
