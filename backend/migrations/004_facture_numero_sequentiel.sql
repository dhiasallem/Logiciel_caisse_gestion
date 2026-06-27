-- Migration 004 : Numéro de facture séquentiel F-AAAA-NNNN
-- Remplace le timestamp (Date.now()) par une séquence propre

CREATE SEQUENCE IF NOT EXISTS facture_numero_seq START 1;

-- Initialiser au nombre de factures existantes pour continuer proprement
SELECT setval('facture_numero_seq', GREATEST((SELECT COUNT(*) FROM facture), 1));
