-- Migration 003 : Annulation de facture
-- Ajoute le statut 'annulee' et met a jour la vue solde credit

-- 1) Etendre le CHECK statut pour inclure 'annulee'
ALTER TABLE facture DROP CONSTRAINT facture_statut_check;
ALTER TABLE facture ADD CONSTRAINT facture_statut_check
  CHECK (statut IN ('payee', 'non_payee', 'partiellement_payee', 'annulee'));

-- 2) Reconstruire vue_solde_credit en excluant les factures annulees
CREATE OR REPLACE VIEW vue_solde_credit AS
  SELECT
    c.id AS client_id,
    c.nom,
    COALESCE(f.total_du,   0) AS total_du,
    COALESCE(p.total_paye, 0) AS total_paye,
    COALESCE(f.total_du,   0) - COALESCE(p.total_paye, 0) AS solde
  FROM client c
  LEFT JOIN (
    SELECT client_id, SUM(montant_total) AS total_du
      FROM facture
     WHERE a_credit = TRUE
       AND statut != 'annulee'
     GROUP BY client_id
  ) f ON f.client_id = c.id
  LEFT JOIN (
    SELECT client_id, SUM(montant) AS total_paye
      FROM paiement_credit
     GROUP BY client_id
  ) p ON p.client_id = c.id;
