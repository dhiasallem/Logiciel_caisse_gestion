-- Migration 002 : tables devis et ligne_devis
-- A executer une seule fois sur la base librairie :
--   psql -U postgres -d librairie -f backend/migrations/002_devis.sql

-- Compteur pour les numeros sequentiels D-AAAA-NNNN
CREATE SEQUENCE IF NOT EXISTS devis_numero_seq START 1;

CREATE TABLE IF NOT EXISTS devis (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  numero        TEXT        UNIQUE NOT NULL,
  client_id     UUID        REFERENCES client(id),
  client_nom    TEXT,                              -- client hors base (nom libre)
  user_id       UUID        NOT NULL REFERENCES utilisateur(id),
  remise        NUMERIC(5,2)  NOT NULL DEFAULT 0,
  montant_total NUMERIC(12,3) NOT NULL DEFAULT 0,
  statut        TEXT        NOT NULL DEFAULT 'en_attente'
                            CHECK (statut IN ('en_attente','accepte','refuse','expire')),
  note          TEXT,
  cree_le       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valable_jusqu DATE,
  version       INTEGER     NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS ligne_devis (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  devis_id      UUID        NOT NULL REFERENCES devis(id) ON DELETE CASCADE,
  produit_id    UUID        REFERENCES produit(id),
  designation   TEXT        NOT NULL,
  prix_unitaire NUMERIC(12,3) NOT NULL,
  quantite      INTEGER     NOT NULL CHECK (quantite > 0),
  sous_total    NUMERIC(12,3) GENERATED ALWAYS AS (prix_unitaire * quantite) STORED
);

CREATE INDEX IF NOT EXISTS idx_devis_statut   ON devis(statut);
CREATE INDEX IF NOT EXISTS idx_devis_cree_le  ON devis(cree_le DESC);
CREATE INDEX IF NOT EXISTS idx_ligne_devis_id ON ligne_devis(devis_id);
